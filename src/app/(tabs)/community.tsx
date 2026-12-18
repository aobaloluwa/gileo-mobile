import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiRequest } from '../../services/api';
import { AuthUser, getStoredAccessToken, getStoredUser } from '../../services/auth';
import { colors, formatKobo } from '../../theme/colors';

type Conversation = {
  id: string;
  title: string;
  isGroup: boolean;
  updatedAt: number;
  lastMessage?: { text: string; senderName: string; createdAt: number } | null;
  membersCount: number;
};

type ChatMessage = {
  id: string;
  senderId: string;
  senderName: string;
  message: string;
  createdAt: number;
  isMe: boolean;
};

type ElevateCourse = {
  id: string;
  title: string;
  category: string;
  duration: string;
  instructor: string;
  description: string;
};

const defaultConversations: Conversation[] = [
  {
    id: 'default-nurses-room',
    title: 'Gileo General Nurses Room',
    isGroup: true,
    updatedAt: Date.now(),
    membersCount: 1,
    lastMessage: { text: 'Welcome to the Gileo Nurses Community chat!', senderName: 'Gileo Desk', createdAt: Date.now() },
  },
  {
    id: 'default-clinical-network',
    title: 'Clinical Peer Network',
    isGroup: true,
    updatedAt: Date.now(),
    membersCount: 1,
    lastMessage: { text: 'Discuss patient care protocols and shift handovers here.', senderName: 'Coordinator', createdAt: Date.now() },
  },
];

