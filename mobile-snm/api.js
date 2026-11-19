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

let connCol1 = 'user_id_1';
let connCol2 = 'user_id_2';

// --- 1. AUTHENTICATION & ACCOUNT CREATION MODULE ---

export async function signInOrCreateAccount({ email, password, username, isSignUp }) {
  const cleanUsername = (username || email.split('@')[0]).trim().toLowerCase();

  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('*')
    .ilike('username', cleanUsername)
    .maybeSingle();

  if (!isSignUp && existingProfile) {
    if (email && password) {
      await supabase.auth.signInWithPassword({ email, password }).catch(() => null);
    }
    await supabase.from('profiles').update({ is_online: true }).eq('id', existingProfile.id);
    return existingProfile;
  }

  let newUserId = existingProfile?.id;
  if (email && password && isSignUp) {
    const { data: authData } = await supabase.auth.signUp({ email, password }).catch(() => ({ data: null }));
    if (authData?.user?.id) {
      newUserId = authData.user.id;
    }
  }

  if (!newUserId) {
    newUserId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  const randomAngle = Math.random() * Math.PI * 2;
  const spawnX = Math.round(Math.cos(randomAngle) * 120);
  const spawnY = Math.round(Math.sin(randomAngle) * 120);

  const { data: createdProfile, error } = await supabase
    .from('profiles')
    .upsert([
      {
        id: newUserId,
        username: cleanUsername,
        bio: 'New node on the social map.',
        avatar_color: '#38bdf8',
        x: spawnX,
        y: spawnY,
        is_online: true,
      },
    ])
    .select()
    .single();

  if (error) throw error;
  return createdProfile;
}

// --- 2. SPATIAL & GRAPH DATA FETCHING ---

export async function fetchVisibleProfiles(minX, maxX, minY, maxY) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, avatar_url, avatar_color, bio, status_text, is_anonymous, x, y, is_online')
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
    .select('id, name, bio, avatar_url, center_x, center_y, member_count, admin_id');

  if (error) throw error;
  return data || [];
}

