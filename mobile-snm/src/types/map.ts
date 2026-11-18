export const CURRENT_USER_ID = '85137834-6bfa-463f-a3ce-096ef0f323ce';

export const MIN_ZOOM = 0.35;
export const MAX_ZOOM = 3.5;
export const WORLD_BOUND = 900;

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
  x: number;
  y: number;
  is_online?: boolean;
}

export interface CircleData {
  id: string;
  name: string;
  center_x: number;
  center_y: number;
  member_count: number;
}

export interface Connection {
  user_id_1: string;
  user_id_2: string;
}

export interface CircleMember {
  circle_id: string;
  user_id: string;
}

export interface CircleSuggestion {
  id: string;
  member_ids: string[];
  suggested_name: string;
  center_x: number;
  center_y: number;
  is_created: boolean;
}