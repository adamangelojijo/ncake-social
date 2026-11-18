import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { Profile } from '../types/map';

interface TopHudProps {
  nodeCount: number;
  circleCount: number;
  isMacroView: boolean;
  myProfile?: Profile;
  onOpenMyProfile: () => void;
  onRecenter: () => void;
}

export default function TopHud({
  nodeCount,
  circleCount,
  isMacroView,
  myProfile,
  onOpenMyProfile,
  onRecenter,
}: TopHudProps) {
  return (
    <View style={styles.topBar} pointerEvents="box-none">
      <View style={styles.debugBox} pointerEvents="none">
        <Text style={styles.debugText}>
          Nodes: {nodeCount} | Circles: {circleCount} | {isMacroView ? 'LOD' : 'Detail'}
        </Text>
      </View>

      <View style={styles.topRightActions}>
        <TouchableOpacity style={styles.profileBtn} onPress={onOpenMyProfile}>
          {myProfile?.avatar_url ? (
            <Image source={{ uri: myProfile.avatar_url }} style={styles.miniAvatar} />
          ) : (
            <View
              style={[
                styles.miniDot,
                { backgroundColor: myProfile?.is_online !== false ? '#22c55e' : '#64748b' },
              ]}
            />
          )}
          <Text style={styles.profileBtnText}>@{myProfile?.username || 'Me'}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.recenterBtn} onPress={onRecenter}>
          <Text style={styles.recenterText}>Recenter</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    position: 'absolute',
    top: 56,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  debugBox: {
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  debugText: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
  },
  profileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#818cf8',
  },
  miniAvatar: {
    width: 18,
    height: 18,
    borderRadius: 9,
    marginRight: 6,
  },
  miniDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginRight: 6,
  },
  profileBtnText: {
    color: '#f8fafc',
    fontSize: 12,
    fontWeight: '700',
  },
  recenterBtn: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#38bdf8',
  },
  recenterText: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '700',
  },
});