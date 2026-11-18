import React from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { Profile } from '../types/map';

interface TopHudProps {
  nodeCount: number;
  circleCount: number;
  isMacroView: boolean;
  mapMode: 'network' | 'circles';
  myProfile?: Profile;
  onToggleMapMode: (mode: 'network' | 'circles') => void;
  onOpenMyProfile: () => void;
  onOpenCirclesOverview: () => void;
  onOpenConnections: () => void;
  onRecenter: () => void;
}

export default function TopHud({
  nodeCount,
  circleCount,
  isMacroView,
  mapMode,
  myProfile,
  onToggleMapMode,
  onOpenMyProfile,
  onOpenCirclesOverview,
  onOpenConnections,
  onRecenter,
}: TopHudProps) {
  return (
    <View style={styles.topContainer} pointerEvents="box-none">
      {/* Row 1: Stats + Profile & Recenter */}
      <View style={styles.topRow} pointerEvents="box-none">
        <View style={styles.debugBox} pointerEvents="none">
          <Text style={styles.debugText}>
            Nodes: {nodeCount} | Circles: {circleCount} | {isMacroView ? 'LOD' : 'Detail'}
          </Text>
        </View>

        <View style={styles.rightActions}>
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

      {/* Row 2: Map Mode Switcher (Node Network Map vs. Social Circle Map) */}
      <View style={styles.modeToggleContainer} pointerEvents="box-none">
        <TouchableOpacity
          style={[
            styles.modeSegment,
            mapMode === 'network' && styles.modeSegmentActiveNetwork,
          ]}
          onPress={() => onToggleMapMode('network')}
        >
          <Text
            style={[
              styles.modeSegmentText,
              mapMode === 'network' && styles.modeSegmentTextActive,
            ]}
          >
            ⬡ Node Network Map
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.modeSegment,
            mapMode === 'circles' && styles.modeSegmentActiveCircles,
          ]}
          onPress={() => onToggleMapMode('circles')}
        >
          <Text
            style={[
              styles.modeSegmentText,
              mapMode === 'circles' && styles.modeSegmentTextActive,
            ]}
          >
            ◎ Social Circle Map
          </Text>
        </TouchableOpacity>
      </View>

      {/* Row 3: Dedicated Directory Pages */}
      <View style={styles.navRow} pointerEvents="box-none">
        <TouchableOpacity style={styles.navPillCircles} onPress={onOpenCirclesOverview}>
          <Text style={styles.navPillCirclesText}>Circles List & Chat</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navPillConnections} onPress={onOpenConnections}>
          <Text style={styles.navPillConnectionsText}>Connections & DMs</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topContainer: {
    position: 'absolute',
    top: 54,
    left: 14,
    right: 14,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  debugBox: {
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    paddingHorizontal: 10,
    paddingVertical: 7,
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
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#38bdf8',
  },
  recenterText: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '700',
  },
  modeToggleContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    borderColor: '#334155',
  },
  modeSegment: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  modeSegmentActiveNetwork: {
    backgroundColor: '#38bdf8',
  },
  modeSegmentActiveCircles: {
    backgroundColor: '#a855f7',
  },
  modeSegmentText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '800',
  },
  modeSegmentTextActive: {
    color: '#090d16',
  },
  navRow: {
    flexDirection: 'row',
    gap: 8,
  },
  navPillCircles: {
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#34d399',
  },
  navPillCirclesText: {
    color: '#34d399',
    fontSize: 11,
    fontWeight: '800',
  },
  navPillConnections: {
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#38bdf8',
  },
  navPillConnectionsText: {
    color: '#38bdf8',
    fontSize: 11,
    fontWeight: '800',
  },
});