import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  StyleSheet,
  Dimensions,
  View,
  Modal,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Canvas, Circle, Group, Line, BlurMask, vec } from '@shopify/react-native-skia';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  useDerivedValue,
  useSharedValue,
  useAnimatedReaction,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';
import EntitySheet from './EntitySheet';
import SkiaUserNode from './src/components/SkiaUserNode';
import TopHud from './src/components/TopHud';
import SuggestionBanner from './src/components/SuggestionBanner';
import {
  Profile,
  CircleData,
  Connection,
  CircleMember,
  CircleSuggestion,
  CURRENT_USER_ID,
  MIN_ZOOM,
  MAX_ZOOM,
  WORLD_BOUND,
  NEON_PALETTE,
} from './src/types/map';
import {
  fetchVisibleProfiles,
  fetchCircles,
  fetchConnections,
  fetchCircleMembers,
  fetchPendingSuggestions,
  acceptCircleSuggestion,
  recalculateNodePositions,
  updateUserProfile,
  toggleCircleMembership,
  toggleUserConnection,
  subscribeToPositionUpdates,
  subscribeToSuggestions,
  subscribeToCircles,
} from './api';

const { width, height } = Dimensions.get('window');

export default function SocialMapView() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [circles, setCircles] = useState<CircleData[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [circleMembers, setCircleMembers] = useState<CircleMember[]>([]);
  const [suggestions, setSuggestions] = useState<CircleSuggestion[]>([]);
  const [isCreatingCircle, setIsCreatingCircle] = useState(false);
  const [isMacroView, setIsMacroView] = useState(false);

  const [activeEntity, setActiveEntity] = useState<{ type: 'profile' | 'circle'; data: any } | null>(null);
  const [isModalVisible, setIsModalVisible] = useState(false);

  const scale = useSharedValue(1);
  const translateX = useSharedValue(width / 2);
  const translateY = useSharedValue(height / 2);

  const savedScale = useSharedValue(1);
  const savedX = useSharedValue(width / 2);
  const savedY = useSharedValue(height / 2);

  const profilesRef = useRef<Profile[]>([]);
  const circlesRef = useRef<CircleData[]>([]);

  useEffect(() => {
    profilesRef.current = profiles;
  }, [profiles]);

  useEffect(() => {
    circlesRef.current = circles;
  }, [circles]);

  useAnimatedReaction(
    () => scale.value < 0.65,
    (macro, prevMacro) => {
      if (macro !== prevMacro) {
        runOnJS(setIsMacroView)(macro);
      }
    }
  );

  async function loadMapData() {
    try {
      const [dataProfiles, dataCircles, dataConnections, dataMembers, dataSuggestions] =
        await Promise.all([
          fetchVisibleProfiles(-2000, 2000, -2000, 2000),
          fetchCircles(),
          fetchConnections().catch(() => []),
          fetchCircleMembers().catch(() => []),
          fetchPendingSuggestions(CURRENT_USER_ID).catch(() => []),
        ]);

      setProfiles(dataProfiles);
      setCircles(dataCircles);
      setConnections(dataConnections);
      setCircleMembers(dataMembers);
      setSuggestions(dataSuggestions);
    } catch (err) {
      console.error('Error loading map data:', err);
    }
  }

  useEffect(() => {
    async function initMap() {
      await recalculateNodePositions().catch(console.error);
      await loadMapData();
    }

    initMap();

    const posSub = subscribeToPositionUpdates((updatedProfile: Profile) => {
      setProfiles((prev) =>
        prev.map((p) => (p.id === updatedProfile.id ? { ...p, ...updatedProfile } : p))
      );
    });

    const sugSub = subscribeToSuggestions((payload: any) => {
      if (payload.eventType === 'UPDATE' && payload.new.is_created) {
        setSuggestions((prev) => prev.filter((s) => s.id !== payload.new.id));
      } else if (payload.eventType === 'INSERT' && !payload.new.is_created) {
        if (payload.new.member_ids?.includes(CURRENT_USER_ID)) {
          setSuggestions((prev) => [...prev, payload.new]);
        }
      }
    });

    const circleSub = subscribeToCircles(async () => {
      await loadMapData();
    });

    return () => {
      posSub.unsubscribe();
      sugSub.unsubscribe();
      circleSub.unsubscribe();
    };
  }, []);

  const circleColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    circles.forEach((c, idx) => {
      map[c.id] = NEON_PALETTE[idx % NEON_PALETTE.length];
    });
    return map;
  }, [circles]);

  const circleDataMap = useMemo(() => {
    const map: Record<string, CircleData> = {};
    circles.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [circles]);

  const userCircleColors = useMemo(() => {
    const map: Record<string, string[]> = {};
    circleMembers.forEach((cm) => {
      const color = circleColorMap[cm.circle_id];
      if (color) {
        if (!map[cm.user_id]) map[cm.user_id] = [];
        if (!map[cm.user_id].includes(color)) {
          map[cm.user_id].push(color);
        }
      }
    });
    return map;
  }, [circleMembers, circleColorMap]);

  const profileMap = useMemo(() => {
    const map: Record<string, Profile> = {};
    profiles.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [profiles]);

  const openSheet = (entity: { type: 'profile' | 'circle'; data: any }) => {
    setActiveEntity(entity);
    setIsModalVisible(true);
  };

  const handleOpenMyProfile = () => {
    const me = profileMap[CURRENT_USER_ID];
    if (!me) return;

    scale.value = withSpring(1.2);
    savedScale.value = 1.2;
    translateX.value = withSpring(width / 2 - me.x * 1.2);
    translateY.value = withSpring(height / 2 - me.y * 1.2);
    savedX.value = width / 2 - me.x * 1.2;
    savedY.value = height / 2 - me.y * 1.2;

    openSheet({ type: 'profile', data: me });
  };

  const handleSaveProfile = async (updates: {
    username: string;
    bio: string;
    avatar_color: string;
    avatar_url?: string;
    is_online: boolean;
  }) => {
    setProfiles((prev) =>
      prev.map((p) => (p.id === CURRENT_USER_ID ? { ...p, ...updates } : p))
    );

    try {
      await updateUserProfile(CURRENT_USER_ID, updates);
    } catch (err) {
      console.error('Failed to save profile:', err);
      await loadMapData();
    }
  };

  const handleToggleCircleMembership = async (circle: CircleData, isMember: boolean) => {
    const nextCount = isMember ? Math.max(1, circle.member_count - 1) : circle.member_count + 1;

    setCircles((prev) =>
      prev.map((c) => (c.id === circle.id ? { ...c, member_count: nextCount } : c))
    );

    if (isMember) {
      setCircleMembers((prev) =>
        prev.filter((cm) => !(cm.circle_id === circle.id && cm.user_id === CURRENT_USER_ID))
      );
    } else {
      setCircleMembers((prev) => [...prev, { circle_id: circle.id, user_id: CURRENT_USER_ID }]);
    }

    setIsModalVisible(false);

    try {
      await toggleCircleMembership(circle.id, CURRENT_USER_ID, isMember, circle.member_count);
      await loadMapData();
    } catch (err) {
      console.error('Failed to toggle circle membership:', err);
      await loadMapData();
    }
  };

  const handleToggleConnection = async (targetUserId: string, isConnected: boolean) => {
    if (isConnected) {
      setConnections((prev) =>
        prev.filter(
          (c) =>
            !(
              (c.user_id_1 === CURRENT_USER_ID && c.user_id_2 === targetUserId) ||
              (c.user_id_1 === targetUserId && c.user_id_2 === CURRENT_USER_ID)
            )
        )
      );
    } else {
      setConnections((prev) => [
        ...prev,
        { user_id_1: CURRENT_USER_ID, user_id_2: targetUserId },
      ]);
    }

    try {
      await toggleUserConnection(CURRENT_USER_ID, targetUserId, isConnected);
    } catch (err) {
      console.error('Failed to toggle connection:', err);
      await loadMapData();
    }
  };

  const handleCanvasTap = (screenX: number, screenY: number) => {
    const currentScale = scale.value;
    const currentTx = translateX.value;
    const currentTy = translateY.value;

    const worldX = (screenX - currentTx) / currentScale;
    const worldY = (screenY - currentTy) / currentScale;

    if (currentScale >= 0.65) {
      for (const profile of profilesRef.current) {
        const hitRadius = 28;
        const dx = worldX - profile.x;
        const dy = worldY - profile.y;
        if (Math.sqrt(dx * dx + dy * dy) <= hitRadius) {
          openSheet({ type: 'profile', data: profile });
          return;
        }
      }
    }

    for (const circle of circlesRef.current) {
      const radius = Math.max(50, 35 + circle.member_count * 16);
      const dx = worldX - circle.center_x;
      const dy = worldY - circle.center_y;
      if (Math.sqrt(dx * dx + dy * dy) <= radius) {
        openSheet({ type: 'circle', data: circle });
        return;
      }
    }
  };

  const panGesture = Gesture.Pan()
    .onUpdate((e) => {
      'worklet';
      const maxPanX = WORLD_BOUND * scale.value;
      const maxPanY = WORLD_BOUND * scale.value;
      const nextX = savedX.value + e.translationX;
      const nextY = savedY.value + e.translationY;

      translateX.value = Math.max(width / 2 - maxPanX, Math.min(width / 2 + maxPanX, nextX));
      translateY.value = Math.max(height / 2 - maxPanY, Math.min(height / 2 + maxPanY, nextY));
    })
    .onEnd(() => {
      'worklet';
      savedX.value = translateX.value;
      savedY.value = translateY.value;
    });

  const pinchGesture = Gesture.Pinch()
    .onUpdate((e) => {
      'worklet';
      scale.value = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, savedScale.value * e.scale));
    })
    .onEnd(() => {
      'worklet';
      savedScale.value = scale.value;
    });

  const tapGesture = Gesture.Tap()
    .numberOfTaps(1)
    .onStart((e) => {
      runOnJS(handleCanvasTap)(e.x, e.y);
    });

  const composedGestures = Gesture.Race(
    tapGesture,
    Gesture.Simultaneous(panGesture, pinchGesture)
  );

  const cameraTransform = useDerivedValue(() => [
    { translateX: translateX.value },
    { translateY: translateY.value },
    { scale: scale.value },
  ]);

  const handleRecenter = () => {
    scale.value = withSpring(1);
    savedScale.value = 1;
    translateX.value = withSpring(width / 2);
    translateY.value = withSpring(height / 2);
    savedX.value = width / 2;
    savedY.value = height / 2;
  };

  const handleCreateSuggestedCircle = async (suggestion: CircleSuggestion) => {
    setIsCreatingCircle(true);
    try {
      await acceptCircleSuggestion(suggestion);
      setSuggestions((prev) => prev.filter((s) => s.id !== suggestion.id));
      await loadMapData();
    } catch (err: any) {
      console.error('Suggestion error:', err.message);
    } finally {
      setIsCreatingCircle(false);
    }
  };

  const activeSuggestion = suggestions[0];
  const myProfile = profileMap[CURRENT_USER_ID];

  return (
    <View style={styles.container}>
      <GestureDetector gesture={composedGestures}>
        <View style={styles.container}>
          <Canvas style={styles.canvas}>
            <Group transform={cameraTransform}>
              <Circle
                cx={0}
                cy={0}
                r={WORLD_BOUND}
                color="rgba(51, 65, 85, 0.25)"
                style="stroke"
                strokeWidth={2}
              />
              <Circle cx={0} cy={0} r={3} color="rgba(255, 255, 255, 0.25)" />

              {/* 1. Mutual Connection Tethers */}
              {!isMacroView &&
                connections.map((conn, idx) => {
                  const p1 = profileMap[conn.user_id_1];
                  const p2 = profileMap[conn.user_id_2];
                  if (!p1 || !p2) return null;
                  return (
                    <Line
                      key={`conn-${idx}`}
                      p1={vec(p1.x, p1.y)}
                      p2={vec(p2.x, p2.y)}
                      color="rgba(148, 163, 184, 0.22)"
                      strokeWidth={1.5}
                    />
                  );
                })}

              {/* 1B. Multi-Circle Centroid Gravity Tethers */}
              {!isMacroView &&
                circleMembers.map((cm, idx) => {
                  const user = profileMap[cm.user_id];
                  const circle = circleDataMap[cm.circle_id];
                  const userColors = userCircleColors[cm.user_id] || [];
                  if (!user || !circle || userColors.length < 2) return null;
                  const neonColor = circleColorMap[cm.circle_id] || '#818cf8';
                  return (
                    <Line
                      key={`grav-${idx}`}
                      p1={vec(user.x, user.y)}
                      p2={vec(circle.center_x, circle.center_y)}
                      color={neonColor}
                      strokeWidth={1}
                      opacity={0.28}
                    />
                  );
                })}

              {/* 2. Unformed Clique Smart Suggestion Aura */}
              {activeSuggestion && (
                <Group>
                  <Circle
                    cx={activeSuggestion.center_x}
                    cy={activeSuggestion.center_y}
                    r={85}
                    color="#fbbf24"
                    style="stroke"
                    strokeWidth={4}
                    opacity={0.35}
                  >
                    <BlurMask blur={14} style="normal" />
                  </Circle>
                  <Circle
                    cx={activeSuggestion.center_x}
                    cy={activeSuggestion.center_y}
                    r={85}
                    color="#fbbf24"
                    style="stroke"
                    strokeWidth={1.5}
                    opacity={0.85}
                  />
                </Group>
              )}

              {/* 3. Neon Orbital Rings */}
              {circles.map((circle) => {
                const densityRadius = Math.max(50, 35 + circle.member_count * 16);
                const neonColor = circleColorMap[circle.id] || '#818cf8';

                return (
                  <Group key={circle.id}>
                    <Circle
                      cx={circle.center_x}
                      cy={circle.center_y}
                      r={densityRadius}
                      color={neonColor}
                      style="stroke"
                      strokeWidth={6}
                      opacity={0.35}
                    >
                      <BlurMask blur={12} style="normal" />
                    </Circle>
                    <Circle
                      cx={circle.center_x}
                      cy={circle.center_y}
                      r={densityRadius - 8}
                      color={neonColor}
                      style="stroke"
                      strokeWidth={1}
                      opacity={0.3}
                    />
                    <Circle
                      cx={circle.center_x}
                      cy={circle.center_y}
                      r={densityRadius}
                      color={neonColor}
                      style="stroke"
                      strokeWidth={2.5}
                      opacity={0.95}
                    />

                    {isMacroView && (
                      <Group>
                        <Circle
                          cx={circle.center_x}
                          cy={circle.center_y}
                          r={24}
                          color={neonColor}
                          opacity={0.85}
                        />
                        <Circle
                          cx={circle.center_x}
                          cy={circle.center_y}
                          r={24}
                          color="#ffffff"
                          style="stroke"
                          strokeWidth={2}
                        />
                      </Group>
                    )}
                  </Group>
                );
              })}

              {/* 4. Modular Skia User Nodes (with Clipped Profile Pictures) */}
              {!isMacroView &&
                profiles.map((profile) => (
                  <SkiaUserNode
                    key={profile.id}
                    profile={profile}
                    memberColors={userCircleColors[profile.id] || []}
                  />
                ))}
            </Group>
          </Canvas>
        </View>
      </GestureDetector>

      {/* Modular Top Bar HUD */}
      <TopHud
        nodeCount={profiles.length}
        circleCount={circles.length}
        isMacroView={isMacroView}
        myProfile={myProfile}
        onOpenMyProfile={handleOpenMyProfile}
        onRecenter={handleRecenter}
      />

      {/* Modular Smart Clique Suggestion Banner */}
      <SuggestionBanner
        suggestion={activeSuggestion}
        isCreating={isCreatingCircle}
        onCreate={handleCreateSuggestedCircle}
        onDismiss={(id) => setSuggestions((prev) => prev.filter((s) => s.id !== id))}
      />

      {/* Slide-up Modal Sheet */}
      <Modal
        visible={isModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setIsModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <TouchableOpacity
            style={styles.dismissArea}
            activeOpacity={1}
            onPress={() => setIsModalVisible(false)}
          />
          <View style={styles.modalContent}>
            <EntitySheet
              entity={activeEntity}
              currentUserId={CURRENT_USER_ID}
              circles={circles}
              circleMembers={circleMembers}
              connections={connections}
              onSaveProfile={handleSaveProfile}
              onToggleCircleMembership={handleToggleCircleMembership}
              onToggleConnection={handleToggleConnection}
              onClose={() => setIsModalVisible(false)}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090d16',
  },
  canvas: {
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  dismissArea: {
    flex: 1,
  },
  modalContent: {
    height: '65%',
    backgroundColor: '#0f172a',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
});