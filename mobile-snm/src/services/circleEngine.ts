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
 * Egocentric Social Circle Layout Engine + Approach 3 Magnet Pull:
 * 1. Places currentUserId at (0, 0) with their circles in an Inner Ring (165px) and other circles in an Outer Ring (305px).
 * 2. Places every user physically inside a Primary Circle (prioritizing circles shared with currentUserId) so no circle is empty.
 * 3. MAGNET PULL: When a circle is tapped (focusedCircleId), ALL members of that circle dynamically pull inside its ring!
 */
export function computeGraphLayout(
  circles: CircleData[],
  circleMembers: CircleMember[],
  profiles: Profile[],
  connections: Connection[],
  currentUserId: string,
  focusedCircleId: string | null = null
): GraphLayoutResult {
  const profileIds = new Set(profiles.map((p) => p.id));

  // 1. Filter to active circles with >= 1 valid member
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

  // 2. Split circles into MY Circles (Inner Orbit) vs. OTHER Circles (Outer Orbit)
  const myCircles = validCircles.filter((vc) => vc.memberIds.includes(currentUserId));
  const otherCircles = validCircles.filter((vc) => !vc.memberIds.includes(currentUserId));

  const circleAnchors: Record<
    string,
    { x: number; y: number; color: string; isMyCircle: boolean }
  > = {};

  const INNER_ORBIT = 165;
  const OUTER_ORBIT = 305;

  myCircles.forEach((vc, idx) => {
    // If it's a 1-person solo circle owned by currentUser, anchor at (0,0)
    if (vc.memberIds.length === 1 && vc.memberIds[0] === currentUserId) {
      circleAnchors[vc.circle.id] = {
        x: 0,
        y: 0,
        color: NEON_PALETTE[idx % NEON_PALETTE.length],
        isMyCircle: true,
      };
      return;
    }

    const angle =
      sub(0, Math.PI / 2) + mul(idx, (2 * Math.PI) / Math.max(1, myCircles.length));
    circleAnchors[vc.circle.id] = {
      x: Math.round(mul(Math.cos(angle), INNER_ORBIT)),
      y: Math.round(mul(Math.sin(angle), INNER_ORBIT)),
      color: NEON_PALETTE[idx % NEON_PALETTE.length],
      isMyCircle: true,
    };
  });

  otherCircles.forEach((vc, idx) => {
    const angle =
      Math.PI / 4 + mul(idx, (2 * Math.PI) / Math.max(1, otherCircles.length));
    const colorIdx = (myCircles.length + idx) % NEON_PALETTE.length;
    circleAnchors[vc.circle.id] = {
      x: Math.round(mul(Math.cos(angle), OUTER_ORBIT)),
      y: Math.round(mul(Math.sin(angle), OUTER_ORBIT)),
      color: NEON_PALETTE[colorIdx],
      isMyCircle: false,
    };
  });

  // 3. Map each user to all circles they belong to
  const userCirclesMap: Record<string, string[]> = {};
  validCircles.forEach((vc) => {
    vc.memberIds.forEach((uid) => {
      if (!userCirclesMap[uid]) userCirclesMap[uid] = [];
      userCirclesMap[uid].push(vc.circle.id);
    });
  });

  // 4. Determine where each user node physically sits:
  //    - If focusedCircleId is active and the user is a member of focusedCircleId -> MAGNET PULL inside focusedCircleId!
  //    - If user is currentUserId (and not pulled into a focused circle) -> sit at center (0, 0).
  //    - Otherwise -> assign user to a Primary Home Circle (preferring circles that need resident nodes most,
  //      and preferring circles shared with currentUserId) so EVERY circle has its members inside it!
  const circleResidents: Record<string, string[]> = {};
  validCircles.forEach((vc) => {
    circleResidents[vc.circle.id] = [];
  });
  const unassignedUsers: string[] = [];

  // Sort users by fewest memberships first so single-circle users claim their home circle first,
  // and multi-circle users fill in whichever circle has the fewest residents!
  const sortedProfiles = [...profiles].sort((a, b) => {
    const lenA = userCirclesMap[a.id]?.length || 0;
    const lenB = userCirclesMap[b.id]?.length || 0;
    if (lenA !== lenB) return sub(lenA, lenB);
    return a.id.localeCompare(b.id);
  });

  sortedProfiles.forEach((p) => {
    const cIds = userCirclesMap[p.id] || [];

    // Approach 3 Magnet Pull: If this user belongs to the currently tapped circle, pull them straight into it!
    if (focusedCircleId && cIds.includes(focusedCircleId)) {
      circleResidents[focusedCircleId].push(p.id);
      return;
    }

    // In default view, keep the logged-in user anchored at the center (0, 0)
    if (p.id === currentUserId) {
      return;
    }

    if (cIds.length === 0) {
      unassignedUsers.push(p.id);
      return;
    }

    // Pick the best Primary Home Circle for this user:
    // Prioritize circles that currently have the fewest resident nodes (guarantees no circle is left empty!),
    // breaking ties in favor of circles shared with currentUserId.
    const bestCircleId = [...cIds].sort((cA, cB) => {
      const countA = circleResidents[cA]?.length || 0;
      const countB = circleResidents[cB]?.length || 0;
      if (countA !== countB) return sub(countA, countB);
      const isMineA = circleAnchors[cA]?.isMyCircle ? 0 : 1;
      const isMineB = circleAnchors[cB]?.isMyCircle ? 0 : 1;
      return sub(isMineA, isMineB);
    })[0];

    circleResidents[bestCircleId].push(p.id);
  });

  // 5. Calculate exact (x, y) coordinates for every user inside their assigned circle (or center)
  const computedCoords: Record<string, { x: number; y: number }> = {};

  // Place currentUserId at (0, 0) if not magnet-pulled into a tapped circle
  if (!focusedCircleId || !(userCirclesMap[currentUserId] || []).includes(focusedCircleId)) {
    computedCoords[currentUserId] = { x: 0, y: 0 };
  }

  // Place residents neatly inside each circle's ring
  validCircles.forEach((vc) => {
    const cid = vc.circle.id;
    const anchor = circleAnchors[cid];
    const residents = circleResidents[cid] || [];
    const isFocused = cid === focusedCircleId;

    residents.forEach((uid, idx) => {
      if (residents.length === 1) {
        computedCoords[uid] = { x: anchor.x, y: anchor.y };
      } else {
        const angle = mul(idx, (2 * Math.PI) / residents.length);
        // Slightly wider ring when all members are magnet-pulled into the focused circle
        const ringSpread = isFocused
          ? Math.min(54, Math.max(34, Math.imul(residents.length, 9)))
          : 36;
        computedCoords[uid] = {
          x: Math.round(anchor.x + mul(Math.cos(angle), ringSpread)),
          y: Math.round(anchor.y + mul(Math.sin(angle), ringSpread)),
        };
      }
    });
  });

  // Place unassigned users (0 circles) in an outer arc at bottom-right
  unassignedUsers.forEach((uid, idx) => {
    const angle = mul(idx, (2 * Math.PI) / Math.max(1, unassignedUsers.length));
    const spread = unassignedUsers.length === 1 ? 0 : 42;
    computedCoords[uid] = {
      x: Math.round(280 + mul(Math.cos(angle), spread)),
      y: Math.round(280 + mul(Math.sin(angle), spread)),
    };
  });

  const computedProfiles: Profile[] = profiles.map((p) => ({
    ...p,
    x: computedCoords[p.id]?.x ?? p.x,
    y: computedCoords[p.id]?.y ?? p.y,
  }));

  const computedProfileMap: Record<string, Profile> = {};
  computedProfiles.forEach((p) => {
    computedProfileMap[p.id] = p;
  });

  // 6. Build Compact Circle Rings around each circle's anchor and resident nodes
  const preliminaryCircles: ComputedCircle[] = validCircles.map((vc) => {
    const cid = vc.circle.id;
    const anchor = circleAnchors[cid];
    const residents = (circleResidents[cid] || [])
      .map((id) => computedProfileMap[id])
      .filter(Boolean);

    let maxDist = 0;
    residents.forEach((m) => {
      const dx = sub(m.x, anchor.x);
      const dy = sub(m.y, anchor.y);
      const d = Math.sqrt(mul(dx, dx) + mul(dy, dy));
      if (d > maxDist) maxDist = d;
    });

    const baseRadius =
      residents.length <= 1 ? 48 : Math.min(96, Math.max(68, maxDist + 30));
    const isStrong = checkIsStrongCircle(cid, circleMembers, connections);

    return {
      ...vc.circle,
      center_x: anchor.x,
      center_y: anchor.y,
      member_count: vc.memberIds.length,
      radius: Math.round(baseRadius),
      color: anchor.color,
      isStrong,
      memberIds: vc.memberIds,
      overlapIndex: 0,
    };
  });

  // Stagger any concentric circles that share the exact same center (e.g., solo circles at (0,0))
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

  // 7. Generate Laser Tethers for members who are currently sitting outside a circle they belong to
  //    (When you tap a circle, its members magnet-pull inside it, so their tethers to that circle retract!)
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
 * Highlights the tapped node/circle and all its connected members at 100% brightness,
 * dimming unrelated nodes and circles to 15% opacity.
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