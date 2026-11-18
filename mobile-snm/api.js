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

// Track detected column names for `connections` table
let connCol1 = 'user_id_1';
let connCol2 = 'user_id_2';

// --- 1. SPATIAL & GRAPH DATA FETCHING ---

export async function fetchVisibleProfiles(minX, maxX, minY, maxY) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, avatar_url, avatar_color, bio, x, y, is_online')
    .gte('x', minX)
    .lte('x', maxX)
    .gte('y', minY)
    .lte('y', maxY);

  if (error) throw error;
  return data || [];
}

export async function fetchCircles() {
  const { data, error } = await supabase
    .from('circles')
    .select('id, name, center_x, center_y, member_count');

  if (error) throw error;
  return data || [];
}

export async function fetchConnections() {
  const { data, error } = await supabase
    .from('connections')
    .select('*');

  if (error) throw error;

  if (data && data.length > 0) {
    const uuidKeys = Object.keys(data[0]).filter(
      (k) => k !== 'id' && k !== 'created_at' && k !== 'status' && typeof data[0][k] === 'string'
    );
    if (uuidKeys.length >= 2) {
      connCol1 = uuidKeys[0];
      connCol2 = uuidKeys[1];
    }
  }

  return (data || []).map((row) => ({
    user_id_1: row[connCol1] || row.user_id_1 || row.user_a || row.follower_id,
    user_id_2: row[connCol2] || row.user_id_2 || row.user_b || row.following_id,
  }));
}

export async function fetchCircleMembers() {
  const { data, error } = await supabase
    .from('circle_members')
    .select('circle_id, user_id');

  if (error) throw error;
  return data || [];
}

// --- 2. PHASE 2: PROFILE MANAGEMENT & MEMBERSHIP MUTATIONS ---

/**
 * Update a user's profile metadata (username, bio, avatar_color, is_online).
 */
