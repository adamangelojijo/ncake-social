import React, { useEffect, useRef, useState, useMemo } from 'react';
import { StyleSheet, Dimensions, View, Alert } from 'react-native';
import {
  Canvas,
  Circle,
  Group,
  Line,
  DashPathEffect,
  vec,
} from '@shopify/react-native-skia';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  useDerivedValue,
  useSharedValue,
  withSpring,
  withRepeat,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import SkiaUserNode from './src/components/SkiaUserNode';
import SkiaSocialCircles from './src/components/SkiaSocialCircles';
import TopHud from './src/components/TopHud';
import SuggestionBanner from './src/components/SuggestionBanner';
import CameraCrosshair from './src/components/CameraCrosshair';
import FloatingEntityCard from './src/components/FloatingEntityCard';
import AuthScreen from './src/screens/AuthScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import CirclesOverviewScreen from './src/screens/CirclesOverviewScreen';
import ConnectionsScreen from './src/screens/ConnectionsScreen';
import { computeNetworkGraphLayout } from './src/services/networkLayoutEngine';
import {
  computeGraphLayout,
  computeSpotlightState,
  findTappedCircle,
  ComputedCircle,
} from './src/services/circleEngine';
import {
  Profile,
  CircleData,
  Connection,
  CircleMember,
  CircleInvite,
  CircleJoinRequest,
  CircleSuggestion,
  MIN_ZOOM,
  MAX_ZOOM,
  WORLD_BOUND,
} from './src/types/map';
import {
  fetchVisibleProfiles,
  fetchCircles,
  fetchConnections,
  fetchCircleMembers,
  fetchCircleInvites,
  fetchCircleJoinRequests,
  fetchPendingSuggestions,
  acceptCircleSuggestion,
  recalculateNodePositions,
  updateUserProfile,
  updateCircleDetails,
  sendConnectionInvite,
  acceptConnectionInvite,
  removeOrDeclineConnection,
  createSocialCircleWithInvites,
  respondToCircleInvite,
  requestToJoinCircle,
  leaveSocialCircle,
  subscribeToPositionUpdates,
  subscribeToSuggestions,
  subscribeToCircles,
} from './api';

const { width, height } = Dimensions.get('window');
const SNAP_UNLOCK_THRESHOLD = 32; // px of drag resistance to break free from a snapped node

const sub = (a: number, b: number) => {
  'worklet';
  return a + -b;
};

const mul = (a: number, b: number) => {
  'worklet';
  return a / (1 / b);
};

