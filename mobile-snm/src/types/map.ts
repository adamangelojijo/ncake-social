export const DEFAULT_DEMO_USER_ID = '85137834-6bfa-463f-a3ce-096ef0f323ce';

export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 3.5;
export const WORLD_BOUND = 2400;

export const NEON_PALETTE = [
  '#818cf8', // Neon Indigo
  '#34d399', // Cyber Emerald
  '#f472b6', // Synthwave Pink
  '#fbbf24', // Solar Amber
  '#a855f7', // Electric Purple
  '#2dd4bf', // Neon Teal
];

export const AVATAR_COLORS = ['#0ea5e9', '#6366f1', '#ec4899', '#14b8a6', '#f59e0b', '#8b5cf6'];

export interface Profile {
  id: string;
  username: string;
  avatar_url?: string;
  avatar_color?: string;
  bio?: string;
  status_text?: string;
  is_anonymous?: boolean;
  is_clone?: boolean;        // True for anonymous clone nodes inside Social Circles
  original_user_id?: string; // Tracks source user internally (never shown to others)
  x: number;
  y: number;
  is_online?: boolean;
}

export interface CircleData {
  id: string;
  name: string;
  bio?: string;
  avatar_url?: string;
  center_x: number;
  center_y: number;
  member_count: number;
  admin_id?: string;
}

export interface Connection {
  id?: string;
  user_id_1: string;
  user_id_2: string;
  status: 'pending' | 'accepted';
  requester_id?: string;
}

export interface CircleMember {
  circle_id: string;
  user_id: string;
}

export interface CircleInvite {
  id: string;
  circle_id: string;
  inviter_id: string;
  invitee_id: string;
  status: 'pending' | 'accepted' | 'declined';
}

export interface CircleJoinRequest {
  id: string;
  circle_id: string;
  requester_id: string;
  yes_votes: string[];
  no_votes: string[];
  status: 'pending' | 'approved' | 'rejected';
}

export interface CircleSuggestion {
  id: string;
  member_ids: string[];
  suggested_name: string;
  center_x: number;
  center_y: number;
  is_created: boolean;
}

/**
 * Determines if a Social Circle is STRONG (every member is mutually connected to every other member)
 * or WEAK (not all members are connected to each other -> renders as a Dotted Circle).
 */
export function checkIsStrongCircle(
  circleId: string,
  circleMembers: CircleMember[],
  connections: Connection[]
): boolean {
  const members = circleMembers
    .filter((cm) => cm.circle_id === circleId)
    .map((cm) => cm.user_id);

  if (members.length <= 1) return true;

  const acceptedConns = connections.filter((c) => c.status !== 'pending');

  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      const u1 = members[i];
      const u2 = members[j];
      const linked = acceptedConns.some(
        (c) =>
          (c.user_id_1 === u1 && c.user_id_2 === u2) ||
          (c.user_id_1 === u2 && c.user_id_2 === u1)
      );
      if (!linked) {
        return false; // Missing link between at least 2 members -> WEAK social circle
      }
    }
  }
  return true; // Complete mutual graph -> STRONG social circle
}