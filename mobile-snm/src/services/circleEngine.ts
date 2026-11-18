import {
  Profile,
  CircleData,
  CircleMember,
  Connection,
  NEON_PALETTE,
  checkIsStrongCircle,
} from '../types/map';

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

export interface LaserTether {
  id: string;
  userId: string;
  circleId: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
}

export interface GraphLayoutResult {
  computedProfiles: Profile[];
  computedCircles: ComputedCircle[];
  laserTethers: LaserTether[];
  userCircleColors: Record<string, string[]>;
}

/**
 * Social Circle Layout Engine:
 * - Keeps every Social Circle compact around its local cluster (zero bloated rings, zero trapped non-members).
 * - Places multi-circle bridge nodes at the midpoint of their circles and generates glowing Laser Tethers
 *   from the bridge node to the perimeter of each circle they belong to.
 */
export function computeGraphLayout(
  circles: CircleData[],
  circleMembers: CircleMember[],
  profiles: Profile[],
  connections: Connection[]
): GraphLayoutResult {
  const profileIds = new Set(profiles.map((p) => p.id));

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
  const TERRITORY_ORBIT_RADIUS = 225;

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

  // 1. Compute spacious coordinates for all nodes
  const computedProfiles: Profile[] = profiles.map((profile) => {
    const cIds = (userMultiCircleIds[profile.id] || []).slice().sort();

    if (cIds.length === 0) {
      const peers = signaturePeers['__UNASSIGNED__'] || [profile.id];
      const peerIdx = peers.indexOf(profile.id);
      const angle = mul(peerIdx, (2 * Math.PI) / Math.max(1, peers.length));
      const spread = peers.length === 1 ? 0 : 48;
      return {
        ...profile,
        x: Math.round(320 + mul(Math.cos(angle), spread)),
        y: Math.round(320 + mul(Math.sin(angle), spread)),
      };
    }

    let sumX = 0;
    let sumY = 0;
    cIds.forEach((cid) => {
      sumX += circleAnchors[cid].x;
      sumY += circleAnchors[cid].y;
    });
    const avgX = sumX / cIds.length;
    const avgY = sumY / cIds.length;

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

    const angle = mul(peerIdx, (2 * Math.PI) / peers.length);
    const spreadRadius = cIds.length === 1 ? 46 : 34;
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

  // 2. Build Compact Territory Rings around each circle's local cluster
  const preliminaryCircles: ComputedCircle[] = validCircles.map((vc) => {
    const anchor = circleAnchors[vc.circle.id];
    const members = vc.memberIds.map((id) => computedProfileMap[id]).filter(Boolean);

    const localMembers = members.filter(
      (m) => (userMultiCircleIds[m.id]?.length || 0) <= 1
    );
    const coreMembers = localMembers.length > 0 ? localMembers : members;

    const cx =
      coreMembers.reduce((sum, m) => sum + m.x, 0) / Math.max(1, coreMembers.length);
    const cy =
      coreMembers.reduce((sum, m) => sum + m.y, 0) / Math.max(1, coreMembers.length);

    let maxDist = 0;
    coreMembers.forEach((m) => {
      const dx = sub(m.x, cx);
      const dy = sub(m.y, cy);
      const d = Math.sqrt(mul(dx, dx) + mul(dy, dy));
      if (d > maxDist) maxDist = d;
    });

    const baseRadius =
      vc.memberIds.length === 1 ? 44 : Math.min(105, Math.max(72, maxDist + 32));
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

  for (let i = 0; i < preliminaryCircles.length; i++) {
    let overlapCount = 0;
    for (let j = 0; j < i; j++) {
      const dx = sub(preliminaryCircles[i].center_x, preliminaryCircles[j].center_x);
      const dy = sub(preliminaryCircles[i].center_y, preliminaryCircles[j].center_y);
      const dist = Math.sqrt(mul(dx, dx) + mul(dy, dy));
      if (dist < 20) overlapCount++;
    }
    preliminaryCircles[i].overlapIndex = overlapCount;
    preliminaryCircles[i].radius =
      preliminaryCircles[i].radius + Math.imul(overlapCount, 12);
  }

  // 3. Generate Laser Tether Beams from Multi-Circle Bridge Nodes to Circle Perimeters
  const laserTethers: LaserTether[] = [];
  preliminaryCircles.forEach((circle) => {
    circle.memberIds.forEach((uid) => {
      const user = computedProfileMap[uid];
      if (!user) return;

      const dx = sub(circle.center_x, user.x);
      const dy = sub(circle.center_y, user.y);
      const distToCenter = Math.sqrt(mul(dx, dx) + mul(dy, dy));

      if (distToCenter > circle.radius + 6) {
        const ux = dx / distToCenter;
        const uy = dy / distToCenter;
        const perimeterX = sub(circle.center_x, mul(ux, circle.radius));
        const perimeterY = sub(circle.center_y, mul(uy, circle.radius));

        laserTethers.push({
          id: `laser_${circle.id}_${uid}`,
          userId: uid,
          circleId: circle.id,
          fromX: user.x,
          fromY: user.y,
          toX: perimeterX,
          toY: perimeterY,
          color: circle.color,
        });
      }
    });
  });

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
    laserTethers,
    userCircleColors,
  };
}

/**
 * Spotlight Engine:
 * Computes which User IDs and Circle IDs are highlighted at 100% brightness
 * when a user taps a node or a circle. Everything else dims to 15% opacity.
 */
export function computeSpotlightState(
  activeEntity: { type: 'profile' | 'circle'; data: any } | null,
  mapMode: 'network' | 'circles',
  computedCircles: ComputedCircle[],
  connections: Connection[]
): {
  hasSpotlight: boolean;
  highlightedUserIds: Set<string>;
  highlightedCircleIds: Set<string>;
} {
  const highlightedUserIds = new Set<string>();
  const highlightedCircleIds = new Set<string>();

  if (!activeEntity) {
    return { hasSpotlight: false, highlightedUserIds, highlightedCircleIds };
  }

  const acceptedConns = connections.filter((c) => c.status !== 'pending');

  if (activeEntity.type === 'profile') {
    const uid = activeEntity.data.id;
    highlightedUserIds.add(uid);

    acceptedConns.forEach((c) => {
      if (c.user_id_1 === uid) highlightedUserIds.add(c.user_id_2);
      if (c.user_id_2 === uid) highlightedUserIds.add(c.user_id_1);
    });

    if (mapMode === 'circles') {
      computedCircles.forEach((c) => {
        if (c.memberIds.includes(uid)) {
          highlightedCircleIds.add(c.id);
          c.memberIds.forEach((mId) => highlightedUserIds.add(mId));
        }
      });
    }
  } else if (activeEntity.type === 'circle') {
    const cid = activeEntity.data.id;
    highlightedCircleIds.add(cid);
    const targetCircle = computedCircles.find((c) => c.id === cid);
    if (targetCircle) {
      targetCircle.memberIds.forEach((mId) => highlightedUserIds.add(mId));
    }
  }

  return {
    hasSpotlight: true,
    highlightedUserIds,
    highlightedCircleIds,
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