export async function updateCircleDetails(circleId, updates) {
  const { data, error } = await supabase
    .from('circles')
    .update(updates)
    .eq('id', circleId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function fetchConnections() {
  const { data, error } = await supabase.from('connections').select('*');
  if (error) throw error;

  if (data && data.length > 0) {
    const uuidKeys = Object.keys(data[0]).filter(
      (k) =>
        k !== 'id' &&
        k !== 'created_at' &&
        k !== 'status' &&
        k !== 'requester_id' &&
        typeof data[0][k] === 'string'
    );
    if (uuidKeys.length >= 2) {
      connCol1 = uuidKeys[0];
      connCol2 = uuidKeys[1];
    }
  }

  return (data || []).map((row) => ({
    id: row.id,
    user_id_1: row[connCol1] || row.user_id_1 || row.user_a || row.follower_id,
    user_id_2: row[connCol2] || row.user_id_2 || row.user_b || row.following_id,
    status: row.status || 'accepted',
    requester_id: row.requester_id || row[connCol1],
  }));
}

export async function fetchCircleMembers() {
  const { data, error } = await supabase.from('circle_members').select('circle_id, user_id');
  if (error) throw error;
  return data || [];
}

export async function fetchCircleInvites(userId) {
  const { data, error } = await supabase
    .from('circle_invites')
    .select('*')
    .eq('invitee_id', userId)
    .eq('status', 'pending');

  if (error) return [];
  return data || [];
}

export async function fetchCircleJoinRequests() {
  const { data, error } = await supabase
    .from('circle_join_requests')
    .select('*')
    .eq('status', 'pending');

  if (error) return [];
  return data || [];
}

// --- 3. CONNECTION INVITE HANDSHAKE ---

export async function sendConnectionInvite(requesterId, targetUserId) {
  const payload = {
    [connCol1]: requesterId,
    [connCol2]: targetUserId,
    status: 'pending',
    requester_id: requesterId,
  };
  const { data, error } = await supabase.from('connections').insert([payload]).select().single();
  if (error) throw error;
  return data;
}

export async function acceptConnectionInvite(userId1, userId2) {
  const [res1, res2] = await Promise.all([
    supabase
      .from('connections')
      .update({ status: 'accepted' })
      .eq(connCol1, userId1)
      .eq(connCol2, userId2),
    supabase
      .from('connections')
      .update({ status: 'accepted' })
      .eq(connCol1, userId2)
      .eq(connCol2, userId1),
  ]);

  if (res1.error) throw res1.error;
  if (res2.error) throw res2.error;
}

export async function removeOrDeclineConnection(userId1, userId2) {
  const { error } = await supabase
    .from('connections')
    .delete()
    .or(
      `and(${connCol1}.eq.${userId1},${connCol2}.eq.${userId2}),and(${connCol1}.eq.${userId2},${connCol2}.eq.${userId1})`
    );
  if (error) throw error;
}

// --- 4. SOCIAL CIRCLE CREATION, INVITES & AUTO-CLEANUP ---

/**
 * Creates a Social Circle anchored directly on its creator's coordinates (no random placement).
 * As invited connections accept, the circle dynamically expands and centers around its members.
 */
export async function createSocialCircleWithInvites(adminProfile, circleName, invitedConnectionIds) {
  const { data: newCircle, error: circleErr } = await supabase
    .from('circles')
    .insert([
      {
        name: circleName.trim(),
        center_x: Math.round(adminProfile.x),
        center_y: Math.round(adminProfile.y),
        member_count: 1,
        admin_id: adminProfile.id,
      },
    ])
    .select()
    .single();

  if (circleErr) throw circleErr;

  await supabase
    .from('circle_members')
    .insert([{ circle_id: newCircle.id, user_id: adminProfile.id }]);

  if (invitedConnectionIds && invitedConnectionIds.length > 0) {
    const inviteRows = invitedConnectionIds.map((inviteeId) => ({
      circle_id: newCircle.id,
      inviter_id: adminProfile.id,
      invitee_id: inviteeId,
      status: 'pending',
    }));
    await supabase.from('circle_invites').insert(inviteRows);
  }

  await recalculateNodePositions();
  return newCircle;
}

export async function inviteConnectionToCircle(circleId, inviterId, inviteeId) {
  const { data, error } = await supabase
    .from('circle_invites')
    .upsert(
      [{ circle_id: circleId, inviter_id: inviterId, invitee_id: inviteeId, status: 'pending' }],
      { onConflict: 'circle_id,invitee_id' }
    )
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function respondToCircleInvite(invite, accept) {
  const nextStatus = accept ? 'accepted' : 'declined';
  await supabase.from('circle_invites').update({ status: nextStatus }).eq('id', invite.id);

  if (accept) {
    await supabase
      .from('circle_members')
      .insert([{ circle_id: invite.circle_id, user_id: invite.invitee_id }]);

    await recalculateNodePositions();
  }
}

export async function requestToJoinCircle(circleId, requesterId) {
  const { data, error } = await supabase
    .from('circle_join_requests')
    .upsert(
      [
        {
          circle_id: circleId,
          requester_id: requesterId,
          yes_votes: [],
          no_votes: [],
          status: 'pending',
        },
      ],
      { onConflict: 'circle_id,requester_id' }
    )
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function castJoinRequestVote(request, voterId, voteYes, totalCircleMembers) {
  const currentYes = (request.yes_votes || []).filter((id) => id !== voterId);
  const currentNo = (request.no_votes || []).filter((id) => id !== voterId);

  const nextYes = voteYes ? [...currentYes, voterId] : currentYes;
  const nextNo = !voteYes ? [...currentNo, voterId] : currentNo;

  const majorityThreshold = Math.floor(totalCircleMembers / 2) + 1;
  let nextStatus = 'pending';

  if (nextYes.length >= majorityThreshold) {
    nextStatus = 'approved';
  } else if (nextNo.length >= majorityThreshold) {
    nextStatus = 'rejected';
  }

  const { data: updatedReq, error } = await supabase
    .from('circle_join_requests')
    .update({
      yes_votes: nextYes,
      no_votes: nextNo,
      status: nextStatus,
    })
    .eq('id', request.id)
    .select()
    .single();

  if (error) throw error;

  if (nextStatus === 'approved') {
    await supabase
      .from('circle_members')
      .insert([{ circle_id: request.circle_id, user_id: request.requester_id }]);

    await recalculateNodePositions();
  }

  return updatedReq;
}

/**
 * Removes user from circle. If the circle now has 0 members, deletes the empty circle from the map!
 */
export async function leaveSocialCircle(circleId, userId) {
  await supabase
    .from('circle_members')
    .delete()
    .eq('circle_id', circleId)
    .eq('user_id', userId);

  const { data: remainingMembers } = await supabase
    .from('circle_members')
    .select('user_id')
    .eq('circle_id', circleId);

  const remainingCount = (remainingMembers || []).length;

  if (remainingCount === 0) {
    // Delete the empty circle completely so no ghost ring remains on the map
    await supabase.from('circles').delete().eq('id', circleId);
  } else {
    await supabase
      .from('circles')
      .update({ member_count: remainingCount })
      .eq('id', circleId);
  }

  await recalculateNodePositions();
}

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

// --- 5. DYNAMIC CENTROID & MEMBER-DRIVEN CIRCLE SYNC ENGINE ---

export async function recalculateNodePositions() {
  const [circles, members, profiles] = await Promise.all([
    fetchCircles(),
    fetchCircleMembers(),
    fetchVisibleProfiles(-2000, 2000, -2000, 2000),
  ]);

  const profileIds = new Set(profiles.map((p) => p.id));

  // 1. Delete any empty circles with 0 members
  const validCircles = [];
  const cleanupPromises = [];

  for (const c of circles) {
    const mIds = members
      .filter((m) => m.circle_id === c.id && profileIds.has(m.user_id))
      .map((m) => m.user_id);

    if (mIds.length === 0) {
      cleanupPromises.push(supabase.from('circles').delete().eq('id', c.id));
    } else {
      validCircles.push({ circle: c, memberIds: mIds });
    }
  }

  if (cleanupPromises.length > 0) {
    await Promise.all(cleanupPromises);
  }

  validCircles.sort((a, b) => a.circle.id.localeCompare(b.circle.id));

  // 2. Place multi-member circles on a balanced orbit around (0,0)
  const multiCircles = validCircles.filter((vc) => vc.memberIds.length > 1);
  const ORBIT_RADIUS = 145;
  const circleAnchors = {};

  multiCircles.forEach((vc, idx) => {
    const angle = -((3 * Math.PI) / 4) + (idx * 2 * Math.PI) / Math.max(1, multiCircles.length);
    circleAnchors[vc.circle.id] = {
      x: multiCircles.length === 1 ? 0 : Math.round(Math.cos(angle) * ORBIT_RADIUS),
      y: multiCircles.length === 1 ? 0 : Math.round(Math.sin(angle) * ORBIT_RADIUS),
    };
  });

  const userMultiCircles = {};
  multiCircles.forEach((vc) => {
    vc.memberIds.forEach((uid) => {
      if (!userMultiCircles[uid]) userMultiCircles[uid] = [];
      userMultiCircles[uid].push(vc.circle.id);
    });
  });

  const signaturePeers = {};
  profiles.forEach((p) => {
    const cIds = (userMultiCircles[p.id] || []).slice().sort();
    const sig = cIds.length > 0 ? cIds.join('|') : '__UNASSIGNED__';
    if (!signaturePeers[sig]) signaturePeers[sig] = [];
    signaturePeers[sig].push(p.id);
  });

  Object.keys(signaturePeers).forEach((sig) => signaturePeers[sig].sort());

  // 3. Persist updated node coordinates (matching circleEngine.ts exact math)
  const updates = [];
  for (const profile of profiles) {
    const cIds = (userMultiCircles[profile.id] || []).slice().sort();
    let finalX = profile.x;
    let finalY = profile.y;

    if (cIds.length === 0) {
      const peers = signaturePeers['__UNASSIGNED__'] || [profile.id];
      const peerIdx = peers.indexOf(profile.id);
      const angle = (2 * Math.PI * peerIdx) / Math.max(1, peers.length);
      const spread = peers.length === 1 ? 0 : 36;
      finalX = Math.round(165 + Math.cos(angle) * spread);
      finalY = Math.round(165 + Math.sin(angle) * spread);
    } else {
      const avgX = cIds.reduce((s, id) => s + circleAnchors[id].x, 0) / cIds.length;
      const avgY = cIds.reduce((s, id) => s + circleAnchors[id].y, 0) / cIds.length;
      const sig = cIds.join('|');
      const peers = signaturePeers[sig] || [profile.id];
      const peerIdx = peers.indexOf(profile.id);

      if (peers.length === 1) {
        finalX = Math.round(avgX);
        finalY = Math.round(avgY);
      } else {
        const angle = (2 * Math.PI * peerIdx) / peers.length;
        const spread = cIds.length === 1 ? 36 : 22;
        finalX = Math.round(avgX + Math.cos(angle) * spread);
        finalY = Math.round(avgY + Math.sin(angle) * spread);
      }
    }

    if (Math.abs(profile.x - finalX) > 1 || Math.abs(profile.y - finalY) > 1) {
      updates.push(
        supabase.from('profiles').update({ x: finalX, y: finalY }).eq('id', profile.id)
      );
    }
  }

  if (updates.length > 0) {
    await Promise.all(updates);
  }
}

// --- 6. SMART SUGGESTION ENGINE API ---

export async function fetchPendingSuggestions(userId) {
  const { data, error } = await supabase
    .from('circle_suggestions')
    .select('*')
    .eq('is_created', false)
    .contains('member_ids', [userId]);

  if (error) return [];
  return data || [];
}

export async function acceptCircleSuggestion(suggestion, initiatorUserId) {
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
        admin_id: initiatorUserId,
      },
    ])
    .select()
    .single();

  if (circleErr) throw circleErr;

  const memberRows = suggestion.member_ids.map((uid) => ({
    circle_id: newCircle.id,
    user_id: uid,
  }));

  await supabase.from('circle_members').insert(memberRows);
  await recalculateNodePositions();

  return { newCircle, memberRows };
}

// --- 7. REAL-TIME SUBSCRIPTIONS ---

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

// --- 8. REAL-TIME GROUP CHAT & DIRECT MESSAGING (PHASE 4) ---

export async function fetchCircleMessages(circleId) {
  const { data, error } = await supabase
    .from('circle_messages')
    .select('*')
    .eq('circle_id', circleId)
    .order('created_at', { ascending: true })
    .limit(100);

  if (error) throw error;
  return data || [];
}

export async function sendCircleMessage(circleId, senderId, content) {
  const { data, error } = await supabase
    .from('circle_messages')
    .insert([{ circle_id: circleId, sender_id: senderId, content: content.trim() }])
    .select()
    .single();

  if (error) throw error;
  return data;
}

export function subscribeToCircleMessages(circleId, onNewMessage) {
  return supabase
    .channel(`circle_chat:${circleId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'circle_messages',
        filter: `circle_id=eq.${circleId}`,
      },
      (payload) => onNewMessage(payload.new)
    )
    .subscribe();
}

export async function fetchDirectMessages(userId1, userId2) {
  const { data, error } = await supabase
    .from('direct_messages')
    .select('*')
    .or(
      `and(sender_id.eq.${userId1},receiver_id.eq.${userId2}),and(sender_id.eq.${userId2},receiver_id.eq.${userId1})`
    )
    .order('created_at', { ascending: true })
    .limit(100);

  if (error) throw error;
  return data || [];
}

export async function sendDirectMessage(senderId, receiverId, content) {
  const { data, error } = await supabase
    .from('direct_messages')
    .insert([{ sender_id: senderId, receiver_id: receiverId, content: content.trim() }])
    .select()
    .single();

  if (error) throw error;
  return data;
}

export function subscribeToDirectMessages(userId1, userId2, onNewMessage) {
  const channelKey = [userId1, userId2].sort().join('_');
  return supabase
    .channel(`dm_chat:${channelKey}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'direct_messages',
      },
      (payload) => {
        const msg = payload.new;
        const isBetweenPair =
          (msg.sender_id === userId1 && msg.receiver_id === userId2) ||
          (msg.sender_id === userId2 && msg.receiver_id === userId1);
        if (isBetweenPair) {
          onNewMessage(msg);
        }
      }
    )
    .subscribe();
}