export async function updateUserProfile(userId, updates) {
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Join or leave a Social Circle, update member_count, and recalculate centroid gravity.
 */
export async function toggleCircleMembership(circleId, userId, isCurrentlyMember, currentCount) {
  if (isCurrentlyMember) {
    const { error } = await supabase
      .from('circle_members')
      .delete()
      .eq('circle_id', circleId)
      .eq('user_id', userId);
    if (error) throw error;

    const nextCount = Math.max(1, currentCount - 1);
    await supabase.from('circles').update({ member_count: nextCount }).eq('id', circleId);
  } else {
    const { error } = await supabase
      .from('circle_members')
      .insert([{ circle_id: circleId, user_id: userId }]);
    if (error) throw error;

    const nextCount = currentCount + 1;
    await supabase.from('circles').update({ member_count: nextCount }).eq('id', circleId);
  }

  // Shift user node to its new equilibrium centroid across remaining/added circles
  await recalculateNodePositions();
}

/**
 * Connect or disconnect with another user node on the map.
 */
export async function toggleUserConnection(currentUserId, targetUserId, isConnected) {
  if (isConnected) {
    await supabase
      .from('connections')
      .delete()
      .or(`and(${connCol1}.eq.${currentUserId},${connCol2}.eq.${targetUserId}),and(${connCol1}.eq.${targetUserId},${connCol2}.eq.${currentUserId})`);
  } else {
    const payload = {
      [connCol1]: currentUserId,
      [connCol2]: targetUserId,
    };
    const { error } = await supabase.from('connections').insert([payload]);
    if (error) throw error;
  }
}

// --- 3. DYNAMIC CENTROID LAYOUT ENGINE ---

export async function recalculateNodePositions() {
  const [circles, members, profiles] = await Promise.all([
    fetchCircles(),
    fetchCircleMembers(),
    fetchVisibleProfiles(-2000, 2000, -2000, 2000),
  ]);

  const circleMap = {};
  circles.forEach((c) => {
    circleMap[c.id] = c;
  });

  const userCircles = {};
  members.forEach((m) => {
    if (circleMap[m.circle_id]) {
      if (!userCircles[m.user_id]) userCircles[m.user_id] = [];
      userCircles[m.user_id].push(circleMap[m.circle_id]);
    }
  });

  const signatureGroups = {};
  Object.keys(userCircles).forEach((uid) => {
    const cList = userCircles[uid];
    const sig = cList
      .map((c) => c.id)
      .sort()
      .join('|');
    if (!signatureGroups[sig]) signatureGroups[sig] = [];
    signatureGroups[sig].push(uid);
  });

  const updates = [];

  for (const profile of profiles) {
    const cList = userCircles[profile.id];
    if (!cList || cList.length === 0) continue;

    const avgX = cList.reduce((sum, c) => sum + c.center_x, 0) / cList.length;
    const avgY = cList.reduce((sum, c) => sum + c.center_y, 0) / cList.length;

    const sig = cList
      .map((c) => c.id)
      .sort()
      .join('|');
    const peers = signatureGroups[sig] || [profile.id];
    const peerIdx = peers.indexOf(profile.id);

    let finalX = avgX;
    let finalY = avgY;

    if (peers.length > 1) {
      const angle = (2 * Math.PI * peerIdx) / peers.length;
      const spreadRadius = cList.length === 1 ? 38 : 22;
      finalX = Math.round(avgX + Math.cos(angle) * spreadRadius);
      finalY = Math.round(avgY + Math.sin(angle) * spreadRadius);
    } else {
      finalX = Math.round(avgX);
      finalY = Math.round(avgY);
    }

    if (Math.abs(profile.x - finalX) > 1 || Math.abs(profile.y - finalY) > 1) {
      updates.push(
        supabase
          .from('profiles')
          .update({ x: finalX, y: finalY })
          .eq('id', profile.id)
      );
    }
  }

  if (updates.length > 0) {
    await Promise.all(updates);
  }
}

// --- 4. SMART SUGGESTION ENGINE API ---

export async function fetchPendingSuggestions(userId) {
  const { data, error } = await supabase
    .from('circle_suggestions')
    .select('*')
    .eq('is_created', false)
    .contains('member_ids', [userId]);

  if (error) throw error;
  return data || [];
}

export async function acceptCircleSuggestion(suggestion) {
  const { data: updated, error: updateErr } = await supabase
    .from('circle_suggestions')
    .update({ is_created: true })
    .eq('id', suggestion.id)
    .eq('is_created', false)
    .select()
    .single();

  if (updateErr || !updated) {
    throw new Error('This circle was already created by another member.');
  }

  const { data: newCircle, error: circleErr } = await supabase
    .from('circles')
    .insert([
      {
        name: suggestion.suggested_name,
        center_x: suggestion.center_x,
        center_y: suggestion.center_y,
        member_count: suggestion.member_ids.length,
      },
    ])
    .select()
    .single();

  if (circleErr) throw circleErr;

  const memberRows = suggestion.member_ids.map((uid) => ({
    circle_id: newCircle.id,
    user_id: uid,
  }));

  const { error: memberErr } = await supabase
    .from('circle_members')
    .insert(memberRows);

  if (memberErr) throw memberErr;

  await recalculateNodePositions();

  return { newCircle, memberRows };
}

// --- 5. REAL-TIME SUBSCRIPTIONS ---

export function subscribeToPositionUpdates(onProfileMoved) {
  return supabase
    .channel('public:profiles')
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'profiles' },
      (payload) => onProfileMoved(payload.new)
    )
    .subscribe();
}

export function subscribeToSuggestions(onSuggestionChange) {
  return supabase
    .channel('public:circle_suggestions')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'circle_suggestions' },
      (payload) => onSuggestionChange(payload)
    )
    .subscribe();
}

export function subscribeToCircles(onCircleChange) {
  return supabase
    .channel('public:circles')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'circles' },
      (payload) => onCircleChange(payload)
    )
    .subscribe();
}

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
      (payload) => onNewMessage(payload.new)
    )
    .subscribe();
}

export async function sendChatMessage(circleId, userId, content) {
  const { data, error } = await supabase
    .from('messages')
    .insert([{ circle_id: circleId, user_id: userId, content }]);

  if (error) throw error;
  return data;
}