export default function SocialMapView() {
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  const [mapMode, setMapMode] = useState<'network' | 'circles'>('network');

  const [isProfilePageOpen, setIsProfilePageOpen] = useState(false);
  const [isCirclesOverviewOpen, setIsCirclesOverviewOpen] = useState(false);
  const [selectedOverviewCircle, setSelectedOverviewCircle] = useState<ComputedCircle | null>(null);
  const [isConnectionsOpen, setIsConnectionsOpen] = useState(false);
  const [selectedDmPartner, setSelectedDmPartner] = useState<Profile | null>(null);

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [circles, setCircles] = useState<CircleData[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [circleMembers, setCircleMembers] = useState<CircleMember[]>([]);
  const [circleInvites, setCircleInvites] = useState<CircleInvite[]>([]);
  const [joinRequests, setJoinRequests] = useState<CircleJoinRequest[]>([]);
  const [suggestions, setSuggestions] = useState<CircleSuggestion[]>([]);
  const [isCreatingCircle, setIsCreatingCircle] = useState(false);

  const [activeEntity, setActiveEntity] = useState<{ type: 'profile' | 'circle'; data: any } | null>(null);

  // Camera shared values
  const scale = useSharedValue(1);
  const translateX = useSharedValue(width / 2);
  const translateY = useSharedValue(height / 2);

  const savedScale = useSharedValue(1);
  const savedX = useSharedValue(width / 2);
  const savedY = useSharedValue(height / 2);
  const isSnapped = useSharedValue(false);

  // Ambient lively animations: spinning dotted circles + online node breathing pulse
  const spinPhase = useSharedValue(0);
  const pulseValue = useSharedValue(0);

  useEffect(() => {
    spinPhase.value = withRepeat(withTiming(360, { duration: 18000 }), -1, false);
    pulseValue.value = withRepeat(withTiming(1, { duration: 2200 }), -1, true);
  }, []);

  const cameraTransform = useDerivedValue(() => [
    { translateX: translateX.value },
    { translateY: translateY.value },
    { scale: scale.value },
  ]);

  const activeUserId = currentUser?.id || '';
  const focusedCircleId =
    activeEntity?.type === 'circle' ? activeEntity.data.id : null;

  // 1. Egocentric Social Circle Layout (with Anonymous Clone Nodes & Magnet Pull)
  const circleLayout = useMemo(
    () =>
      computeGraphLayout(
        circles,
        circleMembers,
        profiles,
        connections,
        activeUserId,
        focusedCircleId
      ),
    [circles, circleMembers, profiles, connections, activeUserId, focusedCircleId]
  );

  // 2. Symmetrical Radial Tree Node Network Layout (Base Map)
  const networkProfiles = useMemo(
    () => computeNetworkGraphLayout(profiles, connections, activeUserId),
    [profiles, connections, activeUserId]
  );

  const activeProfiles = mapMode === 'network' ? networkProfiles : circleLayout.computedProfiles;
  const computedCircles = circleLayout.computedCircles;
  const laserTethers = circleLayout.laserTethers;

  // Track direct accepted connections of the logged-in user to make them visually prominent
  const directConnectionIds = useMemo(() => {
    const set = new Set<string>();
    connections.forEach((c) => {
      if (c.status === 'pending') return;
      if (c.user_id_1 === activeUserId) set.add(c.user_id_2);
      if (c.user_id_2 === activeUserId) set.add(c.user_id_1);
    });
    return set;
  }, [connections, activeUserId]);

  // BFS from currentUser to find everyone in their connected network component
  const reachableUserIds = useMemo(() => {
    const visited = new Set<string>();
    if (!activeUserId) return visited;

    const adj: Record<string, string[]> = {};
    connections.forEach((c) => {
      if (c.status === 'pending') return;
      if (!adj[c.user_id_1]) adj[c.user_id_1] = [];
      if (!adj[c.user_id_2]) adj[c.user_id_2] = [];
      adj[c.user_id_1].push(c.user_id_2);
      adj[c.user_id_2].push(c.user_id_1);
    });

    const queue = [activeUserId];
    visited.add(activeUserId);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const next of adj[curr] || []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    return visited;
  }, [connections, activeUserId]);

  // Users from any disconnected network who sent ME a pending connection request stay visible
  const incomingPendingSenderIds = useMemo(() => {
    const set = new Set<string>();
    connections.forEach((c) => {
      if (c.status !== 'pending') return;
      const involvesMe = c.user_id_1 === activeUserId || c.user_id_2 === activeUserId;
      if (involvesMe && c.requester_id && c.requester_id !== activeUserId) {
        set.add(c.requester_id);
      }
    });
    return set;
  }, [connections, activeUserId]);

  // 3. Spotlight Dimming State
  const { hasSpotlight, highlightedUserIds, highlightedCircleIds } = useMemo(
    () => computeSpotlightState(activeEntity, mapMode, computedCircles, connections),
    [activeEntity, mapMode, computedCircles, connections]
  );

  const profileMap = useMemo(() => {
    const map: Record<string, Profile> = {};
    activeProfiles.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [activeProfiles]);

  // Keep the FloatingEntityCard synced with live profile/circle edits
  const liveActiveEntity = useMemo(() => {
    if (!activeEntity) return null;
    if (activeEntity.type === 'profile') {
      const updated = profileMap[activeEntity.data.id];
      return updated ? { type: 'profile' as const, data: updated } : activeEntity;
    }
    const updatedCircle = computedCircles.find((c) => c.id === activeEntity.data.id);
    return updatedCircle ? { type: 'circle' as const, data: updatedCircle } : activeEntity;
  }, [activeEntity, profileMap, computedCircles]);

  const profilesRef = useRef<Profile[]>([]);
  const computedCirclesRef = useRef<ComputedCircle[]>([]);
  const mapModeRef = useRef<'network' | 'circles'>('network');

  useEffect(() => {
    profilesRef.current = activeProfiles;
  }, [activeProfiles]);

  useEffect(() => {
    computedCirclesRef.current = computedCircles;
  }, [computedCircles]);

  useEffect(() => {
    mapModeRef.current = mapMode;
  }, [mapMode]);

  async function loadMapData(targetUserId?: string) {
    const uid = targetUserId || currentUser?.id;
    if (!uid) return;

    try {
      const [
        dataProfiles,
        dataCircles,
        dataConnections,
        dataMembers,
        dataInvites,
        dataJoinReqs,
        dataSuggestions,
      ] = await Promise.all([
        fetchVisibleProfiles(-5000, 5000, -5000, 5000),
        fetchCircles(),
        fetchConnections().catch(() => []),
        fetchCircleMembers().catch(() => []),
        fetchCircleInvites(uid).catch(() => []),
        fetchCircleJoinRequests().catch(() => []),
        fetchPendingSuggestions(uid).catch(() => []),
      ]);

      setProfiles(dataProfiles);
      setCircles(dataCircles);
      setConnections(dataConnections);
      setCircleMembers(dataMembers);
      setCircleInvites(dataInvites);
      setJoinRequests(dataJoinReqs);
      setSuggestions(dataSuggestions);

      const updatedMe = dataProfiles.find((p: Profile) => p.id === uid);
      if (updatedMe) setCurrentUser(updatedMe);
    } catch (err) {
      console.error('Error loading map data:', err);
    }
  }

  useEffect(() => {
    if (!currentUser?.id) return;

    async function initMap() {
      await recalculateNodePositions().catch(console.error);
      await loadMapData(currentUser?.id);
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
        if (payload.new.member_ids?.includes(currentUser.id)) {
          setSuggestions((prev) => [...prev, payload.new]);
        }
      }
    });

    const circleSub = subscribeToCircles(async () => {
      await loadMapData(currentUser.id);
    });

    return () => {
      posSub.unsubscribe();
      sugSub.unsubscribe();
      circleSub.unsubscribe();
    };
  }, [currentUser?.id]);

  if (!currentUser) {
    return <AuthScreen onAuthenticated={(user) => setCurrentUser(user)} />;
  }

  const handleSaveProfile = async (updates: {
    username: string;
    bio: string;
    status_text: string;
    avatar_color: string;
    avatar_url?: string;
    is_online: boolean;
    is_anonymous: boolean;
  }) => {
    setProfiles((prev) =>
      prev.map((p) => (p.id === currentUser.id ? { ...p, ...updates } : p))
    );
    setCurrentUser((prev) => (prev ? { ...prev, ...updates } : prev));
    await updateUserProfile(currentUser.id, updates);
  };

  const snapCameraToNode = (nodeX: number, nodeY: number) => {
    const currentScale = scale.value;
    const targetTx = sub(width / 2, mul(nodeX, currentScale));
    const targetTy = sub(height / 2, mul(nodeY, currentScale));

    translateX.value = withSpring(targetTx, { damping: 18, stiffness: 180 });
    translateY.value = withSpring(targetTy, { damping: 18, stiffness: 180 });
    savedX.value = targetTx;
    savedY.value = targetTy;
    isSnapped.value = true;
  };

  const clearSelection = () => {
    isSnapped.value = false;
    setActiveEntity(null);
  };

  // Crosshair Lock-On: snaps onto the center of any node under the center dot
  const checkCrosshairLock = (tx: number, ty: number, sc: number) => {
    const worldX = sub(width / 2, tx) / sc;
    const worldY = sub(height / 2, ty) / sc;

    for (const p of profilesRef.current) {
      const dx = sub(worldX, p.x);
      const dy = sub(worldY, p.y);
      if (Math.sqrt(mul(dx, dx) + mul(dy, dy)) <= 28) {
        snapCameraToNode(p.x, p.y);
        setActiveEntity({ type: 'profile', data: p });
        return;
      }
    }

    if (mapModeRef.current === 'circles') {
      const lockedCircle = findTappedCircle(
        worldX,
        worldY,
        computedCirclesRef.current
      );
      if (lockedCircle) {
        isSnapped.value = false;
        setActiveEntity({ type: 'circle', data: lockedCircle });
        return;
      }
    }
  };

  const handleCanvasTap = (screenX: number, screenY: number) => {
    const currentScale = scale.value;
    const currentTx = translateX.value;
    const currentTy = translateY.value;

    const worldX = sub(screenX, currentTx) / currentScale;
    const worldY = sub(screenY, currentTy) / currentScale;

    for (const profile of profilesRef.current) {
      const hitRadius = 28;
      const dx = sub(worldX, profile.x);
      const dy = sub(worldY, profile.y);
      if (Math.sqrt(mul(dx, dx) + mul(dy, dy)) <= hitRadius) {
        snapCameraToNode(profile.x, profile.y);
        setActiveEntity({ type: 'profile', data: profile });
        return;
      }
    }

    if (mapModeRef.current === 'circles') {
      const tappedCircle = findTappedCircle(
        worldX,
        worldY,
        computedCirclesRef.current
      );
      if (tappedCircle) {
        isSnapped.value = false;
        setActiveEntity({ type: 'circle', data: tappedCircle });
        return;
      }
    }

    clearSelection();
  };

  const panGesture = Gesture.Pan()
    .onStart(() => {
      'worklet';
      // Immediately lower any open floating panel when moving the camera freely
      if (!isSnapped.value) {
        runOnJS(setActiveEntity)(null);
      }
    })
    .onUpdate((e) => {
      'worklet';
      const maxPanX = WORLD_BOUND / (1 / scale.value);
      const maxPanY = WORLD_BOUND / (1 / scale.value);

      if (isSnapped.value) {
        const dragDist = Math.sqrt(
          mul(e.translationX, e.translationX) + mul(e.translationY, e.translationY)
        );
        if (dragDist < SNAP_UNLOCK_THRESHOLD) {
          // Magnetic resistance while pulling against a snapped node
          translateX.value = savedX.value + mul(e.translationX, 0.18);
          translateY.value = savedY.value + mul(e.translationY, 0.18);
          return;
        }
        // Threshold crossed: break the snap and immediately lower the floating panel
        isSnapped.value = false;
        runOnJS(setActiveEntity)(null);
      }

      const nextX = savedX.value + e.translationX;
      const nextY = savedY.value + e.translationY;

      translateX.value = Math.max(width / 2 + -maxPanX, Math.min(width / 2 + maxPanX, nextX));
      translateY.value = Math.max(height / 2 + -maxPanY, Math.min(height / 2 + maxPanY, nextY));
    })
    .onEnd(() => {
      'worklet';
      if (isSnapped.value) {
        // Released before breaking resistance -> spring cleanly back onto the node center
        translateX.value = withSpring(savedX.value, { damping: 18, stiffness: 180 });
        translateY.value = withSpring(savedY.value, { damping: 18, stiffness: 180 });
        return;
      }
      savedX.value = translateX.value;
      savedY.value = translateY.value;
      runOnJS(checkCrosshairLock)(translateX.value, translateY.value, scale.value);
    });

  const pinchGesture = Gesture.Pinch()
    .onUpdate((e) => {
      'worklet';
      const nextScale = savedScale.value / (1 / e.scale);
      scale.value = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextScale));
    })
    .onEnd(() => {
      'worklet';
      savedScale.value = scale.value;
      runOnJS(checkCrosshairLock)(translateX.value, translateY.value, scale.value);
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

  const handleRecenter = () => {
    scale.value = withSpring(1);
    savedScale.value = 1;
    translateX.value = withSpring(width / 2);
    translateY.value = withSpring(height / 2);
    savedX.value = width / 2;
    savedY.value = height / 2;
    clearSelection();
  };

  const handleCreateSuggestedCircle = async (suggestion: CircleSuggestion) => {
    setIsCreatingCircle(true);
    try {
      await acceptCircleSuggestion(suggestion, currentUser.id);
      setSuggestions((prev) => prev.filter((s) => s.id !== suggestion.id));
      await loadMapData();
    } catch (err: any) {
      console.error('Suggestion error:', err.message);
    } finally {
      setIsCreatingCircle(false);
    }
  };

  const activeSuggestion = suggestions[0];
  const myProfile = profileMap[currentUser.id] || currentUser;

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
              {connections.map((conn, idx) => {
                const isPending = conn.status === 'pending';
                const involvesMe =
                  conn.user_id_1 === currentUser.id || conn.user_id_2 === currentUser.id;

                // Never render pending connection requests belonging to other users
                if (isPending && !involvesMe) return null;

                const p1 = profileMap[conn.user_id_1];
                const p2 = profileMap[conn.user_id_2];
                if (!p1 || !p2) return null;

                const isEdgeHighlighted =
                  !hasSpotlight ||
                  (highlightedUserIds.has(conn.user_id_1) &&
                    highlightedUserIds.has(conn.user_id_2));

                const isDisconnectedEdge =
                  !isPending &&
                  !reachableUserIds.has(conn.user_id_1) &&
                  !reachableUserIds.has(conn.user_id_2);

                const edgeColor = isPending
                  ? 'rgba(251, 191, 36, 0.55)'
                  : hasSpotlight && isEdgeHighlighted
                  ? 'rgba(56, 189, 248, 0.9)'
                  : involvesMe
                  ? 'rgba(56, 189, 248, 0.68)'
                  : isDisconnectedEdge
                  ? 'rgba(71, 85, 105, 0.2)'
                  : mapMode === 'network'
                  ? 'rgba(148, 163, 184, 0.28)'
                  : 'rgba(148, 163, 184, 0.16)';

                const strokeW =
                  hasSpotlight && isEdgeHighlighted
                    ? 2.4
                    : involvesMe
                    ? 2.2
                    : isDisconnectedEdge
                    ? 1
                    : 1.3;

                return (
                  <Line
                    key={`conn_${idx}`}
                    p1={vec(p1.x, p1.y)}
                    p2={vec(p2.x, p2.y)}
                    color={edgeColor}
                    strokeWidth={strokeW}
                    opacity={hasSpotlight && !isEdgeHighlighted ? 0.08 : 1.0}
                  >
                    {isPending && <DashPathEffect intervals={[5, 5]} phase={spinPhase} />}
                  </Line>
                );
              })}

              {/* 2. Social Circle Mode Layers */}
              {mapMode === 'circles' && (
                <SkiaSocialCircles
                  computedCircles={computedCircles}
                  laserTethers={laserTethers}
                  currentUserId={currentUser.id}
                  spinPhase={spinPhase}
                  hasSpotlight={hasSpotlight}
                  highlightedCircleIds={highlightedCircleIds}
                  highlightedUserIds={highlightedUserIds}
                />
              )}

              {/* 3. Modular Skia User Nodes */}
              {activeProfiles.map((profile) => {
                const isDimmed = hasSpotlight && !highlightedUserIds.has(profile.id);
                const isDirectConnection = directConnectionIds.has(profile.id);
                const isFarDisconnected =
                  profile.id !== currentUser.id &&
                  !reachableUserIds.has(profile.id) &&
                  !incomingPendingSenderIds.has(profile.id);

                return (
                  <SkiaUserNode
                    key={profile.id}
                    profile={profile}
                    currentUserId={currentUser.id}
                    isDimmed={isDimmed}
                    isFarDisconnected={isFarDisconnected}
                    isDirectConnection={isDirectConnection}
                    pulseValue={pulseValue}
                  />
                );
              })}
            </Group>
          </Canvas>
        </View>
      </GestureDetector>

      {/* Center Minimal Dot Crosshair */}
      <CameraCrosshair isLocked={Boolean(liveActiveEntity)} />

      {/* Top HUD with Map Mode Switcher */}
      <TopHud
        nodeCount={activeProfiles.length}
        circleCount={computedCircles.length}
        mapMode={mapMode}
        myProfile={myProfile}
        onToggleMapMode={(mode) => {
          clearSelection();
          setMapMode(mode);
        }}
        onOpenMyProfile={() => setIsProfilePageOpen(true)}
        onOpenCirclesOverview={() => {
          setSelectedOverviewCircle(null);
          setIsCirclesOverviewOpen(true);
        }}
        onOpenConnections={() => {
          setSelectedDmPartner(null);
          setIsConnectionsOpen(true);
        }}
        onRecenter={handleRecenter}
      />

      {/* Smart Clique Suggestion Banner */}
      <SuggestionBanner
        suggestion={activeSuggestion}
        isCreating={isCreatingCircle}
        onCreate={handleCreateSuggestedCircle}
        onDismiss={(id) => setSuggestions((prev) => prev.filter((s) => s.id !== id))}
      />

      {/* Floating Inspector Panel */}
      <FloatingEntityCard
        entity={liveActiveEntity}
        currentUserId={currentUser.id}
        circles={computedCircles}
        circleMembers={circleMembers}
        connections={connections}
        joinRequests={joinRequests}
        onClose={clearSelection}
        onOpenFullProfile={() => {
          clearSelection();
          setIsProfilePageOpen(true);
        }}
        onOpenCircleDetail={(circle) => {
          clearSelection();
          setSelectedOverviewCircle(circle);
          setIsCirclesOverviewOpen(true);
        }}
        onOpenDirectMessage={(partner) => {
          clearSelection();
          setSelectedDmPartner(partner);
          setIsConnectionsOpen(true);
        }}
        onSendConnectionInvite={async (targetId) => {
          await sendConnectionInvite(currentUser.id, targetId);
          await loadMapData();
        }}
        onAcceptConnectionInvite={async (targetId) => {
          await acceptConnectionInvite(currentUser.id, targetId);
          await recalculateNodePositions();
          await loadMapData();
        }}
        onRemoveConnection={async (targetId) => {
          await removeOrDeclineConnection(currentUser.id, targetId);
          await recalculateNodePositions();
          await loadMapData();
        }}
        onRequestToJoinCircle={async (circleId) => {
          await requestToJoinCircle(circleId, currentUser.id);
          await loadMapData();
        }}
        onUpdateCircle={async (circleId, updates) => {
          await updateCircleDetails(circleId, updates);
          await loadMapData();
        }}
      />

      {/* Social Circles Overview & Live Group Chat Screen */}
      <CirclesOverviewScreen
        visible={isCirclesOverviewOpen}
        currentUser={myProfile}
        allProfiles={profiles}
        circles={computedCircles}
        circleMembers={circleMembers}
        pendingCircleInvites={circleInvites}
        initialSelectedCircle={selectedOverviewCircle}
        onRespondCircleInvite={async (invite, accept) => {
          await respondToCircleInvite(invite, accept);
          await loadMapData();
        }}
        onLeaveCircle={async (circle) => {
          setCircleMembers((prev) =>
            prev.filter((cm) => !(cm.circle_id === circle.id && cm.user_id === currentUser.id))
          );
          await leaveSocialCircle(circle.id, currentUser.id);
          await loadMapData();
        }}
        onClose={() => setIsCirclesOverviewOpen(false)}
      />

      {/* Connections Directory & Live DM Screen */}
      <ConnectionsScreen
        visible={isConnectionsOpen}
        currentUser={myProfile}
        allProfiles={profiles}
        connections={connections}
        circles={computedCircles}
        circleMembers={circleMembers}
        initialDmPartner={selectedDmPartner}
        onAcceptConnection={async (requesterId) => {
          await acceptConnectionInvite(currentUser.id, requesterId);
          await recalculateNodePositions();
          await loadMapData();
        }}
        onDeclineConnection={async (requesterId) => {
          await removeOrDeclineConnection(currentUser.id, requesterId);
          await recalculateNodePositions();
          await loadMapData();
        }}
        onClose={() => setIsConnectionsOpen(false)}
      />

      {/* Account & Profile Settings Screen */}
      <ProfileScreen
        visible={isProfilePageOpen}
        currentUser={myProfile}
        allProfiles={profiles}
        circles={computedCircles}
        circleMembers={circleMembers}
        connections={connections}
        pendingCircleInvites={circleInvites}
        onSaveProfile={handleSaveProfile}
        onAcceptConnection={async (requesterId) => {
          await acceptConnectionInvite(currentUser.id, requesterId);
          await recalculateNodePositions();
          await loadMapData();
        }}
        onDeclineConnection={async (requesterId) => {
          await removeOrDeclineConnection(currentUser.id, requesterId);
          await recalculateNodePositions();
          await loadMapData();
        }}
        onRespondCircleInvite={async (invite, accept) => {
          await respondToCircleInvite(invite, accept);
          await loadMapData();
        }}
        onCreateCircle={async (circleName, invitedIds) => {
          await createSocialCircleWithInvites(myProfile, circleName, invitedIds);
          await loadMapData();
          Alert.alert('Social Circle Created', `Created "${circleName}"!`);
        }}
        onClose={() => setIsProfilePageOpen(false)}
        onSignOut={() => {
          setIsProfilePageOpen(false);
          clearSelection();
          setCurrentUser(null);
        }}
      />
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
});