import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  Switch,
  ActivityIndicator,
  Modal,
} from 'react-native';
import {
  Profile,
  CircleData,
  Connection,
  CircleMember,
  CircleInvite,
  AVATAR_COLORS,
  checkIsStrongCircle,
} from '../types/map';
import { pickAndUploadAvatar } from '../services/avatarService';

interface ProfileScreenProps {
  visible: boolean;
  currentUser: Profile;
  allProfiles: Profile[];
  circles: CircleData[];
  circleMembers: CircleMember[];
  connections: Connection[];
  pendingCircleInvites: CircleInvite[];
  onSaveProfile: (updates: {
    username: string;
    bio: string;
    status_text: string;
    avatar_color: string;
    avatar_url?: string;
    is_online: boolean;
    is_anonymous: boolean;
  }) => Promise<void>;
  onAcceptConnection: (requesterId: string) => Promise<void>;
  onDeclineConnection: (requesterId: string) => Promise<void>;
  onRespondCircleInvite: (invite: CircleInvite, accept: boolean) => Promise<void>;
  onCreateCircle: (circleName: string, invitedUserIds: string[]) => Promise<void>;
  onClose: () => void;
  onSignOut: () => void;
}

export default function ProfileScreen({
  visible,
  currentUser,
  allProfiles,
  circles,
  circleMembers,
  connections,
  pendingCircleInvites,
  onSaveProfile,
  onAcceptConnection,
  onDeclineConnection,
  onRespondCircleInvite,
  onCreateCircle,
  onClose,
  onSignOut,
}: ProfileScreenProps) {
  const [username, setUsername] = useState(currentUser.username);
  const [bio, setBio] = useState(currentUser.bio || '');
  const [statusText, setStatusText] = useState(currentUser.status_text || '');
  const [avatarColor, setAvatarColor] = useState(currentUser.avatar_color || '#38bdf8');
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(currentUser.avatar_url);
  const [isOnline, setIsOnline] = useState(currentUser.is_online !== false);
  const [isAnonymous, setIsAnonymous] = useState(Boolean(currentUser.is_anonymous));
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Create New Circle section state
  const [newCircleName, setNewCircleName] = useState('');
  const [selectedInvitees, setSelectedInvitees] = useState<string[]>([]);
  const [isCreatingCircle, setIsCreatingCircle] = useState(false);

  // Sync form fields whenever the logged-in user changes or the modal opens
  useEffect(() => {
    setUsername(currentUser.username);
    setBio(currentUser.bio || '');
    setStatusText(currentUser.status_text || '');
    setAvatarColor(currentUser.avatar_color || '#38bdf8');
    setAvatarUrl(currentUser.avatar_url);
    setIsOnline(currentUser.is_online !== false);
    setIsAnonymous(Boolean(currentUser.is_anonymous));
  }, [currentUser.id, visible]);

  const profileLookup: Record<string, Profile> = {};
  allProfiles.forEach((p) => {
    profileLookup[p.id] = p;
  });

  // 1. Accepted Mutual Connections
  const acceptedConnections = connections.filter(
    (c) =>
      c.status !== 'pending' &&
      (c.user_id_1 === currentUser.id || c.user_id_2 === currentUser.id)
  );

  const myConnectedProfiles = acceptedConnections
    .map((c) => {
      const otherId = c.user_id_1 === currentUser.id ? c.user_id_2 : c.user_id_1;
      return profileLookup[otherId];
    })
    .filter(Boolean);

  // 2. Incoming Pending Connection Invites (strictly for currentUser)
  const incomingConnectionInvites = connections.filter(
    (c) =>
      c.status === 'pending' &&
      (c.user_id_1 === currentUser.id || c.user_id_2 === currentUser.id) &&
      c.requester_id !== currentUser.id
  );

  // 3. All Social Circles the user belongs to
  const myCircleIds = circleMembers
    .filter((cm) => cm.user_id === currentUser.id)
    .map((cm) => cm.circle_id);
  const myCircles = circles.filter((c) => myCircleIds.includes(c.id));

  const handlePickPhoto = async () => {
    setIsUploading(true);
    try {
      const url = await pickAndUploadAvatar(currentUser.id);
      if (url) setAvatarUrl(url);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSave = async () => {
    if (!username.trim()) return;
    setIsSaving(true);
    try {
      await onSaveProfile({
        username: username.trim(),
        bio: bio.trim(),
        status_text: statusText.trim(),
        avatar_color: avatarColor,
        avatar_url: avatarUrl,
        is_online: isOnline,
        is_anonymous: isAnonymous,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const toggleSelectInvitee = (uid: string) => {
    setSelectedInvitees((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleCreateNewCircle = async () => {
    if (!newCircleName.trim()) return;
    setIsCreatingCircle(true);
    try {
      await onCreateCircle(newCircleName.trim(), selectedInvitees);
      setNewCircleName('');
      setSelectedInvitees([]);
    } finally {
      setIsCreatingCircle(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        {/* Top Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.backBtn}>
            <Text style={styles.backBtnText}>← Back to Map</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Account & Circles</Text>
          <TouchableOpacity onPress={onSignOut} style={styles.signOutBtn}>
            <Text style={styles.signOutText}>Switch Account</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Profile Summary & Stats Card */}
          <View style={styles.card}>
            <View style={styles.profileTopRow}>
              <TouchableOpacity
                style={[styles.avatarBox, { borderColor: avatarColor }]}
                onPress={handlePickPhoto}
              >
                {isUploading ? (
                  <ActivityIndicator color="#38bdf8" />
                ) : avatarUrl ? (
                  <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
                ) : (
                  <View style={[styles.avatarFallback, { backgroundColor: avatarColor }]}>
                    <Text style={styles.avatarInitial}>
                      {(username || 'U')[0].toUpperCase()}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>

              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{acceptedConnections.length}</Text>
                  <Text style={styles.statLabel}>Connections</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{myCircles.length}</Text>
                  <Text style={styles.statLabel}>Social Circles</Text>
                </View>
              </View>
            </View>

            <TouchableOpacity onPress={handlePickPhoto}>
              <Text style={styles.changePhotoText}>
                {avatarUrl ? 'Change Profile Picture' : '+ Upload Profile Picture'}
              </Text>
            </TouchableOpacity>

            <Text style={styles.label}>Username</Text>
            <TextInput
              style={styles.input}
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
            />

            <Text style={styles.label}>Bio</Text>
            <TextInput
              style={styles.input}
              value={bio}
              onChangeText={setBio}
              placeholder="Tell your network about yourself"
              placeholderTextColor="#64748b"
            />

            <Text style={styles.label}>Thinking Bubble Status</Text>
            <TextInput
              style={styles.input}
              value={statusText}
              onChangeText={setStatusText}
              placeholder="What's on your mind? (pops up on map)"
              placeholderTextColor="#64748b"
              maxLength={60}
            />

            <Text style={styles.label}>Node Accent Color</Text>
            <View style={styles.swatchRow}>
              {AVATAR_COLORS.map((color) => (
                <TouchableOpacity
                  key={color}
                  style={[
                    styles.swatch,
                    { backgroundColor: color },
                    avatarColor === color && styles.swatchActive,
                  ]}
                  onPress={() => setAvatarColor(color)}
                />
              ))}
            </View>

            <View style={styles.onlineRow}>
              <Text style={styles.onlineLabel}>Online Status Indicator</Text>
              <Switch
                value={isOnline}
                onValueChange={setIsOnline}
                trackColor={{ false: '#334155', true: '#22c55e' }}
              />
            </View>

            <View style={styles.onlineRow}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={styles.onlineLabel}>Go Anonymous on Map</Text>
                <Text style={styles.privacyHint}>
                  Hides your identity and creates separate anonymous clones inside each social circle.
                </Text>
              </View>
              <Switch
                value={isAnonymous}
                onValueChange={setIsAnonymous}
                trackColor={{ false: '#334155', true: '#a855f7' }}
              />
            </View>

            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: avatarColor }]}
              onPress={handleSave}
              disabled={isSaving}
            >
              <Text style={styles.saveBtnText}>
                {isSaving ? 'Saving...' : 'Save Account Changes'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Pending Invitations Section (Connections & Circles) */}
          {(incomingConnectionInvites.length > 0 || pendingCircleInvites.length > 0) && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Pending Invitations</Text>

              {incomingConnectionInvites.map((inv, idx) => {
                const requesterId =
                  inv.user_id_1 === currentUser.id ? inv.user_id_2 : inv.user_id_1;
                const requester = profileLookup[requesterId];
                return (
                  <View key={`conn-inv-${idx}`} style={styles.inviteRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inviteType}>CONNECTION INVITE</Text>
                      <Text style={styles.inviteName}>
                        @{requester?.username || 'User'} wants to connect
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.acceptBtn}
                      onPress={() => onAcceptConnection(requesterId)}
                    >
                      <Text style={styles.acceptBtnText}>Accept</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.declineBtn}
                      onPress={() => onDeclineConnection(requesterId)}
                    >
                      <Text style={styles.declineBtnText}>Decline</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}

              {pendingCircleInvites.map((inv) => {
                const circle = circles.find((c) => c.id === inv.circle_id);
                const inviter = profileLookup[inv.inviter_id];
                return (
                  <View key={inv.id} style={styles.inviteRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inviteType}>SOCIAL CIRCLE INVITE</Text>
                      <Text style={styles.inviteName}>
                        {circle?.name || 'Social Circle'} (from @{inviter?.username || 'connection'})
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.acceptBtn}
                      onPress={() => onRespondCircleInvite(inv, true)}
                    >
                      <Text style={styles.acceptBtnText}>Join</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.declineBtn}
                      onPress={() => onRespondCircleInvite(inv, false)}
                    >
                      <Text style={styles.declineBtnText}>Decline</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          )}

          {/* All Social Circles Section */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              All My Social Circles ({myCircles.length})
            </Text>
            {myCircles.length === 0 ? (
              <Text style={styles.emptyText}>You haven't joined any social circles yet.</Text>
            ) : (
              myCircles.map((c) => {
                const isStrong = checkIsStrongCircle(c.id, circleMembers, connections);
                const isAdmin = c.admin_id === currentUser.id;
                return (
                  <View key={c.id} style={styles.circleListItem}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.circleTitleRow}>
                        <Text style={styles.circleItemName}>{c.name}</Text>
                        {isAdmin && (
                          <View style={styles.adminBadge}>
                            <Text style={styles.adminBadgeText}>ADMIN</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.circleMetaText}>
                        {c.member_count} Members •{' '}
                        {isStrong
                          ? 'Strong Circle (All Connected • Solid Ring)'
                          : 'Weak Circle (Partial Links • Dotted Ring)'}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </View>

          {/* Create a New Social Circle & Invite Connections */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Create New Social Circle</Text>
            <Text style={styles.subHint}>
              You will be the Admin. Select any of your mutual connections to invite them.
            </Text>

            <Text style={styles.label}>Circle Name</Text>
            <TextInput
              style={styles.input}
              value={newCircleName}
              onChangeText={setNewCircleName}
              placeholder="e.g. Founders Guild"
              placeholderTextColor="#64748b"
            />

            <Text style={styles.label}>
              Invite Mutual Connections ({selectedInvitees.length} selected)
            </Text>
            <View style={styles.connectionsGrid}>
              {myConnectedProfiles.length === 0 ? (
                <Text style={styles.emptyText}>
                  Connect with users on the map first to invite them to circles.
                </Text>
              ) : (
                myConnectedProfiles.map((friend) => {
                  const selected = selectedInvitees.includes(friend.id);
                  return (
                    <TouchableOpacity
                      key={friend.id}
                      style={[styles.friendChip, selected && styles.friendChipSelected]}
                      onPress={() => toggleSelectInvitee(friend.id)}
                    >
                      <Text
                        style={[
                          styles.friendChipText,
                          selected && styles.friendChipTextSelected,
                        ]}
                      >
                        @{friend.username} {selected ? '✓' : '+'}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>

            <TouchableOpacity
              style={styles.createCircleBtn}
              onPress={handleCreateNewCircle}
              disabled={isCreatingCircle}
            >
              <Text style={styles.saveBtnText}>
                {isCreatingCircle ? 'Creating...' : 'Create Circle & Send Invites'}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090d16',
  },
  header: {
    paddingTop: 56,
    paddingBottom: 14,
    paddingHorizontal: 16,
    backgroundColor: '#0f172a',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  backBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  backBtnText: {
    color: '#38bdf8',
    fontSize: 13,
    fontWeight: '700',
  },
  headerTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '800',
  },
  signOutBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#1e293b',
    borderRadius: 6,
  },
  signOutText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 48,
    gap: 16,
  },
  card: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  avatarBox: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2.5,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1e293b',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    color: '#090d16',
    fontSize: 26,
    fontWeight: '900',
  },
  statsRow: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginLeft: 16,
    backgroundColor: '#1e293b',
    paddingVertical: 14,
    borderRadius: 12,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    color: '#f8fafc',
    fontSize: 22,
    fontWeight: '800',
  },
  statLabel: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    backgroundColor: '#334155',
  },
  changePhotoText: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 10,
  },
  label: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: 14,
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#1e293b',
    color: '#f8fafc',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
    fontSize: 14,
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  swatchActive: {
    borderWidth: 2.5,
    borderColor: '#ffffff',
  },
  onlineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    backgroundColor: '#1e293b',
    padding: 12,
    borderRadius: 10,
  },
  onlineLabel: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '600',
  },
  privacyHint: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 3,
    lineHeight: 15,
  },
  saveBtn: {
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 16,
  },
  saveBtnText: {
    color: '#090d16',
    fontWeight: '800',
    fontSize: 14,
  },
  sectionTitle: {
    color: '#f8fafc',
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 8,
  },
  subHint: {
    color: '#94a3b8',
    fontSize: 12,
    marginBottom: 8,
  },
  emptyText: {
    color: '#64748b',
    fontSize: 13,
    marginTop: 4,
  },
  inviteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    padding: 12,
    borderRadius: 10,
    marginTop: 8,
    gap: 8,
  },
  inviteType: {
    color: '#fbbf24',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  inviteName: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  acceptBtn: {
    backgroundColor: '#34d399',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
  },
  acceptBtnText: {
    color: '#090d16',
    fontWeight: '800',
    fontSize: 12,
  },
  declineBtn: {
    backgroundColor: '#334155',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 6,
  },
  declineBtnText: {
    color: '#cbd5e1',
    fontWeight: '600',
    fontSize: 12,
  },
  circleListItem: {
    backgroundColor: '#1e293b',
    padding: 12,
    borderRadius: 10,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  circleTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  circleItemName: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '700',
  },
  adminBadge: {
    backgroundColor: 'rgba(251, 191, 36, 0.2)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#fbbf24',
  },
  adminBadgeText: {
    color: '#fbbf24',
    fontSize: 9,
    fontWeight: '800',
  },
  circleMetaText: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 4,
  },
  connectionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  friendChip: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  friendChipSelected: {
    backgroundColor: 'rgba(129, 140, 248, 0.2)',
    borderColor: '#818cf8',
  },
  friendChipText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
  },
  friendChipTextSelected: {
    color: '#818cf8',
    fontWeight: '800',
  },
  createCircleBtn: {
    backgroundColor: '#818cf8',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 16,
  },
});