export default function CommunityScreen() {
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeTab, setActiveTab] = useState<'chats' | 'elevate'>('chats');

  const [conversations, setConversations] = useState<Conversation[]>(defaultConversations);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(defaultConversations[0]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messageInput, setMessageInput] = useState('');
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);

  const [elevateCourses, setElevateCourses] = useState<ElevateCourse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const scrollViewRef = useRef<any>(null);

  const loadCommunityData = async () => {
    try {
      const u = await getStoredUser();
      setUser(u);

      const [convsRes, elevateRes] = await Promise.allSettled([
        apiRequest<Conversation[]>('/community/conversations'),
        apiRequest<ElevateCourse[]>('/community/elevate'),
      ]);

      if (convsRes.status === 'fulfilled' && Array.isArray(convsRes.value)) {
        let list = convsRes.value;
        if (list.length === 0) {
          list = defaultConversations;
        }
        setConversations(list);
        if (!activeConversation || !list.some((c) => c.id === activeConversation.id)) {
          setActiveConversation(list[0]);
        }
      }

      if (elevateRes.status === 'fulfilled' && Array.isArray(elevateRes.value)) {
        setElevateCourses(elevateRes.value);
      }
    } catch {
    } finally {
      setIsLoading(false);
    }
  };

  const loadMessages = async (convId: string) => {
    try {
      const msgs = await apiRequest<ChatMessage[]>(`/community/conversations/${convId}/messages`);
      if (Array.isArray(msgs)) {
        setMessages(msgs);
      }
    } catch {
      // Fallback starter messages if endpoint is empty
      setMessages([
        {
          id: 'welcome-msg',
          senderId: 'system',
          senderName: 'Gileo Community Desk',
          message: 'Welcome to the secure GILEO Nurses Community chat! Connect, network, and discuss professional clinical care.',
          createdAt: Date.now(),
          isMe: false,
        },
      ]);
    }
  };

  useEffect(() => {
    void loadCommunityData();
  }, []);

  useEffect(() => {
    if (activeConversation) {
      if (activeConversation.id.startsWith('default-')) {
        setMessages([
          {
            id: 'welcome-msg',
            senderId: 'system',
            senderName: 'Gileo Community Desk',
            message: `Welcome to ${activeConversation.title}! You are connected with verified professional nurses.`,
            createdAt: Date.now(),
            isMe: false,
          },
        ]);
      } else {
        void loadMessages(activeConversation.id);
      }
    }
  }, [activeConversation]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await loadCommunityData();
      if (activeConversation && !activeConversation.id.startsWith('default-')) {
        await loadMessages(activeConversation.id);
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleSendMessage = async () => {
    if (!messageInput.trim() || !activeConversation) return;
    const text = messageInput.trim();
    setMessageInput('');

    if (activeConversation.id.startsWith('default-')) {
      // Local append for demo/fallback rooms
      const newMsg: ChatMessage = {
        id: `local-${Date.now()}`,
        senderId: user?.id || 'me',
        senderName: user?.displayName || 'Nurse',
        message: text,
        createdAt: Date.now(),
        isMe: true,
      };
      setMessages((prev) => [...prev, newMsg]);
      return;
    }

    try {
      if (editingMessageId) {
        await apiRequest(`/community/messages/${editingMessageId}`, {
          method: 'PATCH',
          body: JSON.stringify({ message: text }),
        });
        setEditingMessageId(null);
      } else {
        await apiRequest(`/community/conversations/${activeConversation.id}/messages`, {
          method: 'POST',
          body: JSON.stringify({ message: text }),
        });
      }
      await loadMessages(activeConversation.id);
    } catch {}
  };

  const handleDeleteMessage = async (msgId: string) => {
    if (msgId.startsWith('local-')) {
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
      return;
    }
    try {
      await apiRequest(`/community/messages/${msgId}`, { method: 'DELETE' });
      if (activeConversation) {
        await loadMessages(activeConversation.id);
      }
    } catch {}
  };

  const firstName = user?.displayName || 'Nurse';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeftContainer}>
          <View style={styles.headerAvatarCircle}>
            <Text style={styles.headerAvatarInitial}>
              {firstName.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={styles.headerTextGroup}>
            <Text style={styles.headerHelloText} numberOfLines={1}>Nurses Community</Text>
            <Text style={styles.headerSubText} numberOfLines={1}>
              Secure professional clinical network & chat
            </Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/notifications')}
          style={({ pressed }) => [styles.headerIconButton, pressed && styles.pressed]}
        >
          <Ionicons name="notifications-outline" size={20} color="#0F172A" />
        </Pressable>
      </View>

      {/* Main Tab Switcher */}
      <View style={styles.mainTabRow}>
        <Pressable
          style={[styles.mainTabBtn, activeTab === 'chats' && styles.mainTabBtnActive]}
          onPress={() => setActiveTab('chats')}
        >
          <Ionicons
            name="chatbubbles-outline"
            size={16}
            color={activeTab === 'chats' ? '#FFFFFF' : '#64748B'}
          />
          <Text style={[styles.mainTabText, activeTab === 'chats' && styles.mainTabTextActive]}>
            Secure Chats
          </Text>
        </Pressable>

        <Pressable
          style={[styles.mainTabBtn, activeTab === 'elevate' && styles.mainTabBtnActive]}
          onPress={() => setActiveTab('elevate')}
        >
          <Ionicons
            name="school-outline"
            size={16}
            color={activeTab === 'elevate' ? '#FFFFFF' : '#64748B'}
          />
          <Text style={[styles.mainTabText, activeTab === 'elevate' && styles.mainTabTextActive]}>
            GILEO Elevate
          </Text>
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading professional community...</Text>
        </View>
      ) : activeTab === 'chats' ? (
        /* WHATSAPP STYLE CHAT INTERFACE */
        <View style={styles.chatContainer}>
          {/* Conversations Sidebar / List */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.convListRow}
          >
            {conversations.map((conv) => {
              const isActive = activeConversation?.id === conv.id;
              return (
                <Pressable
                  key={conv.id}
                  onPress={() => setActiveConversation(conv)}
                  style={[styles.convPill, isActive && styles.convPillActive]}
                >
                  <Ionicons
                    name="people"
                    size={16}
                    color={isActive ? '#FFFFFF' : colors.primary}
                  />
                  <Text style={[styles.convPillText, isActive && styles.convPillTextActive]}>
                    {conv.title}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Active Chat Room */}
          {activeConversation ? (
            <View style={styles.chatRoomBox}>
              <View style={styles.chatRoomHeader}>
                <View style={styles.chatRoomIcon}>
                  <Ionicons name="chatbubbles" size={18} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.chatRoomTitle} numberOfLines={1}>{activeConversation.title}</Text>
                  <Text style={styles.chatRoomSub}>{activeConversation.membersCount} verified members online</Text>
                </View>
              </View>

              {/* Messages ScrollView */}
              <ScrollView
                ref={scrollViewRef}
                contentContainerStyle={styles.messagesScroll}
                showsVerticalScrollIndicator={false}
                onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
              >
                {messages.length === 0 ? (
                  <View style={styles.emptyChatBox}>
                    <Ionicons name="chatbubble-ellipses-outline" size={40} color="#94A3B8" />
                    <Text style={styles.emptyChatTitle}>No messages yet</Text>
                    <Text style={styles.emptyChatSub}>Start the professional conversation with your fellow verified nurses.</Text>
                  </View>
                ) : (
                  messages.map((msg) => (
                    <View
                      key={msg.id}
                      style={[
                        styles.messageBubbleWrapper,
                        msg.isMe ? styles.messageBubbleWrapperMe : styles.messageBubbleWrapperOther,
                      ]}
                    >
                      {!msg.isMe && (
                        <Text style={styles.senderNameLabel}>{msg.senderName}</Text>
                      )}
                      <View
                        style={[
                          styles.messageBubble,
                          msg.isMe ? styles.messageBubbleMe : styles.messageBubbleOther,
                        ]}
                      >
                        <Text
                          style={[
                            styles.messageText,
                            msg.isMe ? styles.messageTextMe : styles.messageTextOther,
                          ]}
                        >
                          {msg.message}
                        </Text>
                      </View>

                      <View style={styles.messageFooterRow}>
                        <Text style={styles.messageTimeText}>
                          {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </Text>
                        {msg.isMe && (
                          <View style={styles.messageActionsRow}>
                            <Pressable
                              onPress={() => {
                                setEditingMessageId(msg.id);
                                setMessageInput(msg.message);
                              }}
                              hitSlop={6}
                            >
                              <Text style={styles.msgActionText}>Edit</Text>
                            </Pressable>
                            <Text style={styles.msgActionDot}>•</Text>
                            <Pressable onPress={() => handleDeleteMessage(msg.id)} hitSlop={6}>
                              <Text style={[styles.msgActionText, { color: '#EF4444' }]}>Delete</Text>
                            </Pressable>
                          </View>
                        )}
                      </View>
                    </View>
                  ))
                )}
              </ScrollView>

              {/* Message Input Bar */}
              <View style={styles.messageInputBar}>
                {editingMessageId && (
                  <View style={styles.editingBanner}>
                    <Text style={styles.editingBannerText}>Editing message...</Text>
                    <Pressable onPress={() => { setEditingMessageId(null); setMessageInput(''); }}>
                      <Ionicons name="close" size={16} color="#64748B" />
                    </Pressable>
                  </View>
                )}
                <View style={styles.inputBarInner}>
                  <TextInput
                    value={messageInput}
                    onChangeText={setMessageInput}
                    placeholder="Type professional secure message..."
                    placeholderTextColor="#94A3B8"
                    style={styles.chatTextInput}
                    multiline
                  />
                  <Pressable
                    style={styles.sendBtn}
                    onPress={handleSendMessage}
                  >
                    <Ionicons name="send" size={16} color="#FFFFFF" />
                  </Pressable>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.emptyChatBox}>
              <Text style={styles.emptyChatTitle}>Select a conversation</Text>
            </View>
          )}
        </View>
      ) : (
        /* GILEO ELEVATE SECTION */
        <ScrollView contentContainerStyle={styles.elevateScrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.elevateHeroCard}>
            <View style={styles.elevateHeroIcon}>
              <Ionicons name="school" size={28} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.elevateHeroTitle}>GILEO Elevate</Text>
              <Text style={styles.elevateHeroSub}>Professional development, CPD masterclasses, and clinical mentorship.</Text>
            </View>
          </View>

          <Text style={styles.sectionHeading}>Available Courses & Masterclasses</Text>
          <View style={{ gap: 12 }}>
            {elevateCourses.map((course) => (
              <View key={course.id} style={styles.courseCard}>
                <View style={styles.courseTopRow}>
                  <View style={styles.courseBadge}>
                    <Text style={styles.courseBadgeText}>{course.category}</Text>
                  </View>
                  <Text style={styles.courseDuration}>{course.duration}</Text>
                </View>

                <Text style={styles.courseTitle}>{course.title}</Text>
                <Text style={styles.courseInstructor}>Instructor: {course.instructor}</Text>
                <Text style={styles.courseDesc}>{course.description}</Text>

                <Pressable
                  style={styles.enrollBtn}
                  onPress={() => {
                    // Enroll / open course
                  }}
                >
                  <Text style={styles.enrollBtnText}>Access Learning Module</Text>
                  <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
                </Pressable>
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F5F6F8',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  headerLeftContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: 10,
  },
  headerAvatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarInitial: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  headerTextGroup: {
    flex: 1,
  },
  headerHelloText: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '800',
  },
  headerSubText: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  headerIconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  mainTabRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 12,
  },
  mainTabBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  mainTabBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  mainTabText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '700',
  },
  mainTabTextActive: {
    color: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '500',
  },
  chatContainer: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 12,
  },
  convListRow: {
    gap: 8,
    paddingVertical: 4,
  },
  convPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  convPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  convPillText: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '700',
  },
  convPillTextActive: {
    color: '#FFFFFF',
  },
  chatRoomBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  chatRoomHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    backgroundColor: '#0F172A',
    gap: 12,
  },
  chatRoomIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatRoomTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  chatRoomSub: {
    color: '#94A3B8',
    fontSize: 11,
  },
  messagesScroll: {
    padding: 16,
    gap: 12,
  },
  emptyChatBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 8,
  },
  emptyChatTitle: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '700',
  },
  emptyChatSub: {
    color: '#64748B',
    fontSize: 12,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  messageBubbleWrapper: {
    maxWidth: '80%',
    gap: 2,
  },
  messageBubbleWrapperMe: {
    alignSelf: 'flex-end',
  },
  messageBubbleWrapperOther: {
    alignSelf: 'flex-start',
  },
  senderNameLabel: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 4,
  },
  messageBubble: {
    padding: 12,
    borderRadius: 18,
  },
  messageBubbleMe: {
    backgroundColor: colors.primary,
    borderBottomRightRadius: 4,
  },
  messageBubbleOther: {
    backgroundColor: '#F1F5F9',
    borderBottomLeftRadius: 4,
  },
  messageText: {
    fontSize: 13,
    lineHeight: 18,
  },
  messageTextMe: {
    color: '#FFFFFF',
  },
  messageTextOther: {
    color: '#0F172A',
  },
  messageFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: 4,
    marginTop: 2,
  },
  messageTimeText: {
    color: '#94A3B8',
    fontSize: 10,
  },
  messageActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  msgActionText: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '600',
  },
  msgActionDot: {
    color: '#94A3B8',
    fontSize: 10,
  },
  messageInputBar: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
    padding: 10,
  },
  editingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 6,
  },
  editingBannerText: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '600',
  },
  inputBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chatTextInput: {
    flex: 1,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    maxHeight: 100,
    color: '#0F172A',
    fontSize: 13,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  elevateScrollContent: {
    padding: 20,
    gap: 16,
  },
  elevateHeroCard: {
    backgroundColor: '#0F172A',
    borderRadius: 24,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  elevateHeroIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  elevateHeroTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  elevateHeroSub: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 17,
  },
  sectionHeading: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 4,
  },
  courseCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  courseTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  courseBadge: {
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  courseBadgeText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
  },
  courseDuration: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
  },
  courseTitle: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '800',
  },
  courseInstructor: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '600',
  },
  courseDesc: {
    color: '#64748B',
    fontSize: 13,
    lineHeight: 18,
  },
  enrollBtn: {
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 999,
    marginTop: 4,
  },
  enrollBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
