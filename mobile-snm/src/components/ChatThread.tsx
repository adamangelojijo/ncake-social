import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Profile } from '../types/map';

export interface ChatMessage {
  id: string;
  sender_id: string;
  content: string;
  created_at: string;
}

interface ChatThreadProps {
  messages: ChatMessage[];
  currentUserId: string;
  profileMap: Record<string, Profile>;
  accentColor?: string;
  placeholder?: string;
  emptyTitle?: string;
  emptySubtitle?: string;
  isLoading?: boolean;
  onSend: (text: string) => Promise<void>;
}

function formatTime(isoString: string) {
  if (!isoString) return '';
  const date = new Date(isoString);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function ChatThread({
  messages,
  currentUserId,
  profileMap,
  accentColor = '#38bdf8',
  placeholder = 'Type a message...',
  emptyTitle = 'No messages yet',
  emptySubtitle = 'Start the conversation below.',
  isLoading = false,
  onSend,
}: ChatThreadProps) {
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const handleSend = async () => {
    const trimmed = draft.trim();
    if (!trimmed || isSending) return;
    setDraft('');
    setIsSending(true);
    try {
      await onSend(trimmed);
    } catch (err) {
      console.error('Failed to send message:', err);
      setDraft(trimmed); // Restore draft if send fails
    } finally {
      setIsSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 96 : 0}
    >
      {isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator color={accentColor} />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={
            messages.length === 0 ? styles.emptyListContainer : styles.listContent
          }
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          onLayout={() => listRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={[styles.emptyTitle, { color: accentColor }]}>{emptyTitle}</Text>
              <Text style={styles.emptySub}>{emptySubtitle}</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isMine = item.sender_id === currentUserId;
            const sender = profileMap[item.sender_id];

            return (
              <View
                style={[
                  styles.bubbleWrapper,
                  isMine ? styles.bubbleWrapperRight : styles.bubbleWrapperLeft,
                ]}
              >
                {!isMine && (
                  <Text style={[styles.senderLabel, { color: accentColor }]}>
                    @{sender?.username || 'user'}
                  </Text>
                )}
                <View
                  style={[
                    styles.bubble,
                    isMine
                      ? [styles.myBubble, { backgroundColor: accentColor }]
                      : styles.theirBubble,
                  ]}
                >
                  <Text style={isMine ? styles.myText : styles.theirText}>
                    {item.content}
                  </Text>
                  <Text style={isMine ? styles.myTime : styles.theirTime}>
                    {formatTime(item.created_at)}
                  </Text>
                </View>
              </View>
            );
          }}
        />
      )}

      <View style={styles.inputBar}>
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
          placeholder={placeholder}
          placeholderTextColor="#64748b"
          multiline
          maxLength={1000}
        />
        <TouchableOpacity
          style={[
            styles.sendBtn,
            { backgroundColor: accentColor, opacity: draft.trim() ? 1 : 0.45 },
          ]}
          onPress={handleSend}
          disabled={!draft.trim() || isSending}
        >
          <Text style={styles.sendBtnText}>{isSending ? '...' : 'Send'}</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090d16',
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 16,
    gap: 10,
  },
  emptyListContainer: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  emptyCard: {
    backgroundColor: '#0f172a',
    padding: 20,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  emptySub: {
    color: '#94a3b8',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
  },
  bubbleWrapper: {
    maxWidth: '82%',
    marginBottom: 4,
  },
  bubbleWrapperRight: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  bubbleWrapperLeft: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
  },
  senderLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 3,
    marginLeft: 4,
  },
  bubble: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 14,
  },
  myBubble: {
    borderBottomRightRadius: 4,
  },
  theirBubble: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    borderBottomLeftRadius: 4,
  },
  myText: {
    color: '#090d16',
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 19,
  },
  theirText: {
    color: '#f8fafc',
    fontSize: 14,
    lineHeight: 19,
  },
  myTime: {
    color: 'rgba(9, 13, 22, 0.65)',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  theirTime: {
    color: '#64748b',
    fontSize: 10,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 12,
    paddingBottom: Platform.OS === 'ios' ? 28 : 14,
    backgroundColor: '#0f172a',
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    gap: 10,
  },
  input: {
    flex: 1,
    backgroundColor: '#1e293b',
    color: '#f8fafc',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    fontSize: 14,
    maxHeight: 100,
  },
  sendBtn: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnText: {
    color: '#090d16',
    fontWeight: '800',
    fontSize: 13,
  },
});