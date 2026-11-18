import { Profile, Connection } from '../types/map';

const sub = (a: number, b: number) => a + -b;
const mul = (a: number, b: number) => a / (1 / b);

/**
 * Deterministic Force-Directed Network Layout Engine:
 * Uses mutual connections (spring attraction) + universal node repulsion + center gravity
 * so tight-knit friend groups naturally cluster together.
 */
export function computeNetworkGraphLayout(
  profiles: Profile[],
  connections: Connection[]
): Profile[] {
  if (profiles.length === 0) return [];

  const sortedProfiles = [...profiles].sort((a, b) => a.id.localeCompare(b.id));
  const acceptedConns = connections.filter((c) => c.status !== 'pending');

  const adj: Record<string, Set<string>> = {};
  sortedProfiles.forEach((p) => {
    adj[p.id] = new Set();
  });

  acceptedConns.forEach((c) => {
    if (adj[c.user_id_1] && adj[c.user_id_2]) {
      adj[c.user_id_1].add(c.user_id_2);
      adj[c.user_id_2].add(c.user_id_1);
    }
  });

  const byDegree = [...sortedProfiles].sort(
    (a, b) => sub(adj[b.id]?.size || 0, adj[a.id]?.size || 0)
  );

  const pos: Record<string, { x: number; y: number; vx: number; vy: number }> = {};
  byDegree.forEach((p, idx) => {
    if (idx === 0) {
      pos[p.id] = { x: 0, y: 0, vx: 0, vy: 0 };
    } else {
      const angle = mul(idx, 2.3999632);
      const radius = mul(48, Math.sqrt(idx));
      pos[p.id] = {
        x: mul(Math.cos(angle), radius),
        y: mul(Math.sin(angle), radius),
        vx: 0,
        vy: 0,
      };
    }
  });

  const ITERATIONS = 90;
  const REPULSION_STRENGTH = 19000;
  const SPRING_LENGTH = 82;
  const SPRING_STRENGTH = 0.09;
  const CENTER_GRAVITY = 0.022;

  for (let iter = 0; iter < ITERATIONS; iter++) {
    const cooling = sub(1, iter / ITERATIONS);
    const maxStep = Math.max(2, mul(26, cooling));

    sortedProfiles.forEach((p) => {
      pos[p.id].vx = 0;
      pos[p.id].vy = 0;
    });

    // A. Node-to-Node Coulomb Repulsion
    for (let i = 0; i < sortedProfiles.length; i++) {
      for (let j = i + 1; j < sortedProfiles.length; j++) {
        const idA = sortedProfiles[i].id;
        const idB = sortedProfiles[j].id;
        const dx = sub(pos[idA].x, pos[idB].x);
        const dy = sub(pos[idA].y, pos[idB].y);
        const distSq = Math.max(140, mul(dx, dx) + mul(dy, dy));
        const dist = Math.sqrt(distSq);

        const areConnected = adj[idA].has(idB);
        const repFactor = areConnected ? 0.65 : 1.35;
        const force = mul(REPULSION_STRENGTH / distSq, repFactor);

        const fx = mul(dx / dist, force);
        const fy = mul(dy / dist, force);

        pos[idA].vx += fx;
        pos[idA].vy += fy;
        pos[idB].vx = sub(pos[idB].vx, fx);
        pos[idB].vy = sub(pos[idB].vy, fy);
      }
    }

    // B. Mutual Connection Spring Attraction
    acceptedConns.forEach((c) => {
      const pA = pos[c.user_id_1];
      const pB = pos[c.user_id_2];
      if (!pA || !pB) return;

      let sharedMutuals = 0;
      adj[c.user_id_1].forEach((neighborId) => {
        if (adj[c.user_id_2].has(neighborId)) sharedMutuals++;
      });

      const targetLen = Math.max(52, sub(SPRING_LENGTH, mul(sharedMutuals, 8)));
      const strength = SPRING_STRENGTH + mul(sharedMutuals, 0.025);

      const dx = sub(pB.x, pA.x);
      const dy = sub(pB.y, pA.y);
      const dist = Math.max(1, Math.sqrt(mul(dx, dx) + mul(dy, dy)));
      const displacement = sub(dist, targetLen);
      const force = mul(displacement, strength);

      const fx = mul(dx / dist, force);
      const fy = mul(dy / dist, force);

      pA.vx += fx;
      pA.vy += fy;
      pB.vx = sub(pB.vx, fx);
      pB.vy = sub(pB.vy, fy);
    });

    // C. Center Gravity
    sortedProfiles.forEach((p) => {
      const node = pos[p.id];
      node.vx = sub(node.vx, mul(node.x, CENTER_GRAVITY));
      node.vy = sub(node.vy, mul(node.y, CENTER_GRAVITY));

      const stepMag = Math.sqrt(mul(node.vx, node.vx) + mul(node.vy, node.vy));
      if (stepMag > maxStep) {
        node.x += mul(node.vx / stepMag, maxStep);
        node.y += mul(node.vy / stepMag, maxStep);
      } else {
        node.x += node.vx;
        node.y += node.vy;
      }
    });
  }

  return profiles.map((p) => ({
    ...p,
    x: Math.round(pos[p.id]?.x || 0),
    y: Math.round(pos[p.id]?.y || 0),
  }));
}