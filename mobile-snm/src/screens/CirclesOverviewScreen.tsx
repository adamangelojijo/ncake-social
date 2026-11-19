import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
} from 'react-native';
import { Profile, CircleMember, CircleInvite } from '../types/map';
import { ComputedCircle } from '../services/circleEngine';
import ChatThread, { ChatMessage } from '../components/ChatThread';
import {
  fetchCircleMessages,
  sendCircleMessage,
  subscribeToCircleMessages,
} from '../../api';

interface CirclesOverviewScreenProps {
  visible: boolean;
  currentUser: Profile;
  allProfiles: Profile[];
  circles: ComputedCircle[];
  circleMembers: CircleMember[];
  pendingCircleInvites: CircleInvite[];
  initialSelectedCircle?: ComputedCircle | null;
  onRespondCircleInvite: (invite: CircleInvite, accept: boolean) => Promise<void>;
  onLeaveCircle: (circle: ComputedCircle) => Promise<void>;
  onClose: () => void;
}

export default function CirclesOverviewScreen({
  visible,
  currentUser,
  allProfiles,
  circles,
  circleMembers,
  pendingCircleInvites,
  initialSelectedCircle,
  onRespondCircleInvite,
  onLeaveCircle,
  onClose,
}: CirclesOverviewScreenProps) {
  const [selectedCircleId, setSelectedCircleId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'chat' | 'members'>('chat');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoadingChat, setIsLoadingChat] = useState(false);

  useEffect(() => {
    if (initialSelectedCircle) {
      setSelectedCircleId(initialSelectedCircle.id);
      setActiveTab('chat');
    } else {
      setSelectedCircleId(null);
    }
  }, [initialSelectedCircle, visible]);

  // Fetch history & subscribe to Realtime when a circle is opened
  useEffect(() => {
    if (!visible || !selectedCircleId) {
      setMessages([]);
      return;
    }

    let isMounted = true;
    setIsLoadingChat(true);

    fetchCircleMessages(selectedCircleId)
      .then((data) => {
        if (isMounted) setMessages(data);
      })
      .catch((err) => console.error('Circle chat load error:', err))
      .finally(() => {
        if (isMounted) setIsLoadingChat(false);
      });

    const sub = subscribeToCircleMessages(selectedCircleId, (newMsg: ChatMessage) => {
      if (!isMounted) return;
      setMessages((prev) =>
        prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]
      );
    });

    return () => {
      isMounted = false;
      sub.unsubscribe();
    };
  }, [visible, selectedCircleId]);

  const profileMap: Record<string, Profile> = {};
  allProfiles.forEach((p) => {
    profileMap[p.id] = p;
  });

  const myCircleIds = circleMembers
    .filter((cm) => cm.user_id === currentUser.id)
    .map((cm) => cm.circle_id);
  const myCircles = circles.filter((c) => myCircleIds.includes(c.id));

  const activeCircle = circles.find((c) => c.id === selectedCircleId) || null;

  if (activeCircle) {
    const members = circleMembers
      .filter((cm) => cm.circle_id === activeCircle.id)
      .map((cm) => profileMap[cm.user_id])
      .filter(Boolean);

    return (
      <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
        <View style={styles.container}>
          <View style={styles.header}>
            <TouchableOpacity
              onPress={() => setSelectedCircleId(null)}
              style={styles.backBtn}
            >
              <Text style={styles.backBtnText}>← All Circles</Text>
            </TouchableOpacity>
            <View style={styles.headerCenter}>
              <View style={[styles.colorDot, { backgroundColor: activeCircle.color }]} />
              <Text style={[styles.headerTitle, { color: activeCircle.color }]}>
                {activeCircle.name}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>Map</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[
                styles.tabBtn,
                activeTab === 'chat' && {
                  borderBottomColor: activeCircle.color,
                  borderBottomWidth: 2.5,
                },
              ]}
              onPress={() => setActiveTab('chat')}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === 'chat' && { color: activeCircle.color, fontWeight: '800' },
                ]}
              >
                Circle Chat
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.tabBtn,
                activeTab === 'members' && {
                  borderBottomColor: activeCircle.color,
                  borderBottomWidth: 2.5,
                },
              ]}
              onPress={() => setActiveTab('members')}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === 'members' && { color: activeCircle.color, fontWeight: '800' },
                ]}
              >
                Members ({members.length})
              </Text>
            </TouchableOpacity>
          </View>

          {activeTab === 'chat' ? (
            <ChatThread
              messages={messages}
              currentUserId={currentUser.id}
              profileMap={profileMap}
              accentColor={activeCircle.color}
              placeholder={`Message ${activeCircle.name}...`}
              emptyTitle={`Welcome to ${activeCircle.name}`}
              emptySubtitle={`Send the first message to all ${members.length} members.`}
              isLoading={isLoadingChat}
              onSend={async (text) => {
                const sent = await sendCircleMessage(activeCircle.id, currentUser.id, text);
                setMessages((prev) =>
                  prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]
                );
              }}
            />
          ) : (
            <ScrollView contentContainerStyle={styles.scrollContent}>
              {members.map((member) => {
                const isAdmin = member.id === activeCircle.admin_id;
                return (
                  <View key={member.id} style={styles.memberCard}>
                    <View
                      style={[
                        styles.memberStatusDot,
                        {
                          backgroundColor:
                            member.is_online !== false ? '#22c55e' : '#64748b',
                        },
                      ]}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.memberName}>
                        @{member.username} {member.id === currentUser.id ? '(You)' : ''}
                      </Text>
                      <Text style={styles.memberBio}>
                        {member.bio || 'Exploring the spatial network.'}
                      </Text>
                    </View>
                    {isAdmin && (
                      <View style={styles.adminBadge}>
                        <Text style={styles.adminBadgeText}>ADMIN</Text>
                      </View>
                    )}
                  </View>
                );
              })}

              <TouchableOpacity
                style={styles.leaveBtn}
                onPress={async () => {
                  await onLeaveCircle(activeCircle);
                  setSelectedCircleId(null);
                }}
              >
                <Text style={styles.leaveBtnText}>Leave Social Circle</Text>
              </TouchableOpacity>
            </ScrollView>
          )}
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
          <Text style={styles.headerTitle}>My Social Circles ({myCircles.length})</Text>
          <View style={{ width: 60 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          {pendingCircleInvites.length > 0 && (
            <View style={styles.sectionBox}>
              <Text style={styles.sectionLabel}>PENDING CIRCLE INVITES</Text>
              {pendingCircleInvites.map((inv) => {
                const c = circles.find((cir) => cir.id === inv.circle_id);
                return (
                  <View key={inv.id} style={styles.inviteCard}>
                    <Text style={styles.inviteTitle}>{c?.name || 'Social Circle'}</Text>
                    <View style={styles.inviteActions}>
                      <TouchableOpacity
                        style={styles.acceptBtn}
                        onPress={() => onRespondCircleInvite(inv, true)}
                      >
                        <Text style={styles.acceptText}>Accept</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.declineBtn}
                        onPress={() => onRespondCircleInvite(inv, false)}
                      >
                        <Text style={styles.declineText}>Decline</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {myCircles.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No Active Social Circles</Text>
              <Text style={styles.emptySub}>
                Create a social circle in your Account page or accept an invite to get started.
              </Text>
            </View>
          ) : (
            myCircles.map((circle) => (
              <TouchableOpacity
                key={circle.id}
                style={[styles.circleOverviewCard, { borderLeftColor: circle.color }]}
                onPress={() => {
                  setSelectedCircleId(circle.id);
                  setActiveTab('chat');
                }}
              >
                <View style={{ flex: 1 }}>
                  <View style={styles.circleHeaderRow}>
                    <View style={[styles.colorDot, { backgroundColor: circle.color }]} />
                    <Text style={[styles.circleCardTitle, { color: circle.color }]}>
                      {circle.name}
                    </Text>
                  </View>
                  <Text style={styles.circleCardMeta}>
                    {circle.member_count} Members •{' '}
                    {circle.isStrong
                      ? 'Strong Circle (Solid Ring)'
                      : 'Weak Circle (Dotted Ring)'}
                  </Text>
                </View>
                <Text style={styles.openArrow}>Open Chat →</Text>
              </TouchableOpacity>
            ))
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
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 13,
    alignItems: 'center',
  },
  tabText: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '600',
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
  inviteCard: {
    backgroundColor: '#0f172a',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fbbf24',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  inviteTitle: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '700',
  },
  inviteActions: {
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
  circleOverviewCard: {
    backgroundColor: '#0f172a',
    padding: 18,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    borderLeftWidth: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  circleHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  circleCardTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  circleCardMeta: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 5,
  },
  openArrow: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '700',
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  memberStatusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 12,
  },
  memberName: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '700',
  },
  memberBio: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 2,
  },
  adminBadge: {
    backgroundColor: 'rgba(251, 191, 36, 0.18)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#fbbf24',
  },
  adminBadgeText: {
    color: '#fbbf24',
    fontSize: 9,
    fontWeight: '800',
  },
  leaveBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ef4444',
    marginTop: 12,
  },
  leaveBtnText: {
    color: '#ef4444',
    fontWeight: '700',
    fontSize: 13,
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