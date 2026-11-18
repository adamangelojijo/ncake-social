import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
} from 'react-native';
import {
  Profile,
  Connection,
  CircleMember,
  CircleJoinRequest,
  checkIsStrongCircle,
} from './src/types/map';
import { ComputedCircle } from './src/services/circleEngine';

interface EntitySheetProps {
  entity: { type: 'profile' | 'circle'; data: any } | null;
  currentUserId: string;
  allProfiles: Profile[];
  circles: ComputedCircle[];
  circleMembers: CircleMember[];
  connections: Connection[];
  joinRequests: CircleJoinRequest[];
  onOpenFullProfile: () => void;
  onOpenCircleDetail: (circle: ComputedCircle) => void;
  onOpenDirectMessage: (targetProfile: Profile) => void;
  onSendConnectionInvite: (targetUserId: string) => Promise<void>;
  onAcceptConnectionInvite: (targetUserId: string) => Promise<void>;
  onRemoveConnection: (targetUserId: string) => Promise<void>;
  onRequestToJoinCircle: (circleId: string) => Promise<void>;
  onVoteJoinRequest: (request: CircleJoinRequest, voteYes: boolean, memberCount: number) => Promise<void>;
  onInviteConnectionToCircle: (circleId: string, inviteeId: string) => Promise<void>;
  onLeaveCircle: (circle: ComputedCircle) => Promise<void>;
}

