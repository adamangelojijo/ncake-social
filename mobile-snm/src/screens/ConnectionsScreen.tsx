import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
} from 'react-native';
import { Profile, Connection, CircleMember } from '../types/map';
import { ComputedCircle } from '../services/circleEngine';
import ChatThread, { ChatMessage } from '../components/ChatThread';
import {
  fetchDirectMessages,
  sendDirectMessage,
  subscribeToDirectMessages,
} from '../../api';

interface ConnectionsScreenProps {
  visible: boolean;
  currentUser: Profile;
  allProfiles: Profile[];
  connections: Connection[];
  circles: ComputedCircle[];
  circleMembers: CircleMember[];
  initialDmPartner?: Profile | null;
  onAcceptConnection: (requesterId: string) => Promise<void>;
  onDeclineConnection: (requesterId: string) => Promise<void>;
  onClose: () => void;
}

export default function ConnectionsScreen({
  visible,
  currentUser,
  allProfiles,
  connections,
  circles,
  circleMembers,
  initialDmPartner,
  onAcceptConnection,
  onDeclineConnection,
  onClose,
}: ConnectionsScreenProps) {
  const [dmPartner, setDmPartner] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoadingDm, setIsLoadingDm] = useState(false);

  useEffect(() => {
    if (initialDmPartner) {
      setDmPartner(initialDmPartner);
    } else {
      setDmPartner(null);
    }
  }, [initialDmPartner, visible]);

  // Fetch DM history & subscribe to Realtime when a partner is selected
  useEffect(() => {
    if (!visible || !dmPartner?.id) {
      setMessages([]);
      return;
    }

    let isMounted = true;
    setIsLoadingDm(true);

    fetchDirectMessages(currentUser.id, dmPartner.id)
      .then((data) => {
        if (isMounted) setMessages(data);
      })
      .catch((err) => console.error('DM load error:', err))
      .finally(() => {
        if (isMounted) setIsLoadingDm(false);
      });

    const sub = subscribeToDirectMessages(
      currentUser.id,
      dmPartner.id,
      (newMsg: ChatMessage) => {
        if (!isMounted) return;
        setMessages((prev) =>
          prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]
        );
      }
    );

    return () => {
      isMounted = false;
      sub.unsubscribe();
    };
  }, [visible, dmPartner?.id, currentUser.id]);

  const profileMap: Record<string, Profile> = {};
  allProfiles.forEach((p) => {
    profileMap[p.id] = p;
  });

  const acceptedConns = connections.filter(
    (c) =>
      c.status !== 'pending' &&
      (c.user_id_1 === currentUser.id || c.user_id_2 === currentUser.id)
  );

  const connectedProfiles = acceptedConns
    .map((c) => {
      const otherId = c.user_id_1 === currentUser.id ? c.user_id_2 : c.user_id_1;
      return profileMap[otherId];
    })
    .filter(Boolean);

  const incomingRequests = connections.filter(
    (c) =>
      c.status === 'pending' &&
      (c.user_id_1 === currentUser.id || c.user_id_2 === currentUser.id) &&
      c.requester_id !== currentUser.id
  );

  if (dmPartner) {
    return (
      <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
        <View style={styles.container}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => setDmPartner(null)} style={styles.backBtn}>
              <Text style={styles.backBtnText}>← Connections</Text>
            </TouchableOpacity>
            <View style={styles.headerCenter}>
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor:
                      dmPartner.is_online !== false ? '#22c55e' : '#64748b',
                  },
                ]}
              />
              <Text style={styles.headerTitle}>@{dmPartner.username}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>Map</Text>
            </TouchableOpacity>
          </View>

          <ChatThread
            messages={messages}
            currentUserId={currentUser.id}
            profileMap={profileMap}
            accentColor="#38bdf8"
            placeholder={`Message @${dmPartner.username}...`}
            emptyTitle={`Direct Chat with @${dmPartner.username}`}
            emptySubtitle="Say hello to start your conversation."
            isLoading={isLoadingDm}
            onSend={async (text) => {
              const sent = await sendDirectMessage(currentUser.id, dmPartner.id, text);
              setMessages((prev) =>
                prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]
              );
            }}
          />
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.backBtn}>
            <Text style={styles.backBtnText}>← Back to Map</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            My Connections ({connectedProfiles.length})
          </Text>
          <View style={{ width: 60 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          {incomingRequests.length > 0 && (
            <View style={styles.sectionBox}>
              <Text style={styles.sectionLabel}>INCOMING CONNECTION REQUESTS</Text>
              {incomingRequests.map((req, idx) => {
                const otherId =
                  req.user_id_1 === currentUser.id ? req.user_id_2 : req.user_id_1;
                const requester = profileMap[otherId];
                return (
                  <View key={`req_${idx}`} style={styles.requestCard}>
                    <Text style={styles.requestName}>
                      @{requester?.username || 'User'} wants to connect
                    </Text>
                    <View style={styles.requestActions}>
                      <TouchableOpacity
                        style={styles.acceptBtn}
                        onPress={() => onAcceptConnection(otherId)}
                      >
                        <Text style={styles.acceptText}>Accept</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.declineBtn}
                        onPress={() => onDeclineConnection(otherId)}
                      >
                        <Text style={styles.declineText}>Decline</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {connectedProfiles.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No Mutual Connections Yet</Text>
              <Text style={styles.emptySub}>
                Tap any node on the map to send a connection invite.
              </Text>
            </View>
          ) : (
            connectedProfiles.map((friend) => {
              const friendCircleIds = circleMembers
                .filter((cm) => cm.user_id === friend.id)
                .map((cm) => cm.circle_id);
              const friendCircles = circles.filter((c) => friendCircleIds.includes(c.id));

              return (
                <View key={friend.id} style={styles.connectionCard}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.friendNameRow}>
                      <View
                        style={[
                          styles.statusDot,
                          {
                            backgroundColor:
                              friend.is_online !== false ? '#22c55e' : '#64748b',
                          },
                        ]}
                      />
                      <Text style={styles.friendName}>@{friend.username}</Text>
                    </View>
                    <Text style={styles.friendBio}>
                      {friend.bio || 'Exploring the spatial network.'}
                    </Text>

                    {friendCircles.length > 0 && (
                      <View style={styles.miniTagRow}>
                        {friendCircles.map((c) => (
                          <View
                            key={c.id}
                            style={[styles.miniCircleTag, { borderColor: c.color }]}
                          >
                            <View
                              style={[styles.miniColorDot, { backgroundColor: c.color }]}
                            />
                            <Text style={[styles.miniCircleText, { color: c.color }]}>
                              {c.name}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>

                  <TouchableOpacity
                    style={styles.dmBtn}
                    onPress={() => setDmPartner(friend)}
                  >
                    <Text style={styles.dmBtnText}>DM →</Text>
                  </TouchableOpacity>
                </View>
              );
            })
          )}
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
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  backBtnText: {
    color: '#38bdf8',
    fontSize: 13,
    fontWeight: '700',
  },
  closeBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#1e293b',
    borderRadius: 6,
  },
  closeBtnText: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
  },
  headerTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '800',
  },
  scrollContent: {
    padding: 16,
    gap: 12,
  },
  sectionBox: {
    marginBottom: 8,
    gap: 8,
  },
  sectionLabel: {
    color: '#fbbf24',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  requestCard: {
    backgroundColor: '#0f172a',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fbbf24',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  requestName: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '700',
  },
  requestActions: {
    flexDirection: 'row',
    gap: 8,
  },
  acceptBtn: {
    backgroundColor: '#34d399',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  acceptText: {
    color: '#090d16',
    fontWeight: '800',
    fontSize: 12,
  },
  declineBtn: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  declineText: {
    color: '#94a3b8',
    fontWeight: '600',
    fontSize: 12,
  },
  connectionCard: {
    backgroundColor: '#0f172a',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  friendNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  friendName: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '700',
  },
  friendBio: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 4,
  },
  miniTagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  miniCircleTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  miniColorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  miniCircleText: {
    fontSize: 10,
    fontWeight: '700',
  },
  dmBtn: {
    backgroundColor: '#38bdf8',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
    marginLeft: 12,
  },
  dmBtnText: {
    color: '#090d16',
    fontWeight: '800',
    fontSize: 12,
  },
  emptyCard: {
    backgroundColor: '#0f172a',
    padding: 24,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  emptyTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '700',
  },
  emptySub: {
    color: '#64748b',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
  },
});