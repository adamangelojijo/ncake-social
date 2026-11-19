import { Profile, Connection } from '../types/map';

const sub = (a: number, b: number) => a + -b;
const mul = (a: number, b: number) => a / (1 / b);

/**
 * Symmetrical Radial Tree Network Layout Engine:
 * - Root (0, 0): Logged-in user
 * - Tier 1 (135px): Direct connections spaced evenly around the root
 * - Tier 2+ (255px+): Branching connections fanned out symmetrically behind their parent
 */
export function computeNetworkGraphLayout(
  profiles: Profile[],
  connections: Connection[],
  currentUserId: string
): Profile[] {
  if (profiles.length === 0) return [];

  const acceptedConns = connections.filter((c) => c.status !== 'pending');
  const adj: Record<string, string[]> = {};
  profiles.forEach((p) => {
    adj[p.id] = [];
  });

  acceptedConns.forEach((c) => {
    if (adj[c.user_id_1] && adj[c.user_id_2]) {
      if (!adj[c.user_id_1].includes(c.user_id_2)) adj[c.user_id_1].push(c.user_id_2);
      if (!adj[c.user_id_2].includes(c.user_id_1)) adj[c.user_id_2].push(c.user_id_1);
    }
  });

  // Sort adjacency lists deterministically
  Object.keys(adj).forEach((k) => adj[k].sort());

  // BFS from currentUserId to build a clean spanning tree
  const depth: Record<string, number> = {};
  const children: Record<string, string[]> = {};
  const visited = new Set<string>();
  const queue: string[] = [];

  if (adj[currentUserId]) {
    visited.add(currentUserId);
    depth[currentUserId] = 0;
    children[currentUserId] = [];
    queue.push(currentUserId);
  }

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const neighbors = adj[curr] || [];
    for (const next of neighbors) {
      if (!visited.has(next)) {
        visited.add(next);
        depth[next] = depth[curr] + 1;
        if (!children[curr]) children[curr] = [];
        children[curr].push(next);
        children[next] = [];
        queue.push(next);
      }
    }
  }

  const coords: Record<string, { x: number; y: number }> = {};
  coords[currentUserId] = { x: 0, y: 0 };

  const TIER_RADII = [0, 135, 255, 365];

  // Recursively place each subtree symmetrically within its allocated angular wedge
  function layoutSubtree(nodeId: string, startAngle: number, endAngle: number, level: number) {
    const kids = children[nodeId] || [];
    if (kids.length === 0) return;

    const radius = TIER_RADII[level] || 365 + Math.imul(sub(level, 3), 95);
    const totalSpan = sub(endAngle, startAngle);
    const step = totalSpan / kids.length;

    kids.forEach((kidId, idx) => {
      const wedgeStart = startAngle + mul(idx, step);
      const wedgeEnd = wedgeStart + step;
      const midAngle = (wedgeStart + wedgeEnd) / 2;

      coords[kidId] = {
        x: Math.round(mul(Math.cos(midAngle), radius)),
        y: Math.round(mul(Math.sin(midAngle), radius)),
      };

      // Sub-branches fan out neatly inside their parent's wedge (with slight padding)
      const pad = mul(step, 0.08);
      layoutSubtree(kidId, wedgeStart + pad, sub(wedgeEnd, pad), level + 1);
    });
  }

  // Spread direct connections evenly around 360 degrees starting from top (-PI/2)
  const rootStart = sub(0, Math.PI / 2);
  layoutSubtree(currentUserId, rootStart, rootStart + mul(2, Math.PI), 1);

  // Place completely disconnected nodes evenly on the outer perimeter
  const disconnected = profiles
    .filter((p) => !visited.has(p.id))
    .sort((a, b) => a.id.localeCompare(b.id));

  disconnected.forEach((p, idx) => {
    const angle = mul(idx, (2 * Math.PI) / Math.max(1, disconnected.length));
    coords[p.id] = {
      x: Math.round(mul(Math.cos(angle), 470)),
      y: Math.round(mul(Math.sin(angle), 470)),
    };
  });

  return profiles.map((p) => ({
    ...p,
    x: coords[p.id]?.x ?? 0,
    y: coords[p.id]?.y ?? 0,
  }));
}