export default function EntitySheet({
  entity,
  currentUserId,
  allProfiles,
  circles,
  circleMembers,
  connections,
  joinRequests,
  onOpenFullProfile,
  onOpenCircleDetail,
  onOpenDirectMessage,
  onSendConnectionInvite,
  onAcceptConnectionInvite,
  onRemoveConnection,
  onRequestToJoinCircle,
  onVoteJoinRequest,
  onInviteConnectionToCircle,
  onLeaveCircle,
}: EntitySheetProps) {
  if (!entity) {
    return (
      <View style={styles.sheetContent}>
        <Text style={styles.placeholderText}>Tap any user node or social circle on the map.</Text>
      </View>
    );
  }

  const profileMap: Record<string, Profile> = {};
  allProfiles.forEach((p) => {
    profileMap[p.id] = p;
  });

  const getConnectionRecord = (otherUserId: string) =>
    connections.find(
      (c) =>
        (c.user_id_1 === currentUserId && c.user_id_2 === otherUserId) ||
        (c.user_id_1 === otherUserId && c.user_id_2 === currentUserId)
    );

  // --- 1. USER NODE INSPECTOR (With Color-Coded Social Circle Badges!) ---
  if (entity.type === 'profile') {
    const profile: Profile = entity.data;
    const isSelf = profile.id === currentUserId;

    const memberCircleIds = circleMembers
      .filter((cm) => cm.user_id === profile.id)
      .map((cm) => cm.circle_id);
    const userCircles = circles.filter((c) => memberCircleIds.includes(c.id));

    const userConnCount = connections.filter(
      (c) =>
        c.status !== 'pending' &&
        (c.user_id_1 === profile.id || c.user_id_2 === profile.id)
    ).length;

    const connRecord = getConnectionRecord(profile.id);
    const isAccepted = connRecord && connRecord.status !== 'pending';
    const isPendingSentByMe =
      connRecord && connRecord.status === 'pending' && connRecord.requester_id === currentUserId;
    const isPendingReceived =
      connRecord && connRecord.status === 'pending' && connRecord.requester_id !== currentUserId;

    return (
      <ScrollView style={styles.sheetContent} contentContainerStyle={{ paddingBottom: 28 }}>
        <View style={styles.headerRow}>
          <View style={styles.avatarRow}>
            {profile.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.avatarImg} />
            ) : (
              <View
                style={[
                  styles.avatarImg,
                  {
                    backgroundColor: profile.avatar_color || '#38bdf8',
                    justifyContent: 'center',
                    alignItems: 'center',
                  },
                ]}
              >
                <Text style={styles.avatarInitial}>
                  {(profile.username || 'U')[0].toUpperCase()}
                </Text>
              </View>
            )}
            <View style={{ marginLeft: 12 }}>
              <Text style={styles.badgeText}>
                {isSelf
                  ? 'YOUR USER NODE'
                  : profile.is_online !== false
                  ? 'ONLINE NODE'
                  : 'OFFLINE NODE'}
              </Text>
              <Text style={styles.title}>@{profile.username}</Text>
            </View>
          </View>
          <View style={styles.pill}>
            <Text style={styles.pillText}>{userConnCount} Connections</Text>
          </View>
        </View>

        <Text style={styles.bioText}>{profile.bio || 'Exploring the spatial network.'}</Text>

        {/* Color-Coded Social Circle Tags matching the Venn Diagram Ring Colors */}
        <Text style={styles.label}>Social Circles ({userCircles.length})</Text>
        <View style={styles.tagWrap}>
          {userCircles.length === 0 ? (
            <Text style={styles.emptySubText}>Not in any social circles yet</Text>
          ) : (
            userCircles.map((c) => {
              const ringColor = c.color || '#818cf8';
              return (
                <TouchableOpacity
                  key={c.id}
                  style={[styles.circleTag, { borderColor: ringColor }]}
                  onPress={() => onOpenCircleDetail(c)}
                >
                  <View style={[styles.colorDot, { backgroundColor: ringColor }]} />
                  <Text style={[styles.circleTagText, { color: ringColor }]}>{c.name}</Text>
                </TouchableOpacity>
              );
            })
          )}
        </View>

        {isSelf ? (
          <TouchableOpacity style={styles.primaryButton} onPress={onOpenFullProfile}>
            <Text style={styles.primaryButtonText}>Open Account & Profile Settings</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ gap: 10 }}>
            {isAccepted && (
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.primaryButton, { flex: 1, marginTop: 0 }]}
                  onPress={() => onOpenDirectMessage(profile)}
                >
                  <Text style={styles.primaryButtonText}>Message @{profile.username}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.dangerOutlineBtnSmall}
                  onPress={() => onRemoveConnection(profile.id)}
                >
                  <Text style={styles.dangerOutlineText}>Disconnect</Text>
                </TouchableOpacity>
              </View>
            )}

            {isPendingSentByMe && (
              <TouchableOpacity
                style={styles.pendingBtn}
                onPress={() => onRemoveConnection(profile.id)}
              >
                <Text style={styles.pendingBtnText}>Connection Invite Sent (Pending)</Text>
              </TouchableOpacity>
            )}

            {isPendingReceived && (
              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: '#34d399' }]}
                onPress={() => onAcceptConnectionInvite(profile.id)}
              >
                <Text style={styles.primaryButtonText}>Accept Connection Invite</Text>
              </TouchableOpacity>
            )}

            {!connRecord && (
              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() => onSendConnectionInvite(profile.id)}
              >
                <Text style={styles.primaryButtonText}>Send Connection Invite</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </ScrollView>
    );
  }

  // --- 2. SOCIAL CIRCLE INSPECTOR ---
  const circle: ComputedCircle = entity.data;
  const ringColor = circle.color || '#818cf8';
  const membersInCircle = circleMembers
    .filter((cm) => cm.circle_id === circle.id)
    .map((cm) => profileMap[cm.user_id])
    .filter(Boolean);

  const isMember = membersInCircle.some((m) => m.id === currentUserId);
  const isStrong = checkIsStrongCircle(circle.id, circleMembers, connections);
  const adminProfile = circle.admin_id ? profileMap[circle.admin_id] : membersInCircle[0];

  const circleRequests = joinRequests.filter(
    (jr) => jr.circle_id === circle.id && jr.status === 'pending'
  );
  const myPendingRequest = circleRequests.find((jr) => jr.requester_id === currentUserId);

  const myAcceptedConns = connections
    .filter(
      (c) =>
        c.status !== 'pending' &&
        (c.user_id_1 === currentUserId || c.user_id_2 === currentUserId)
    )
    .map((c) => (c.user_id_1 === currentUserId ? c.user_id_2 : c.user_id_1));

  const invitableFriends = myAcceptedConns
    .filter((fid) => !membersInCircle.some((m) => m.id === fid))
    .map((fid) => profileMap[fid])
    .filter(Boolean);

  const majorityNeeded = Math.floor(membersInCircle.length / 2) + 1;

  return (
    <ScrollView style={styles.sheetContent} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.badgeText, { color: isStrong ? '#34d399' : '#fbbf24' }]}>
            {isStrong
              ? 'STRONG SOCIAL CIRCLE (SOLID RING)'
              : 'WEAK SOCIAL CIRCLE (DOTTED RING)'}
          </Text>
          <View style={styles.circleTitleRow}>
            <View style={[styles.colorDotLarge, { backgroundColor: ringColor }]} />
            <Text style={[styles.title, { color: ringColor }]}>{circle.name}</Text>
          </View>
          <Text style={styles.adminSub}>
            Admin: @{adminProfile?.username || 'Creator'} • {membersInCircle.length} Members
          </Text>
        </View>
      </View>

      {isMember && (
        <TouchableOpacity
          style={[styles.primaryButton, { backgroundColor: ringColor, marginBottom: 12 }]}
          onPress={() => onOpenCircleDetail(circle)}
        >
          <Text style={styles.primaryButtonText}>Open Circle Overview & Group Chat →</Text>
        </TouchableOpacity>
      )}

      {!isMember && (
        <View style={styles.joinBox}>
          <Text style={styles.bioText}>
            To join this social circle, your request is posted to the circle's chat where a
            majority ({majorityNeeded} of {membersInCircle.length} members) must vote YES.
          </Text>
          {myPendingRequest ? (
            <View style={styles.pendingBtn}>
              <Text style={styles.pendingBtnText}>
                Join Request Pending Vote ({myPendingRequest.yes_votes?.length || 0}/
                {majorityNeeded} Yes Votes)
              </Text>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => onRequestToJoinCircle(circle.id)}
            >
              <Text style={styles.primaryButtonText}>
                Request to Join Circle (Start Majority Vote)
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {isMember && circleRequests.length > 0 && (
        <View style={styles.voteSection}>
          <Text style={styles.label}>
            Circle Chat • Pending Join Requests ({circleRequests.length})
          </Text>
          {circleRequests.map((req) => {
            const requester = profileMap[req.requester_id];
            const yesCount = (req.yes_votes || []).length;
            const noCount = (req.no_votes || []).length;
            const hasVotedYes = (req.yes_votes || []).includes(currentUserId);
            const hasVotedNo = (req.no_votes || []).includes(currentUserId);

            return (
              <View key={req.id} style={styles.voteCard}>
                <Text style={styles.voteTitle}>
                  @{requester?.username || 'User'} requested to join {circle.name}
                </Text>
                <Text style={styles.voteSub}>
                  Majority required: {majorityNeeded} YES votes • Current: {yesCount} YES /{' '}
                  {noCount} NO
                </Text>
                <View style={styles.voteBtnRow}>
                  <TouchableOpacity
                    style={[styles.voteYesBtn, hasVotedYes && styles.voteBtnActive]}
                    onPress={() => onVoteJoinRequest(req, true, membersInCircle.length)}
                  >
                    <Text style={styles.voteYesText}>
                      Vote YES ({yesCount}/{majorityNeeded})
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.voteNoBtn, hasVotedNo && styles.voteBtnActive]}
                    onPress={() => onVoteJoinRequest(req, false, membersInCircle.length)}
                  >
                    <Text style={styles.voteNoText}>Vote NO ({noCount})</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>
      )}

      <Text style={styles.label}>Circle Members ({membersInCircle.length})</Text>
      {membersInCircle.map((member) => {
        const isMe = member.id === currentUserId;
        const isCircleAdmin = member.id === circle.admin_id;
        const conn = getConnectionRecord(member.id);
        const isConnected = conn && conn.status !== 'pending';
        const isPending = conn && conn.status === 'pending';

        return (
          <View key={member.id} style={styles.memberRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.memberName}>
                @{member.username} {isMe ? '(You)' : ''} {isCircleAdmin ? '• Admin' : ''}
              </Text>
              <Text style={styles.memberSub}>
                {isMe
                  ? 'Active Member'
                  : isConnected
                  ? 'Connected with you'
                  : 'In this circle via mutual connection'}
              </Text>
            </View>

            {!isMe && !isConnected && !isPending && (
              <TouchableOpacity
                style={styles.connectMiniBtn}
                onPress={() => onSendConnectionInvite(member.id)}
              >
                <Text style={styles.connectMiniText}>+ Connect</Text>
              </TouchableOpacity>
            )}

            {!isMe && isPending && (
              <View style={styles.pendingMiniPill}>
                <Text style={styles.pendingMiniText}>Invite Pending</Text>
              </View>
            )}
          </View>
        );
      })}

      {isMember && invitableFriends.length > 0 && (
        <View style={{ marginTop: 12 }}>
          <Text style={styles.label}>Invite Your Mutual Connections</Text>
          <View style={styles.tagWrap}>
            {invitableFriends.map((friend) => (
              <TouchableOpacity
                key={friend.id}
                style={styles.inviteChip}
                onPress={() => onInviteConnectionToCircle(circle.id, friend.id)}
              >
                <Text style={styles.inviteChipText}>+ Invite @{friend.username}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {isMember && (
        <TouchableOpacity
          style={[styles.dangerOutlineBtn, { marginTop: 18 }]}
          onPress={() => onLeaveCircle(circle)}
        >
          <Text style={styles.dangerOutlineText}>Leave Social Circle</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sheetContent: {
    padding: 20,
    flex: 1,
    backgroundColor: '#0f172a',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarImg: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#38bdf8',
  },
  avatarInitial: {
    color: '#090d16',
    fontSize: 20,
    fontWeight: '900',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#38bdf8',
    letterSpacing: 0.8,
  },
  circleTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  colorDotLarge: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  title: {
    fontSize: 21,
    fontWeight: 'bold',
    color: '#f8fafc',
    marginTop: 2,
  },
  adminSub: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 2,
  },
  pill: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  pillText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
  },
  bioText: {
    color: '#cbd5e1',
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  emptySubText: {
    color: '#64748b',
    fontSize: 12,
  },
  label: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  tagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  circleTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1.5,
  },
  colorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 7,
  },
  circleTagText: {
    fontSize: 12,
    fontWeight: '800',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  primaryButton: {
    backgroundColor: '#38bdf8',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  primaryButtonText: {
    color: '#090d16',
    fontWeight: '800',
    fontSize: 14,
  },
  pendingBtn: {
    backgroundColor: '#1e293b',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#fbbf24',
  },
  pendingBtnText: {
    color: '#fbbf24',
    fontWeight: '700',
    fontSize: 13,
  },
  dangerOutlineBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  dangerOutlineBtnSmall: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  dangerOutlineText: {
    color: '#ef4444',
    fontWeight: '700',
    fontSize: 13,
  },
  joinBox: {
    marginVertical: 8,
  },
  voteSection: {
    marginVertical: 8,
  },
  voteCard: {
    backgroundColor: '#1e293b',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#fbbf24',
    marginBottom: 8,
  },
  voteTitle: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '700',
  },
  voteSub: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 3,
    marginBottom: 10,
  },
  voteBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  voteYesBtn: {
    flex: 1,
    backgroundColor: 'rgba(52, 211, 153, 0.2)',
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#34d399',
  },
  voteYesText: {
    color: '#34d399',
    fontWeight: '800',
    fontSize: 12,
  },
  voteNoBtn: {
    flex: 1,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  voteNoText: {
    color: '#ef4444',
    fontWeight: '700',
    fontSize: 12,
  },
  voteBtnActive: {
    borderWidth: 2,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    padding: 11,
    borderRadius: 9,
    marginBottom: 6,
  },
  memberName: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '700',
  },
  memberSub: {
    color: '#64748b',
    fontSize: 11,
    marginTop: 2,
  },
  connectMiniBtn: {
    backgroundColor: '#38bdf8',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  connectMiniText: {
    color: '#090d16',
    fontSize: 11,
    fontWeight: '800',
  },
  pendingMiniPill: {
    backgroundColor: '#334155',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
  },
  pendingMiniText: {
    color: '#fbbf24',
    fontSize: 10,
    fontWeight: '700',
  },
  inviteChip: {
    backgroundColor: 'rgba(129, 140, 248, 0.18)',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#818cf8',
  },
  inviteChipText: {
    color: '#818cf8',
    fontSize: 12,
    fontWeight: '700',
  },
  placeholderText: {
    color: '#64748b',
    textAlign: 'center',
    marginTop: 20,
  },
});