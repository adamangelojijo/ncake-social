import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Switch,
  Image,
  ActivityIndicator,
} from 'react-native';
import { pickAndUploadAvatar } from './src/services/avatarService';

const AVATAR_SWATCHES = ['#38bdf8', '#818cf8', '#34d399', '#f472b6', '#fbbf24', '#a855f7'];

interface EntitySheetProps {
  entity: { type: 'profile' | 'circle'; data: any } | null;
  currentUserId: string;
  circles: any[];
  circleMembers: { circle_id: string; user_id: string }[];
  connections: { user_id_1: string; user_id_2: string }[];
  onSaveProfile: (updates: {
    username: string;
    bio: string;
    avatar_color: string;
    avatar_url?: string;
    is_online: boolean;
  }) => Promise<void>;
  onToggleCircleMembership: (circle: any, isMember: boolean) => Promise<void>;
  onToggleConnection: (targetUserId: string, isConnected: boolean) => Promise<void>;
  onClose: () => void;
}

export default function EntitySheet({
  entity,
  currentUserId,
  circles,
  circleMembers,
  connections,
  onSaveProfile,
  onToggleCircleMembership,
  onToggleConnection,
  onClose,
}: EntitySheetProps) {
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [avatarColor, setAvatarColor] = useState('#38bdf8');
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [isOnline, setIsOnline] = useState(true);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (entity?.type === 'profile') {
      setUsername(entity.data.username || '');
      setBio(entity.data.bio || 'Exploring the spatial network.');
      setAvatarColor(entity.data.avatar_color || '#38bdf8');
      setAvatarUrl(entity.data.avatar_url || undefined);
      setIsOnline(entity.data.is_online !== false);
    }
  }, [entity]);

  if (!entity) {
    return (
      <View style={styles.sheetContent}>
        <Text style={styles.placeholderText}>Tap any node or circle on the map.</Text>
      </View>
    );
  }

  if (entity.type === 'profile') {
    const profile = entity.data;
    const isSelf = profile.id === currentUserId;

    const memberCircleIds = circleMembers
      .filter((cm) => cm.user_id === profile.id)
      .map((cm) => cm.circle_id);
    const userCircles = circles.filter((c) => memberCircleIds.includes(c.id));

    if (isSelf) {
      const handlePickPhoto = async () => {
        setIsUploadingPhoto(true);
        try {
          const uploadedUrl = await pickAndUploadAvatar(currentUserId);
          if (uploadedUrl) {
            setAvatarUrl(uploadedUrl);
          }
        } finally {
          setIsUploadingPhoto(false);
        }
      };

      const handleSave = async () => {
        if (!username.trim()) return;
        setIsSaving(true);
        try {
          await onSaveProfile({
            username: username.trim(),
            bio: bio.trim(),
            avatar_color: avatarColor,
            avatar_url: avatarUrl,
            is_online: isOnline,
          });
          onClose();
        } finally {
          setIsSaving(false);
        }
      };

      return (
        <ScrollView style={styles.sheetContent} contentContainerStyle={{ paddingBottom: 28 }}>
          <View style={styles.headerRow}>
            <View style={styles.avatarHeaderLeft}>
              <TouchableOpacity
                style={[styles.avatarPickerCircle, { borderColor: avatarColor }]}
                onPress={handlePickPhoto}
                disabled={isUploadingPhoto}
              >
                {isUploadingPhoto ? (
                  <ActivityIndicator color="#38bdf8" />
                ) : avatarUrl ? (
                  <Image source={{ uri: avatarUrl }} style={styles.avatarPreviewImg} />
                ) : (
                  <View style={[styles.avatarFallback, { backgroundColor: avatarColor }]}>
                    <Text style={styles.avatarFallbackText}>
                      {(username || 'U')[0].toUpperCase()}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
              <View style={{ marginLeft: 14 }}>
                <Text style={styles.badgeText}>YOUR CITIZEN NODE</Text>
                <Text style={styles.title}>Edit Profile</Text>
                <TouchableOpacity onPress={handlePickPhoto}>
                  <Text style={styles.changePhotoLink}>
                    {avatarUrl ? 'Change Profile Photo' : '+ Upload Profile Photo'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.CoordPill}>
              <Text style={styles.coordText}>
                ({Math.round(profile.x)}, {Math.round(profile.y)})
              </Text>
            </View>
          </View>

          <Text style={styles.label}>Username</Text>
          <TextInput
            style={styles.input}
            value={username}
            onChangeText={setUsername}
            placeholder="Username"
            placeholderTextColor="#64748b"
            autoCapitalize="none"
          />

          <Text style={styles.label}>Bio / Status Note</Text>
          <TextInput
            style={styles.input}
            value={bio}
            onChangeText={setBio}
            placeholder="What are you building?"
            placeholderTextColor="#64748b"
          />

          <Text style={styles.label}>Node Ring & Fallback Color</Text>
          <View style={styles.swatchRow}>
            {AVATAR_SWATCHES.map((swatch) => (
              <TouchableOpacity
                key={swatch}
                style={[
                  styles.swatch,
                  { backgroundColor: swatch },
                  avatarColor === swatch && styles.swatchSelected,
                ]}
                onPress={() => setAvatarColor(swatch)}
              />
            ))}
          </View>

          <View style={styles.switchRow}>
            <View>
              <Text style={styles.labelInline}>Online Presence Beacon</Text>
              <Text style={styles.subHint}>
                {isOnline ? 'Showing active green beacon' : 'Showing offline slate dot'}
              </Text>
            </View>
            <Switch
              value={isOnline}
              onValueChange={setIsOnline}
              trackColor={{ false: '#334155', true: '#22c55e' }}
            />
          </View>

          <Text style={styles.label}>Active Circle Memberships ({userCircles.length})</Text>
          <View style={styles.tagWrap}>
            {userCircles.map((c) => (
              <View key={c.id} style={styles.circleTag}>
                <Text style={styles.circleTagText}>{c.name}</Text>
              </View>
            ))}
          </View>

          <TouchableOpacity
            style={[styles.primaryButton, { backgroundColor: avatarColor }]}
            onPress={handleSave}
            disabled={isSaving}
          >
            <Text style={styles.primaryButtonText}>
              {isSaving ? 'Syncing...' : 'Save Profile Changes'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      );
    }

    // Other Citizen Inspector
    const isConnected = connections.some(
      (c) =>
        (c.user_id_1 === currentUserId && c.user_id_2 === profile.id) ||
        (c.user_id_1 === profile.id && c.user_id_2 === currentUserId)
    );

    return (
      <View style={styles.sheetContent}>
        <View style={styles.headerRow}>
          <View style={styles.avatarHeaderLeft}>
            {profile.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.otherAvatarImg} />
            ) : (
              <View
                style={[
                  styles.otherAvatarImg,
                  { backgroundColor: profile.avatar_color || '#38bdf8', justifyContent: 'center', alignItems: 'center' },
                ]}
              >
                <Text style={styles.avatarFallbackText}>
                  {(profile.username || 'U')[0].toUpperCase()}
                </Text>
              </View>
            )}
            <View style={{ marginLeft: 12 }}>
              <View style={styles.statusRow}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: profile.is_online !== false ? '#22c55e' : '#64748b' },
                  ]}
                />
                <Text style={styles.badgeText}>
                  {profile.is_online !== false ? 'ONLINE CITIZEN' : 'OFFLINE'}
                </Text>
              </View>
              <Text style={styles.title}>@{profile.username}</Text>
            </View>
          </View>
          <View style={styles.CoordPill}>
            <Text style={styles.coordText}>
              ({Math.round(profile.x)}, {Math.round(profile.y)})
            </Text>
          </View>
        </View>

        <Text style={styles.bioText}>{profile.bio || 'Exploring the spatial network.'}</Text>

        <Text style={styles.label}>Belongs to Circles ({userCircles.length})</Text>
        <View style={styles.tagWrap}>
          {userCircles.length === 0 ? (
            <Text style={styles.subHint}>No active circles yet</Text>
          ) : (
            userCircles.map((c) => (
              <View key={c.id} style={styles.circleTag}>
                <Text style={styles.circleTagText}>{c.name}</Text>
              </View>
            ))
          )}
        </View>

        <TouchableOpacity
          style={[
            styles.primaryButton,
            isConnected ? styles.secondaryButton : { backgroundColor: '#38bdf8' },
          ]}
          onPress={() => onToggleConnection(profile.id, isConnected)}
        >
          <Text style={isConnected ? styles.secondaryButtonText : styles.primaryButtonText}>
            {isConnected ? 'Disconnect Tether' : 'Connect Mutual Tether'}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Social Circle Inspector
  const circle = entity.data;
  const isMember = circleMembers.some(
    (cm) => cm.circle_id === circle.id && cm.user_id === currentUserId
  );

  return (
    <View style={styles.sheetContent}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.badgeText}>SOCIAL CIRCLE TERRITORY</Text>
          <Text style={styles.title}>{circle.name}</Text>
        </View>
        <View style={styles.CoordPill}>
          <Text style={styles.coordText}>{circle.member_count} Members</Text>
        </View>
      </View>

      <Text style={styles.bioText}>
        Joining or leaving this circle immediately recalculates your node's centroid gravity across
        the map.
      </Text>

      <TouchableOpacity
        style={[
          styles.primaryButton,
          isMember ? styles.leaveButton : { backgroundColor: '#818cf8' },
        ]}
        onPress={() => onToggleCircleMembership(circle, isMember)}
      >
        <Text style={isMember ? styles.leaveButtonText : styles.primaryButtonText}>
          {isMember ? 'Leave Circle (Shift Centroid)' : 'Join Circle (Pull Node Here)'}
        </Text>
      </TouchableOpacity>
    </View>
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
    marginBottom: 14,
  },
  avatarHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarPickerCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2.5,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1e293b',
  },
  avatarPreviewImg: {
    width: '100%',
    height: '100%',
  },
  otherAvatarImg: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: '#38bdf8',
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarFallbackText: {
    color: '#090d16',
    fontSize: 22,
    fontWeight: '900',
  },
  changePhotoLink: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#38bdf8',
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#f8fafc',
    marginTop: 2,
  },
  CoordPill: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  coordText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
  },
  bioText: {
    color: '#cbd5e1',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  label: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  labelInline: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '600',
  },
  subHint: {
    color: '#64748b',
    fontSize: 12,
    marginTop: 2,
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
    marginVertical: 4,
  },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchSelected: {
    borderColor: '#ffffff',
    transform: [{ scale: 1.12 }],
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    padding: 12,
    borderRadius: 10,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#334155',
  },
  tagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  circleTag: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#475569',
  },
  circleTagText: {
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: '600',
  },
  primaryButton: {
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 12,
  },
  primaryButtonText: {
    color: '#090d16',
    fontWeight: '800',
    fontSize: 14,
  },
  secondaryButton: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  secondaryButtonText: {
    color: '#ef4444',
    fontWeight: '700',
    fontSize: 14,
  },
  leaveButton: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  leaveButtonText: {
    color: '#ef4444',
    fontWeight: '700',
    fontSize: 14,
  },
  placeholderText: {
    color: '#64748b',
    textAlign: 'center',
    marginTop: 20,
  },
});