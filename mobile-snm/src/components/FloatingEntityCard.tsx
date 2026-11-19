import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Image,
} from 'react-native';
import { Profile, Connection, CircleMember, CircleJoinRequest } from '../types/map';
import { ComputedCircle } from '../services/circleEngine';

interface FloatingEntityCardProps {
  entity: { type: 'profile' | 'circle'; data: any } | null;
  currentUserId: string;
  circles: ComputedCircle[];
  circleMembers: CircleMember[];
  connections: Connection[];
  joinRequests: CircleJoinRequest[];
  onClose: () => void;
  onOpenFullProfile: () => void;
  onOpenCircleDetail: (circle: ComputedCircle) => void;
  onOpenDirectMessage: (partner: Profile) => void;
  onSendConnectionInvite: (targetId: string) => Promise<void>;
  onAcceptConnectionInvite: (targetId: string) => Promise<void>;
  onRemoveConnection: (targetId: string) => Promise<void>;
  onRequestToJoinCircle: (circleId: string) => Promise<void>;
  onUpdateCircle: (circleId: string, updates: { bio: string; avatar_url: string }) => Promise<void>;
}

export default function FloatingEntityCard({
  entity,
  currentUserId,
  circles,
  circleMembers,
  connections,
  joinRequests,
  onClose,
  onOpenFullProfile,
  onOpenCircleDetail,
  onOpenDirectMessage,
  onSendConnectionInvite,
  onAcceptConnectionInvite,
  onRemoveConnection,
  onRequestToJoinCircle,
  onUpdateCircle,
}: FloatingEntityCardProps) {
  const [isEditingCircle, setIsEditingCircle] = useState(false);
  const [circleBioDraft, setCircleBioDraft] = useState('');
  const [circleAvatarDraft, setCircleAvatarDraft] = useState('');

  useEffect(() => {
    setIsEditingCircle(false);
    if (entity?.type === 'circle') {
      setCircleBioDraft(entity.data.bio || '');
      setCircleAvatarDraft(entity.data.avatar_url || '');
    }
  }, [entity]);

  if (!entity) return null;

  // --- 1. FLOATING USER NODE CARD ---
  if (entity.type === 'profile') {
    const profile: Profile = entity.data;
    const isSelf = profile.id === currentUserId;
    const isMaskedAnon = Boolean((profile.is_anonymous || profile.is_clone) && !isSelf);

    const connRecord = connections.find(
      (c) =>
        (c.user_id_1 === currentUserId && c.user_id_2 === profile.id) ||
        (c.user_id_1 === profile.id && c.user_id_2 === currentUserId)
    );
    const isAccepted = connRecord && connRecord.status !== 'pending';
    const isPendingSent =
      connRecord && connRecord.status === 'pending' && connRecord.requester_id === currentUserId;
    const isPendingReceived =
      connRecord && connRecord.status === 'pending' && connRecord.requester_id !== currentUserId;

    const userCircles = isMaskedAnon
      ? []
      : circles.filter((c) =>
          circleMembers.some((cm) => cm.circle_id === c.id && cm.user_id === profile.id)
        );

    return (
      <View style={styles.floatingContainer}>
        {!isMaskedAnon && Boolean(profile.status_text) && (
          <View style={styles.thinkingBubble}>
            <Text style={styles.thinkingText}>💭 "{profile.status_text}"</Text>
          </View>
        )}

        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={styles.identityRow}>
              {!isMaskedAnon && profile.avatar_url ? (
                <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
              ) : (
                <View
                  style={[
                    styles.avatar,
                    {
                      backgroundColor: isMaskedAnon
                        ? '#475569'
                        : profile.avatar_color || '#38bdf8',
                    },
                  ]}
                >
                  <Text style={styles.avatarInitial}>
                    {isMaskedAnon ? '?' : (profile.username || 'U')[0].toUpperCase()}
                  </Text>
                </View>
              )}
              <View style={{ marginLeft: 10, flex: 1 }}>
                <Text style={styles.title}>
                  {isMaskedAnon ? 'Anonymous User' : `@${profile.username}`}
                </Text>
                <Text style={styles.subText} numberOfLines={2}>
                  {isMaskedAnon
                    ? 'Identity hidden on the map.'
                    : profile.bio || 'Exploring the spatial network.'}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          {userCircles.length > 0 && (
            <View style={styles.tagRow}>
              {userCircles.map((c) => (
                <TouchableOpacity
                  key={c.id}
                  style={[styles.circleTag, { borderColor: c.color }]}
                  onPress={() => onOpenCircleDetail(c)}
                >
                  <View style={[styles.dot, { backgroundColor: c.color }]} />
                  <Text style={[styles.tagText, { color: c.color }]}>{c.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {!isMaskedAnon && (
            <View style={styles.actionRow}>
              {isSelf ? (
                <TouchableOpacity style={styles.primaryBtn} onPress={onOpenFullProfile}>
                  <Text style={styles.primaryBtnText}>Edit Profile & Status</Text>
                </TouchableOpacity>
              ) : isAccepted ? (
                <>
                  <TouchableOpacity
                    style={[styles.primaryBtn, { flex: 1 }]}
                    onPress={() => onOpenDirectMessage(profile)}
                  >
                    <Text style={styles.primaryBtnText}>Message</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => onRemoveConnection(profile.id)}
                  >
                    <Text style={styles.secondaryBtnText}>Disconnect</Text>
                  </TouchableOpacity>
                </>
              ) : isPendingSent ? (
                <TouchableOpacity
                  style={styles.pendingBtn}
                  onPress={() => onRemoveConnection(profile.id)}
                >
                  <Text style={styles.pendingBtnText}>Invite Sent (Cancel)</Text>
                </TouchableOpacity>
              ) : isPendingReceived ? (
                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: '#34d399' }]}
                  onPress={() => onAcceptConnectionInvite(profile.id)}
                >
                  <Text style={styles.primaryBtnText}>Accept Connection</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => onSendConnectionInvite(profile.id)}
                >
                  <Text style={styles.primaryBtnText}>+ Send Connection Invite</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      </View>
    );
  }

  // --- 2. FLOATING SOCIAL CIRCLE CARD ---
  const circle: ComputedCircle = entity.data;
  const isMember = circle.memberIds.includes(currentUserId);
  // BUG FIX: Must be BOTH the admin AND an active member to edit
  const canEdit = isMember && circle.admin_id === currentUserId;

  const myPendingJoinReq = joinRequests.find(
    (jr) =>
      jr.circle_id === circle.id &&
      jr.requester_id === currentUserId &&
      jr.status === 'pending'
  );
  const majorityNeeded = Math.floor(circle.member_count / 2) + 1;

  return (
    <View style={styles.floatingContainer}>
      <View style={[styles.card, { borderColor: circle.color }]}>
        <View style={styles.topRow}>
          <View style={styles.identityRow}>
            {circle.avatar_url ? (
              <Image source={{ uri: circle.avatar_url }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: circle.color }]}>
                <Text style={styles.avatarInitial}>
                  {(circle.name || 'C')[0].toUpperCase()}
                </Text>
              </View>
            )}
            <View style={{ marginLeft: 10, flex: 1 }}>
              <Text style={[styles.title, { color: circle.color }]}>{circle.name}</Text>
              <Text style={styles.subText}>
                {circle.member_count} Members •{' '}
                {circle.isStrong ? 'Strong (Solid)' : 'Weak (Spinning Dotted)'}
              </Text>
            </View>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeText}>✕</Text>
          </TouchableOpacity>
        </View>

        {isEditingCircle && canEdit ? (
          <View style={{ marginTop: 10, gap: 8 }}>
            <TextInput
              style={styles.input}
              value={circleBioDraft}
              onChangeText={setCircleBioDraft}
              placeholder="Group bio..."
              placeholderTextColor="#64748b"
            />
            <TextInput
              style={styles.input}
              value={circleAvatarDraft}
              onChangeText={setCircleAvatarDraft}
              placeholder="Group avatar URL..."
              placeholderTextColor="#64748b"
              autoCapitalize="none"
            />
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1, backgroundColor: circle.color }]}
                onPress={async () => {
                  await onUpdateCircle(circle.id, {
                    bio: circleBioDraft.trim(),
                    avatar_url: circleAvatarDraft.trim(),
                  });
                  setIsEditingCircle(false);
                }}
              >
                <Text style={styles.primaryBtnText}>Save Circle</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => setIsEditingCircle(false)}
              >
                <Text style={styles.secondaryBtnText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <>
            <Text style={[styles.subText, { marginTop: 8 }]}>
              {circle.bio || 'No group bio yet.'}
            </Text>
            <View style={styles.actionRow}>
              {isMember ? (
                <>
                  <TouchableOpacity
                    style={[styles.primaryBtn, { flex: 1, backgroundColor: circle.color }]}
                    onPress={() => onOpenCircleDetail(circle)}
                  >
                    <Text style={styles.primaryBtnText}>Open Circle Chat →</Text>
                  </TouchableOpacity>
                  {canEdit && (
                    <TouchableOpacity
                      style={styles.secondaryBtn}
                      onPress={() => setIsEditingCircle(true)}
                    >
                      <Text style={styles.secondaryBtnText}>Edit Circle</Text>
                    </TouchableOpacity>
                  )}
                </>
              ) : myPendingJoinReq ? (
                <View style={styles.pendingBtn}>
                  <Text style={styles.pendingBtnText}>
                    Join Request Pending ({myPendingJoinReq.yes_votes?.length || 0}/
                    {majorityNeeded} Yes Votes)
                  </Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: circle.color }]}
                  onPress={() => onRequestToJoinCircle(circle.id)}
                >
                  <Text style={styles.primaryBtnText}>+ Request to Join Circle</Text>
                </TouchableOpacity>
              )}
            </View>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  floatingContainer: {
    position: 'absolute',
    bottom: 28,
    left: 16,
    right: 16,
  },
  thinkingBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#f8fafc',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    marginBottom: 8,
    marginLeft: 8,
  },
  thinkingText: {
    color: '#0f172a',
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    backgroundColor: 'rgba(15, 23, 42, 0.96)',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#334155',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    color: '#090d16',
    fontSize: 18,
    fontWeight: '900',
  },
  title: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '800',
  },
  subText: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  closeText: {
    color: '#94a3b8',
    fontSize: 15,
    fontWeight: '800',
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  circleTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 7,
    borderWidth: 1,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: 5,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: '#38bdf8',
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#090d16',
    fontWeight: '800',
    fontSize: 13,
  },
  secondaryBtn: {
    backgroundColor: '#1e293b',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: '#cbd5e1',
    fontWeight: '700',
    fontSize: 12,
  },
  pendingBtn: {
    flex: 1,
    backgroundColor: '#1e293b',
    paddingVertical: 10,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#fbbf24',
    alignItems: 'center',
  },
  pendingBtnText: {
    color: '#fbbf24',
    fontWeight: '700',
    fontSize: 12,
  },
  input: {
    backgroundColor: '#1e293b',
    color: '#f8fafc',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
    fontSize: 13,
  },
});