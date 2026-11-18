import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  StyleSheet,
  Dimensions,
  View,
  Modal,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import {
  Canvas,
  Circle,
  Group,
  Line,
  BlurMask,
  DashPathEffect,
  vec,
} from '@shopify/react-native-skia';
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
import SkiaSocialCircles from './src/components/SkiaSocialCircles';
import TopHud from './src/components/TopHud';
import SuggestionBanner from './src/components/SuggestionBanner';
import AuthScreen from './src/screens/AuthScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import CirclesOverviewScreen from './src/screens/CirclesOverviewScreen';
import ConnectionsScreen from './src/screens/ConnectionsScreen';
import {
  computeGraphLayout,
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
  sendConnectionInvite,
  acceptConnectionInvite,
  removeOrDeclineConnection,
  createSocialCircleWithInvites,
  inviteConnectionToCircle,
  respondToCircleInvite,
  requestToJoinCircle,
  castJoinRequestVote,
  leaveSocialCircle,
  subscribeToPositionUpdates,
  subscribeToSuggestions,
  subscribeToCircles,
} from './api';

const { width, height } = Dimensions.get('window');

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
  const [isMacroView, setIsMacroView] = useState(false);

  const [activeEntity, setActiveEntity] = useState<{ type: 'profile' | 'circle'; data: any } | null>(null);
  const [isModalVisible, setIsModalVisible] = useState(false);

  const scale = useSharedValue(1);
  const translateX = useSharedValue(width / 2);
  const translateY = useSharedValue(height / 2);

  const savedScale = useSharedValue(1);
  const savedX = useSharedValue(width / 2);
  const savedY = useSharedValue(height / 2);

  const cameraTransform = useDerivedValue(() => [
    { translateX: translateX.value },
    { translateY: translateY.value },
    { scale: scale.value },
  ]);

  const { computedProfiles, computedCircles, userCircleColors } = useMemo(
    () => computeGraphLayout(circles, circleMembers, profiles, connections),
    [circles, circleMembers, profiles, connections]
  );

  const profileMap = useMemo(() => {
    const map: Record<string, Profile> = {};
    computedProfiles.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [computedProfiles]);

  const profilesRef = useRef<Profile[]>([]);
  const computedCirclesRef = useRef<ComputedCircle[]>([]);

  useEffect(() => {
    profilesRef.current = computedProfiles;
  }, [computedProfiles]);

  useEffect(() => {
    computedCirclesRef.current = computedCircles;
  }, [computedCircles]);

  useAnimatedReaction(
    () => scale.value < 0.65,
    (macro, prevMacro) => {
      if (macro !== prevMacro) {
        runOnJS(setIsMacroView)(macro);
      }
    }
  );

  async function loadMapData(activeUserId?: string) {
    const uid = activeUserId || currentUser?.id;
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
        fetchVisibleProfiles(-2000, 2000, -2000, 2000),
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

  const openSheet = (entity: { type: 'profile' | 'circle'; data: any }) => {
    setActiveEntity(entity);
    setIsModalVisible(true);
  };

  const handleSaveProfile = async (updates: {
    username: string;
    bio: string;
    avatar_color: string;
    avatar_url?: string;
    is_online: boolean;
  }) => {
    setProfiles((prev) =>
      prev.map((p) => (p.id === currentUser.id ? { ...p, ...updates } : p))
    );
    setCurrentUser((prev) => (prev ? { ...prev, ...updates } : prev));
    await updateUserProfile(currentUser.id, updates);
  };

  const handleCanvasTap = (screenX: number, screenY: number) => {
    const currentScale = scale.value;
    const currentTx = translateX.value;
    const currentTy = translateY.value;

    const worldX = sub(screenX, currentTx) / currentScale;
    const worldY = sub(screenY, currentTy) / currentScale;

    if (currentScale >= 0.65) {
      for (const profile of profilesRef.current) {
        const hitRadius = 28;
        const dx = sub(worldX, profile.x);
        const dy = sub(worldY, profile.y);
        if (Math.sqrt(mul(dx, dx) + mul(dy, dy)) <= hitRadius) {
          openSheet({ type: 'profile', data: profile });
          return;
        }
      }
    }

    const tappedCircle = findTappedCircle(
      worldX,
      worldY,
      computedCirclesRef.current,
      currentScale < 0.65
    );
    if (tappedCircle) {
      openSheet({ type: 'circle', data: tappedCircle });
    }
  };

  const panGesture = Gesture.Pan()
    .onUpdate((e) => {
      'worklet';
      const maxPanX = WORLD_BOUND / (1 / scale.value);
      const maxPanY = WORLD_BOUND / (1 / scale.value);
      const nextX = savedX.value + e.translationX;
      const nextY = savedY.value + e.translationY;

      translateX.value = Math.max(width / 2 + -maxPanX, Math.min(width / 2 + maxPanX, nextX));
      translateY.value = Math.max(height / 2 + -maxPanY, Math.min(height / 2 + maxPanY, nextY));
    })
    .onEnd(() => {
      'worklet';
      savedX.value = translateX.value;
      savedY.value = translateY.value;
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
              {!isMacroView &&
                connections.map((conn, idx) => {
                  const p1 = profileMap[conn.user_id_1];
                  const p2 = profileMap[conn.user_id_2];
                  if (!p1 || !p2) return null;
                  const isPending = conn.status === 'pending';
                  return (
                    <Line
                      key={`conn_${idx}`}
                      p1={vec(p1.x, p1.y)}
                      p2={vec(p2.x, p2.y)}
                      color={
                        isPending
                          ? 'rgba(251, 191, 36, 0.35)'
                          : 'rgba(148, 163, 184, 0.24)'
                      }
                      strokeWidth={isPending ? 1 : 1.5}
                    >
                      {isPending && <DashPathEffect intervals={[4, 4]} />}
                    </Line>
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
                  >
                    <DashPathEffect intervals={[8, 6]} />
                  </Circle>
                </Group>
              )}

              {/* 3. Modular Social Circles Layer */}
              <SkiaSocialCircles
                computedCircles={computedCircles}
                profileMap={profileMap}
                userCircleColors={userCircleColors}
                isMacroView={isMacroView}
              />

              {/* 4. Modular Skia User Nodes (Clean Nodes without Concentric Halos) */}
              {!isMacroView &&
                computedProfiles.map((profile) => (
                  <SkiaUserNode
                    key={profile.id}
                    profile={profile}
                    currentUserId={currentUser.id}
                  />
                ))}
            </Group>
          </Canvas>
        </View>
      </GestureDetector>

      {/* Top Bar HUD with Dedicated Circles & Connections Navigation */}
      <TopHud
        nodeCount={computedProfiles.length}
        circleCount={computedCircles.length}
        isMacroView={isMacroView}
        myProfile={myProfile}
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

      {/* Social Circles Overview & Placeholder Group Chat Screen */}
      <CirclesOverviewScreen
        visible={isCirclesOverviewOpen}
        currentUser={myProfile}
        allProfiles={computedProfiles}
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

      {/* Connections Directory & Placeholder DM Screen */}
      <ConnectionsScreen
        visible={isConnectionsOpen}
        currentUser={myProfile}
        allProfiles={computedProfiles}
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
        allProfiles={computedProfiles}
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
          setCurrentUser(null);
        }}
      />

      {/* Slide-up Inspector Modal for Tapped Nodes & Circles */}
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
              currentUserId={currentUser.id}
              allProfiles={computedProfiles}
              circles={computedCircles}
              circleMembers={circleMembers}
              connections={connections}
              joinRequests={joinRequests}
              onOpenFullProfile={() => {
                setIsModalVisible(false);
                setIsProfilePageOpen(true);
              }}
              onOpenCircleDetail={(circle) => {
                setIsModalVisible(false);
                setSelectedOverviewCircle(circle);
                setIsCirclesOverviewOpen(true);
              }}
              onOpenDirectMessage={(partner) => {
                setIsModalVisible(false);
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
              onVoteJoinRequest={async (req, voteYes, memberCount) => {
                await castJoinRequestVote(req, currentUser.id, voteYes, memberCount);
                await loadMapData();
              }}
              onInviteConnectionToCircle={async (circleId, inviteeId) => {
                await inviteConnectionToCircle(circleId, currentUser.id, inviteeId);
                Alert.alert('Invite Sent', 'Sent circle invitation to your connection.');
                await loadMapData();
              }}
              onLeaveCircle={async (circle) => {
                setIsModalVisible(false);
                setCircleMembers((prev) =>
                  prev.filter(
                    (cm) => !(cm.circle_id === circle.id && cm.user_id === currentUser.id)
                  )
                );
                await leaveSocialCircle(circle.id, currentUser.id);
                await loadMapData();
              }}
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