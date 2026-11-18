import {
  Profile,
  CircleData,
  CircleMember,
  Connection,
  NEON_PALETTE,
  checkIsStrongCircle,
} from '../types/map';

// Paste-safe arithmetic helpers
const sub = (a: number, b: number) => a + -b;
const mul = (a: number, b: number) => a / (1 / b);

export interface ComputedCircle extends CircleData {
  center_x: number;
  center_y: number;
  member_count: number;
  radius: number;
  color: string;
  isStrong: boolean;
  memberIds: string[];
  overlapIndex: number;
}

export interface GraphLayoutResult {
  computedProfiles: Profile[];
  computedCircles: ComputedCircle[];
  userCircleColors: Record<string, string[]>;
}

/**
 * Deterministic Venn-Diagram Graph Layout Engine with Wider Spacing & Non-Member Exclusion:
 * 1. Spreads circle anchors at 230px and fans out peers at 64px/42px so nodes are never cramped.
 * 2. Wraps every circle around 100% of its members to preserve Venn-diagram intersections.
 * 3. Pushes any non-member node outside of circles they do not belong to.
 */
export function computeGraphLayout(
  circles: CircleData[],
  circleMembers: CircleMember[],
  profiles: Profile[],
  connections: Connection[]
): GraphLayoutResult {
  const profileIds = new Set(profiles.map((p) => p.id));

  // 1. Filter to circles that have >= 1 valid member
  const validCircles: { circle: CircleData; memberIds: string[] }[] = [];
  circles.forEach((c) => {
    const mIds = circleMembers
      .filter((cm) => cm.circle_id === c.id && profileIds.has(cm.user_id))
      .map((cm) => cm.user_id);

    if (mIds.length > 0) {
      validCircles.push({ circle: c, memberIds: mIds });
    }
  });

  validCircles.sort((a, b) => a.circle.id.localeCompare(b.circle.id));

  const multiCircles = validCircles.filter((vc) => vc.memberIds.length > 1);
  const soloCircles = validCircles.filter((vc) => vc.memberIds.length === 1);

  const circleAnchors: Record<string, { x: number; y: number; color: string }> = {};
  // Expanded territory orbit (230px) so nodes have generous breathing room while still overlapping in the center
  const TERRITORY_ORBIT_RADIUS = 230;

  multiCircles.forEach((vc, idx) => {
    const angle =
      sub(0, (3 * Math.PI) / 4) +
      mul(idx, (2 * Math.PI) / Math.max(1, multiCircles.length));
    const ax =
      multiCircles.length === 1
        ? 0
        : Math.round(mul(Math.cos(angle), TERRITORY_ORBIT_RADIUS));
    const ay =
      multiCircles.length === 1
        ? 0
        : Math.round(mul(Math.sin(angle), TERRITORY_ORBIT_RADIUS));

    circleAnchors[vc.circle.id] = {
      x: ax,
      y: ay,
      color: NEON_PALETTE[idx % NEON_PALETTE.length],
    };
  });

  const userMultiCircleIds: Record<string, string[]> = {};
  multiCircles.forEach((vc) => {
    vc.memberIds.forEach((uid) => {
      if (!userMultiCircleIds[uid]) userMultiCircleIds[uid] = [];
      userMultiCircleIds[uid].push(vc.circle.id);
    });
  });

  const signaturePeers: Record<string, string[]> = {};
  profiles.forEach((p) => {
    const cIds = (userMultiCircleIds[p.id] || []).slice().sort();
    const sig = cIds.length > 0 ? cIds.join('|') : '__UNASSIGNED__';
    if (!signaturePeers[sig]) signaturePeers[sig] = [];
    signaturePeers[sig].push(p.id);
  });

  Object.keys(signaturePeers).forEach((sig) => {
    signaturePeers[sig].sort();
  });

  // 2. Compute initial spacious coordinates for all user nodes
  const computedProfiles: Profile[] = profiles.map((profile) => {
    const cIds = (userMultiCircleIds[profile.id] || []).slice().sort();

    // Unassigned nodes (in 0 multi-member circles): place far outside active circles at (340, 340)
    if (cIds.length === 0) {
      const peers = signaturePeers['__UNASSIGNED__'] || [profile.id];
      const peerIdx = peers.indexOf(profile.id);
      const angle = mul(peerIdx, (2 * Math.PI) / Math.max(1, peers.length));
      const spread = peers.length === 1 ? 0 : 58;
      return {
        ...profile,
        x: Math.round(340 + mul(Math.cos(angle), spread)),
        y: Math.round(340 + mul(Math.sin(angle), spread)),
      };
    }

    // Single-circle members: push slightly outward (1.12x) along their circle's radial vector
    // so they never get swallowed by neighboring overlapping circles
    let sumX = 0;
    let sumY = 0;
    cIds.forEach((cid) => {
      sumX += circleAnchors[cid].x;
      sumY += circleAnchors[cid].y;
    });
    const radialBoost = cIds.length === 1 ? 1.12 : 1.0;
    const avgX = mul(sumX / cIds.length, radialBoost);
    const avgY = mul(sumY / cIds.length, radialBoost);

    const sig = cIds.join('|');
    const peers = signaturePeers[sig] || [profile.id];
    const peerIdx = peers.indexOf(profile.id);

    if (peers.length === 1) {
      return {
        ...profile,
        x: Math.round(avgX),
        y: Math.round(avgY),
      };
    }

    // Spacious peer fan-out: 64px for single-circle groups, 42px for shared bridge nodes
    const angle = mul(peerIdx, (2 * Math.PI) / peers.length);
    const spreadRadius = cIds.length === 1 ? 64 : 42;
    return {
      ...profile,
      x: Math.round(avgX + mul(Math.cos(angle), spreadRadius)),
      y: Math.round(avgY + mul(Math.sin(angle), spreadRadius)),
    };
  });

  const computedProfileMap: Record<string, Profile> = {};
  computedProfiles.forEach((p) => {
    computedProfileMap[p.id] = p;
  });

  soloCircles.forEach((vc, idx) => {
    const owner = computedProfileMap[vc.memberIds[0]];
    const colorIdx = (multiCircles.length + idx) % NEON_PALETTE.length;
    circleAnchors[vc.circle.id] = {
      x: owner ? owner.x : 0,
      y: owner ? owner.y : 0,
      color: NEON_PALETTE[colorIdx],
    };
  });

  // 3. Build ComputedCircle rings enclosing ALL members of each circle
  const preliminaryCircles: ComputedCircle[] = validCircles.map((vc) => {
    const anchor = circleAnchors[vc.circle.id];
    const members = vc.memberIds.map((id) => computedProfileMap[id]).filter(Boolean);

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    members.forEach((m) => {
      if (m.x < minX) minX = m.x;
      if (m.x > maxX) maxX = m.x;
      if (m.y < minY) minY = m.y;
      if (m.y > maxY) maxY = m.y;
    });

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    let maxDist = 0;
    members.forEach((m) => {
      const dx = sub(m.x, cx);
      const dy = sub(m.y, cy);
      const d = Math.sqrt(mul(dx, dx) + mul(dy, dy));
      if (d > maxDist) maxDist = d;
    });

    const baseRadius = vc.memberIds.length === 1 ? 46 : Math.max(76, maxDist + 36);
    const isStrong = checkIsStrongCircle(vc.circle.id, circleMembers, connections);

    return {
      ...vc.circle,
      center_x: Math.round(cx),
      center_y: Math.round(cy),
      member_count: vc.memberIds.length,
      radius: Math.round(baseRadius),
      color: anchor.color,
      isStrong,
      memberIds: vc.memberIds,
      overlapIndex: 0,
    };
  });

  // Stagger concentric circles with identical centers
  for (let i = 0; i < preliminaryCircles.length; i++) {
    let overlapCount = 0;
    for (let j = 0; j < i; j++) {
      const dx = sub(preliminaryCircles[i].center_x, preliminaryCircles[j].center_x);
      const dy = sub(preliminaryCircles[i].center_y, preliminaryCircles[j].center_y);
      const dist = Math.sqrt(mul(dx, dx) + mul(dy, dy));
      if (dist < 20) {
        overlapCount++;
      }
    }
    preliminaryCircles[i].overlapIndex = overlapCount;
    preliminaryCircles[i].radius =
      preliminaryCircles[i].radius + Math.imul(overlapCount, 14);
  }

  // 4. NON-MEMBER EXCLUSION PASS:
  // Ensure no node is ever accidentally caught inside a circle it does NOT belong to!
  for (let pass = 0; pass < 3; pass++) {
    computedProfiles.forEach((p) => {
      preliminaryCircles.forEach((c) => {
        if (c.memberIds.includes(p.id)) return; // Member belongs inside this circle

        const dx = sub(p.x, c.center_x);
        const dy = sub(p.y, c.center_y);
        const dist = Math.sqrt(mul(dx, dx) + mul(dy, dy));
        const minSafeOutsideDist = c.radius + 32;

        if (dist < minSafeOutsideDist) {
          const safeDist = Math.max(1, dist);
          const ux = dx / safeDist;
          const uy = dy / safeDist;
          p.x = Math.round(c.center_x + mul(ux, minSafeOutsideDist));
          p.y = Math.round(c.center_y + mul(uy, minSafeOutsideDist));
        }
      });
    });
  }

  // 5. Map each user ID to the neon colors of all circles they belong to
  const userCircleColors: Record<string, string[]> = {};
  preliminaryCircles.forEach((c) => {
    c.memberIds.forEach((uid) => {
      if (!userCircleColors[uid]) userCircleColors[uid] = [];
      if (!userCircleColors[uid].includes(c.color)) {
        userCircleColors[uid].push(c.color);
      }
    });
  });

  return {
    computedProfiles,
    computedCircles: preliminaryCircles,
    userCircleColors,
  };
}

export function findTappedCircle(
  worldX: number,
  worldY: number,
  computedCircles: ComputedCircle[],
  isMacroView: boolean
): ComputedCircle | null {
  for (let i = sub(computedCircles.length, 1); i >= 0; i--) {
    const c = computedCircles[i];
    const dx = sub(worldX, c.center_x);
    const dy = sub(worldY, c.center_y);
    const dist = Math.sqrt(mul(dx, dx) + mul(dy, dy));
    if (Math.abs(sub(dist, c.radius)) <= 16) {
      return c;
    }
  }

  let bestCircle: ComputedCircle | null = null;
  let bestCenterDist = Infinity;

  for (const c of computedCircles) {
    const dx = sub(worldX, c.center_x);
    const dy = sub(worldY, c.center_y);
    const dist = Math.sqrt(mul(dx, dx) + mul(dy, dy));
    const hitLimit = isMacroView ? Math.max(30, c.radius) : c.radius;
    if (dist <= hitLimit && dist < bestCenterDist) {
      bestCenterDist = dist;
      bestCircle = c;
    }
  }

  return bestCircle;
}