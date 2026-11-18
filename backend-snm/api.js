import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://drnefjvxqgybvzmjyocl.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_2cs74XOx6X3eoK60yvashA_F5GbbFM_';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

// --- 1. FETCH DATA (For the Canvas Viewport) ---

/**
 * Fetch profiles within a bounding box (viewable screen area) to keep payload light.
 */
export async function fetchVisibleProfiles(minX, maxX, minY, maxY) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, avatar_url, x, y')
    .gte('x', minX)
    .lte('x', maxX)
    .gte('y', minY)
    .lte('y', maxY);

  if (error) throw error;
  return data;
}

/**
 * Fetch all social circles and their center coordinates.
 */
export async function fetchCircles() {
  const { data, error } = await supabase
    .from('circles')
    .select('id, name, center_x, center_y, member_count');

  if (error) throw error;
  return data;
}

// --- 2. REAL-TIME SUBSCRIPTIONS (For Live Updates & Chat) ---

/**
 * Listen for live coordinate updates when the layout worker updates nodes.
 */
export function subscribeToPositionUpdates(onProfileMoved) {
  return supabase
    .channel('public:profiles')
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'profiles' },
      (payload) => {
        onProfileMoved(payload.new);
      }
    )
    .subscribe();
}

/**
 * Listen for live messages in a specific circle's group chat.
 */
export function subscribeToGroupChat(circleId, onNewMessage) {
  return supabase
    .channel(`room:${circleId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `circle_id=eq.${circleId}`,
      },
      (payload) => {
        onNewMessage(payload.new);
      }
    )
    .subscribe();
}

/**
 * Send a chat message to a circle's group chat.
 */
export async function sendChatMessage(circleId, userId, content) {
  const { data, error } = await supabase
    .from('messages')
    .insert([{ circle_id: circleId, user_id: userId, content }]);

  if (error) throw error;
  return data;
}