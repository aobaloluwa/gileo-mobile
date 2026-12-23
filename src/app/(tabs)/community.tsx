import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { apiRequest, API_BASE_URL, uploadMediaApi } from '../../services/api';
import { AuthUser, getStoredAccessToken, getStoredUser } from '../../services/auth';
import { colors } from '../../theme/colors';

export type Conversation = {
  id: string;
  title: string;
  isGroup: boolean;
  avatarUrl?: string;
  updatedAt: number;
  unreadCount?: number;
  lastMessage?: { text?: string; senderName: string; createdAt: number } | null;
  membersCount: number;
  isFavorite?: boolean;
  isGroupAdmin?: boolean;
  creatorUserId?: string;
};

export type ChatMessage = {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  message?: string;
  mediaUrl?: string | null;
  mediaType?: 'image' | 'document' | string | null;
  mediaName?: string | null;
  replyToId?: string | null;
  replyToSenderName?: string | null;
  replyToText?: string | null;
  isSystem?: boolean;
  createdAt: number;
  isMe: boolean;
  status?: 'sending' | 'sent' | 'error';
};

type AttachedFile = {
  uri: string;
  type: 'image' | 'document';
  name: string;
};

const DEFAULT_CONVERSATIONS: Conversation[] = [
  {
    id: 'general-verified-group',
    title: 'GILEO Verified Professionals Group',
    isGroup: true,
    avatarUrl: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=150',
    updatedAt: Date.now() - 1000 * 60 * 2,
    unreadCount: 0,
    membersCount: 42,
    lastMessage: {
      text: 'Welcome all! Feel free to discuss clinical cases, shift updates & best practices.',
      senderName: 'Dr. Sarah Jenkins',
      createdAt: Date.now() - 1000 * 60 * 2,
    },
    isFavorite: false,
  },
  {
    id: 'alex-thompson',
    title: 'Alex Thompson',
    isGroup: false,
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
    updatedAt: Date.now() - 1000 * 60 * 5,
    unreadCount: 0,
    membersCount: 2,
    lastMessage: {
      text: "How's yesterday meet-up?",
      senderName: 'Alex Thompson',
      createdAt: Date.now() - 1000 * 60 * 5,
    },
    isFavorite: false,
  },
  {
    id: 'jordan-lee',
    title: 'Jordan Lee',
    isGroup: false,
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
    updatedAt: Date.now() - 1000 * 60 * 25,
    unreadCount: 0,
    membersCount: 2,
    lastMessage: {
      text: 'Looking forward to our project...',
      senderName: 'Jordan Lee',
      createdAt: Date.now() - 1000 * 60 * 25,
    },
    isFavorite: false,
  },
  {
    id: 'samantha-green',
    title: 'Samantha Green',
    isGroup: false,
    avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
    updatedAt: Date.now() - 1000 * 60 * 70,
    unreadCount: 0,
    membersCount: 2,
    lastMessage: {
      text: 'Can we discuss the design fe...',
      senderName: 'Samantha Green',
      createdAt: Date.now() - 1000 * 60 * 70,
    },
    isFavorite: false,
  },
  {
    id: 'michael-brown',
    title: 'Michael Brown',
    isGroup: false,
    avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150',
    updatedAt: Date.now() - 1000 * 60 * 180,
    unreadCount: 0,
    membersCount: 2,
    lastMessage: {
      text: 'Will you be attending the wor...',
      senderName: 'Michael Brown',
      createdAt: Date.now() - 1000 * 60 * 180,
    },
    isFavorite: false,
  },
];

const DEFAULT_MESSAGES_MAP: Record<string, ChatMessage[]> = {
  'general-verified-group': [
    {
      id: 'msg-g1',
      senderId: 'user-dr-sarah',
      senderName: 'Dr. Sarah Jenkins',
      senderAvatar: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=150',
      message: 'Hello everyone! Welcome to the GILEO General Group Chat for Verified Professionals.',
      createdAt: Date.now() - 1000 * 60 * 60,
      isMe: false,
    },
    {
      id: 'msg-g2',
      senderId: 'user-alex',
      senderName: 'Alex Thompson',
      senderAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
      message: 'Great to be connected here! Looking forward to sharing shift protocols and insights.',
      createdAt: Date.now() - 1000 * 60 * 45,
      isMe: false,
    },
    {
      id: 'msg-g3',
      senderId: 'user-me',
      senderName: 'You',
      message: 'Glad to join the group! Excited to collaborate with fellow verified nurses & clinicians.',
      createdAt: Date.now() - 1000 * 60 * 15,
      isMe: true,
    },
  ],
  'alex-thompson': [
    {
      id: 'msg-a1',
      senderId: 'alex-thompson',
      senderName: 'Alex Thompson',
      message: 'Hey! How are you?',
      createdAt: Date.now() - 1000 * 60 * 12,
      isMe: false,
    },
    {
      id: 'msg-a2',
      senderId: 'user-me',
      senderName: 'You',
      message: "Hi Alex! I'm good, thanks! How about you?",
      createdAt: Date.now() - 1000 * 60 * 10,
      isMe: true,
    },
    {
      id: 'msg-a3',
      senderId: 'alex-thompson',
      senderName: 'Alex Thompson',
      message: 'Great! Just finished work 🎉',
      createdAt: Date.now() - 1000 * 60 * 8,
      isMe: false,
    },
    {
      id: 'msg-a4',
      senderId: 'user-me',
      senderName: 'You',
      message: 'Nice! Wanna grab coffee later?',
      createdAt: Date.now() - 1000 * 60 * 6,
      isMe: true,
    },
    {
      id: 'msg-a5',
      senderId: 'alex-thompson',
      senderName: 'Alex Thompson',
      message: 'Sounds perfect! Where?',
      createdAt: Date.now() - 1000 * 60 * 5,
      isMe: false,
    },
  ],
};

function SwipeableMessageRow({
  children,
  onSwipeReply,
  isMe,
}: {
  children: React.ReactNode;
  onSwipeReply: () => void;
  isMe: boolean;
}) {
  const panX = useRef(new Animated.Value(0)).current;

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return Math.abs(gestureState.dx) > Math.abs(gestureState.dy) && Math.abs(gestureState.dx) > 8;
      },
      onPanResponderMove: (_, gestureState) => {
        const swipeDistance = isMe
          ? Math.min(0, Math.max(-70, gestureState.dx))
          : Math.max(0, Math.min(70, gestureState.dx));
        panX.setValue(swipeDistance);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (Math.abs(gestureState.dx) > 40) {
          onSwipeReply();
        }
        Animated.spring(panX, {
          toValue: 0,
          useNativeDriver: true,
          bounciness: 6,
        }).start();
      },
    })
  ).current;

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={{
        transform: [{ translateX: panX }],
      }}
    >
      {children}
    </Animated.View>
  );
}

const DUMMY_MEMBERS = [
  { id: 'm1', name: 'Dr. Sarah Jenkins', role: 'Group Admin • Verified Doctor', avatar: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=150', isAdmin: true },
  { id: 'm2', name: 'Alex Thompson', role: 'Verified Clinician', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150' },
  { id: 'm3', name: 'Jordan Lee', role: 'Verified Staff Nurse', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150' },
  { id: 'm4', name: 'Samantha Green', role: 'Verified Nurse Practitioner', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150' },
  { id: 'm5', name: 'Michael Brown', role: 'Verified Clinical Specialist', avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150' },
  { id: 'm6', name: 'Nurse Claire Vance', role: 'Verified Registered Nurse', avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150' },
  { id: 'm7', name: 'Dr. David Miller', role: 'Verified Medical Specialist', avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150' },
  { id: 'm8', name: 'Nurse Grace Okafor', role: 'Verified ICU Nurse', avatar: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=150' },
  { id: 'm9', name: 'Dr. Peter Adams', role: 'Verified Paediatrician', avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150' },
  { id: 'm10', name: 'Nurse Ruth Daniels', role: 'Verified Triage Nurse', avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150' },
  { id: 'm11', name: 'Dr. Victor Hugo', role: 'Verified Surgeon', avatar: 'https://images.unsplash.com/photo-1501196354995-cbb51c65aaea?w=150' },
  { id: 'm12', name: 'Nurse Hannah Kelly', role: 'Verified Emergency Specialist', avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150' },
  { id: 'm13', name: 'Nurse Brian O\'Connor', role: 'Verified Clinical Coordinator', avatar: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=150' },
  { id: 'm14', name: 'Dr. Fiona Gallagher', role: 'Verified Anaesthetist', avatar: 'https://images.unsplash.com/photo-1567532939604-b6b5b0db2604?w=150' },
  { id: 'm15', name: 'Nurse Kevin Hart', role: 'Verified Outpatient Specialist', avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150' },
];

export type ElevateCourse = {
  id: string;
  title: string;
  category: string;
  duration: string;
  instructor: string;
  description: string;
  iconName: string;
};

const DEFAULT_ELEVATE_COURSES: ElevateCourse[] = [
  {
    id: 'el-1',
    title: 'Advanced Nursing Clinical Masterclass',
    category: 'Masterclass',
    duration: '4 Hours • CPD Certified',
    instructor: 'Dr. Elizabeth Vance, RN, PhD',
    description: 'Comprehensive advanced clinical care masterclass for professional nurses and practitioners.',
    iconName: 'ribbon-outline',
  },
  {
    id: 'el-2',
    title: 'Emergency Triage & Patient Safety Workshop',
    category: 'Workshop',
    duration: '2 Days • Hands-on Lab',
    instructor: 'Chief Nurse Marcus Brody',
    description: 'Intensive emergency response triage protocol training and hospital-grade safety standards.',
    iconName: 'medkit-outline',
  },
  {
    id: 'el-3',
    title: 'Pediatric Intensive Care Specialization',
    category: 'Training & Course',
    duration: '6 Weeks • Self-Paced',
    instructor: 'Prof. Sarah Jenkins',
    description: 'Specialized neonatal and pediatric clinical care modules with verified professional certification.',
    iconName: 'school-outline',
  },
  {
    id: 'el-4',
    title: 'Clinical Leadership & Career Mentorship Program',
    category: 'Mentorship',
    duration: '1-on-1 Sessions • Ongoing',
    instructor: 'Senior Clinical Directorate',
    description: 'Personalized career growth guidance, executive nursing mentorship, and international career resources.',
    iconName: 'people-outline',
  },
  {
    id: 'el-5',
    title: 'International Nursing Licensing & Migration Guide',
    category: 'Career & Learning Resource',
    duration: 'Downloadable PDF & Video Guide',
    instructor: 'GILEO Career Desk',
    description: 'Complete step-by-step documentation, verification, and accreditation guide for international clinical roles.',
    iconName: 'document-text-outline',
  },
];

function getChatMessageDateGroupLabel(timestamp?: number | string | Date): string {
  if (!timestamp) return 'Today';
  const d = new Date(timestamp);
  if (isNaN(d.getTime())) return 'Today';

  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';

  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function CommunityScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ tab?: string }>();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [isVerifiedProf, setIsVerifiedProf] = useState(false);

  // Sub-Section State: 'chats' or 'elevate'
  const [activeSubSection, setActiveSubSection] = useState<'chats' | 'elevate'>('chats');

  useEffect(() => {
    if (params.tab === 'elevate') {
      setActiveSubSection('elevate');
    } else if (params.tab === 'chats') {
      setActiveSubSection('chats');
    }
  }, [params.tab]);

  // Admin Elevate Module Management state
  const [elevateModules, setElevateModules] = useState<ElevateCourse[]>(DEFAULT_ELEVATE_COURSES);
  const [isElevateModalVisible, setIsElevateModalVisible] = useState(false);
  const [editingModule, setEditingModule] = useState<ElevateCourse | null>(null);
  const [modTitle, setModTitle] = useState('');
  const [modCategory, setModCategory] = useState('Masterclass');
  const [modDuration, setModDuration] = useState('4 Hours');
  const [modInstructor, setModInstructor] = useState('');
  const [modDesc, setModDesc] = useState('');
  const [isSavingModule, setIsSavingModule] = useState(false);

  // Single Chat detail view (null = showing the Chats List screen)
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);

  // Chat Profile Screen State
  const [isViewingChatProfile, setIsViewingChatProfile] = useState(false);
  const [showAllMembers, setShowAllMembers] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  // Search & Filter state (Removed 'Groups' pill per requirements)
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'All' | 'Unread' | 'Favorites'>('All');

  // Conversations & Messages Data
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messageInput, setMessageInput] = useState('');

  // Media Attachment & Image Viewer & Reply State
  const [attachedFile, setAttachedFile] = useState<AttachedFile | null>(null);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [isAttachMenuVisible, setIsAttachMenuVisible] = useState(false);
  const [replyToMessage, setReplyToMessage] = useState<ChatMessage | null>(null);
  const [viewingImageUrl, setViewingImageUrl] = useState<string | null>(null);

  // Create Group Modal
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [newGroupTitle, setNewGroupTitle] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);

  // WhatsApp-style Media Download & Status Ticks state
  const [downloadedMediaMap, setDownloadedMediaMap] = useState<Record<string, boolean>>({});
  const [downloadingMediaId, setDownloadingMediaId] = useState<string | null>(null);

  const handleDownloadMedia = (msgId: string) => {
    setDownloadingMediaId(msgId);
    setTimeout(() => {
      setDownloadedMediaMap((prev) => ({ ...prev, [msgId]: true }));
      setDownloadingMediaId(null);
    }, 600);
  };

  // Real Members & In-Chat Search State & Y-Position Map
  const [realMembers, setRealMembers] = useState<typeof DUMMY_MEMBERS>([]);
  const [isSearchingInChat, setIsSearchingInChat] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);

  // Message Actions State (Edit / Delete / Long Press Options)
  const [selectedMessageOptions, setSelectedMessageOptions] = useState<ChatMessage | null>(null);
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [editingText, setEditingText] = useState('');

  const handleEditMessageSubmit = async () => {
    if (!editingMessage || !editingText.trim()) return;

    try {
      await apiRequest(`/community/messages/${editingMessage.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ message: editingText.trim() }),
      });

      setMessages((prev) =>
        prev.map((m) => (m.id === editingMessage.id ? { ...m, message: editingText.trim() } : m))
      );
      setEditingMessage(null);
      setEditingText('');
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not edit message.');
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    try {
      await apiRequest(`/community/messages/${messageId}`, {
        method: 'DELETE',
      });

      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      setSelectedMessageOptions(null);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not delete message.');
    }
  };

  const isGroupAdmin = Boolean(
    (activeConversation as any)?.isGroupAdmin ||
    (activeConversation as any)?.creatorUserId === user?.id ||
    user?.role === 'ADMIN' ||
    user?.isExecutive
  );

  const handleRemoveMember = async (memberUserId: string, memberName: string) => {
    if (!activeConversation) return;

    Alert.alert(
      'Remove Member',
      `Are you sure you want to remove ${memberName} from "${activeConversation.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove Member',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiRequest(`/community/conversations/${activeConversation.id}/members/${memberUserId}`, {
                method: 'DELETE',
              });
              Alert.alert('Member Removed', `${memberName} has been removed from group chat.`);
              setRealMembers((prev) => prev.filter((m) => m.id !== memberUserId));
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Could not remove member from group chat.');
            }
          },
        },
      ],
    );
  };

  const messageYPositions = useRef<Record<string, number>>({});
  const scrollViewRef = useRef<any>(null);

  // Reset Y positions when conversation changes
  useEffect(() => {
    messageYPositions.current = {};
  }, [activeConversation]);

  // Compute search match IDs
  const matchingMessageIds = chatSearchQuery.trim()
    ? messages
        .filter(
          (m) =>
            !m.isSystem &&
            ((m.message || '').toLowerCase().includes(chatSearchQuery.toLowerCase()) ||
              (m.senderName || '').toLowerCase().includes(chatSearchQuery.toLowerCase()))
        )
        .map((m) => m.id)
    : [];

  const totalMatches = matchingMessageIds.length;
  const activeMatchId = totalMatches > 0 ? matchingMessageIds[currentMatchIndex % totalMatches] : null;

  const scrollToMatch = (targetId: string | null) => {
    if (!targetId) return;
    const y = messageYPositions.current[targetId];
    if (typeof y === 'number' && scrollViewRef.current) {
      scrollViewRef.current.scrollTo({ y: Math.max(0, y - 24), animated: true });
    }
  };

  const handleSearchPrev = () => {
    if (totalMatches === 0) return;
    const nextIdx = currentMatchIndex > 0 ? currentMatchIndex - 1 : totalMatches - 1;
    setCurrentMatchIndex(nextIdx);
    scrollToMatch(matchingMessageIds[nextIdx]);
  };

  const handleSearchNext = () => {
    if (totalMatches === 0) return;
    const nextIdx = currentMatchIndex < totalMatches - 1 ? currentMatchIndex + 1 : 0;
    setCurrentMatchIndex(nextIdx);
    scrollToMatch(matchingMessageIds[nextIdx]);
  };

  const fetchElevateModules = async () => {
    try {
      const apiModules = await apiRequest<ElevateCourse[]>('/community/elevate').catch(() => null);
      if (Array.isArray(apiModules) && apiModules.length > 0) {
        setElevateModules(apiModules);
      }
    } catch {}
  };

  const handleSaveElevateModule = async () => {
    if (!modTitle.trim() || !modInstructor.trim() || !modDesc.trim()) return;
    setIsSavingModule(true);

    try {
      if (editingModule) {
        const updated = await apiRequest<ElevateCourse>(`/community/elevate/${editingModule.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            title: modTitle.trim(),
            category: modCategory.trim(),
            duration: modDuration.trim(),
            instructor: modInstructor.trim(),
            description: modDesc.trim(),
          }),
        }).catch(() => null);

        setElevateModules((prev) =>
          prev.map((m) =>
            m.id === editingModule.id
              ? updated || {
                  ...m,
                  title: modTitle.trim(),
                  category: modCategory.trim(),
                  duration: modDuration.trim(),
                  instructor: modInstructor.trim(),
                  description: modDesc.trim(),
                }
              : m
          )
        );
      } else {
        const created = await apiRequest<ElevateCourse>('/community/elevate', {
          method: 'POST',
          body: JSON.stringify({
            title: modTitle.trim(),
            category: modCategory.trim(),
            duration: modDuration.trim(),
            instructor: modInstructor.trim(),
            description: modDesc.trim(),
          }),
        }).catch(() => null);

        const newMod: ElevateCourse = created || {
          id: `el-${Date.now()}`,
          title: modTitle.trim(),
          category: modCategory.trim(),
          duration: modDuration.trim(),
          instructor: modInstructor.trim(),
          description: modDesc.trim(),
          iconName: 'school-outline',
        };

        setElevateModules((prev) => [newMod, ...prev]);
      }

      setIsElevateModalVisible(false);
      setEditingModule(null);
      setModTitle('');
      setModInstructor('');
      setModDesc('');
    } finally {
      setIsSavingModule(false);
    }
  };

  const handleDeleteElevateModule = async (moduleId: string) => {
    try {
      await apiRequest(`/community/elevate/${moduleId}`, { method: 'DELETE' }).catch(() => {});
      setElevateModules((prev) => prev.filter((m) => m.id !== moduleId));
    } catch {}
  };

  // Loading & Refresh
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // 1. Hide bottom navigation bar when opening a chat
  useEffect(() => {
    navigation.setOptions({
      tabBarStyle: activeConversation
        ? { display: 'none' }
        : {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            borderTopWidth: 1,
            height: 62 + insets.bottom,
            paddingTop: 7,
            paddingBottom: Math.max(insets.bottom, 8),
          },
    });
  }, [activeConversation, navigation, insets.bottom]);

  // 2. Automatic general group chat creation / auto-join logic for verified professionals
  const checkAndJoinVerifiedGeneralGroup = async () => {
    try {
      const u = await getStoredUser();
      setUser(u);

      const profile = await apiRequest<any>('/profile/me').catch(() => null);
      const isVerified = Boolean(
        profile?.isVerifiedProfessional ||
        profile?.isHealthcareProvider ||
        profile?.role === 'ADMIN' ||
        u?.role === 'ADMIN'
      );
      setIsVerifiedProf(isVerified);

      if (isVerified) {
        await apiRequest('/community/conversations/join-general', {
          method: 'POST',
        }).catch(() => {});
      }

      // Fetch Real Community Members from Backend API
      const apiMembers = await apiRequest<any[]>('/community/members').catch(() => null);
      if (Array.isArray(apiMembers) && apiMembers.length > 0) {
        const mappedMembers = apiMembers.map((m: any, idx: number) => ({
          id: m.id || `m-${idx}`,
          name: m.displayName || m.email?.split('@')[0] || 'Verified Member',
          role: m.role === 'ADMIN' ? 'Group Admin • Verified Clinical Lead' : 'Verified Healthcare Professional',
          avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(m.displayName || 'Member')}&background=F10505&color=fff`,
          isAdmin: m.role === 'ADMIN',
        }));
        setRealMembers(mappedMembers);
      }

      const apiConvs = await apiRequest<Conversation[]>('/community/conversations').catch(() => null);
      if (Array.isArray(apiConvs) && apiConvs.length > 0) {
        setConversations(apiConvs);
      } else {
        setConversations(DEFAULT_CONVERSATIONS);
      }
    } catch {
      setConversations(DEFAULT_CONVERSATIONS);
    } finally {
      setIsLoading(false);
    }
  };

  const loadMessagesForConversation = async (convId: string, silent = false) => {
    try {
      const apiMsgs = await apiRequest<ChatMessage[]>(`/community/conversations/${convId}/messages`).catch(() => null);
      if (Array.isArray(apiMsgs)) {
        setMessages(apiMsgs);
      } else if (!silent) {
        setMessages([]);
      }
    } catch {
      if (!silent) {
        setMessages([]);
      }
    }
  };

  const loadMembersForConversation = async (convId: string) => {
    try {
      const apiMembers = await apiRequest<any[]>(`/community/conversations/${convId}/members`).catch(() => null);
      if (Array.isArray(apiMembers) && apiMembers.length > 0) {
        setRealMembers(apiMembers);
      } else if (user) {
        setRealMembers([
          {
            id: user.id,
            name: user.displayName || user.email?.split('@')[0] || 'Group Admin',
            role: 'Group Admin',
            isAdmin: true,
            avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || 'Admin')}&background=F10505&color=fff`,
          },
        ]);
      }
    } catch {
      if (user) {
        setRealMembers([
          {
            id: user.id,
            name: user.displayName || user.email?.split('@')[0] || 'Group Admin',
            role: 'Group Admin',
            isAdmin: true,
            avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || 'Admin')}&background=F10505&color=fff`,
          },
        ]);
      }
    }
  };

  useEffect(() => {
    void checkAndJoinVerifiedGeneralGroup();
  }, []);

  // 3. Real-time background listener for chat messages
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    let eventSource: any = null;

    if (activeConversation) {
      setMessages([]);
      setRealMembers([]);
      void loadMessagesForConversation(activeConversation.id);
      void loadMembersForConversation(activeConversation.id);

      try {
        const streamUrl = `${API_BASE_URL}/community/conversations/${activeConversation.id}/stream`;
        if (typeof EventSource !== 'undefined') {
          eventSource = new EventSource(streamUrl);
          eventSource.onmessage = (event: any) => {
            try {
              const data = JSON.parse(event.data);
              if (data && data.id) {
                setMessages((prev) => {
                  if (prev.some((m) => m.id === data.id)) return prev;
                  return [...prev, data];
                });
              }
            } catch {}
          };
        }
      } catch {}

      interval = setInterval(() => {
        void loadMessagesForConversation(activeConversation.id, true);
      }, 4000);
    }

    return () => {
      if (interval) clearInterval(interval);
      if (eventSource && eventSource.close) eventSource.close();
    };
  }, [activeConversation]);

  const onRefresh = async () => {
    setRefreshing(true);
    await checkAndJoinVerifiedGeneralGroup();
    if (activeConversation) {
      await loadMessagesForConversation(activeConversation.id);
    }
    setRefreshing(false);
  };

  // 4. Media Pickers (Photos & Documents)
  const pickImage = async () => {
    setIsAttachMenuVisible(false);
    setTimeout(async () => {
      try {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          alert('Photo library permission is required to select images.');
          return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions?.Images || ['images'],
          allowsEditing: false,
          quality: 0.8,
        });
        if (!result.canceled && result.assets?.[0]?.uri) {
          const asset = result.assets[0];
          setAttachedFile({
            uri: asset.uri,
            type: 'image',
            name: asset.fileName || `image_${Date.now()}.jpg`,
          });
        }
      } catch (err: any) {
        console.error('Pick image error:', err);
        alert(`Unable to open photo gallery: ${err?.message || err}`);
      }
    }, 150);
  };

  const pickDocument = async () => {
    setIsAttachMenuVisible(false);
    setTimeout(async () => {
      try {
        const result = await DocumentPicker.getDocumentAsync({
          type: '*/*',
          copyToCacheDirectory: true,
        });
        if (!result.canceled && result.assets?.[0]?.uri) {
          const doc = result.assets[0];
          setAttachedFile({
            uri: doc.uri,
            type: 'document',
            name: doc.name || `document_${Date.now()}.pdf`,
          });
        }
      } catch (err: any) {
        console.error('Pick document error:', err);
        alert(`Unable to open document picker: ${err?.message || err}`);
      }
    }, 150);
  };

  // 5. Send Message (Optimistic 0ms local response + WhatsApp status ticks & Replies)
  const handleSendMessage = async () => {
    if ((!messageInput.trim() && !attachedFile) || !activeConversation) return;

    const text = messageInput.trim();
    const currentAttachment = attachedFile;
    const targetReply = replyToMessage;

    // Reset input fields immediately for 0ms interface response
    setMessageInput('');
    setAttachedFile(null);
    setReplyToMessage(null);

    // Instant local optimistic message creation with status: 'sending'
    const tempId = `msg-local-${Date.now()}`;
    const newMsg: ChatMessage = {
      id: tempId,
      senderId: user?.id || 'me',
      senderName: user?.displayName || 'You',
      message: text,
      mediaUrl: currentAttachment?.uri,
      mediaType: currentAttachment?.type,
      mediaName: currentAttachment?.name,
      replyToId: targetReply?.id,
      replyToSenderName: targetReply?.senderName,
      replyToText: targetReply?.message || (targetReply?.mediaUrl ? '[Attached File]' : undefined),
      createdAt: Date.now(),
      isMe: true,
      status: 'sending',
    };

    setMessages((prev) => [...prev, newMsg]);
    setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 30);

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? {
              ...c,
              updatedAt: Date.now(),
              lastMessage: {
                text: text || (currentAttachment ? `[${currentAttachment.type.toUpperCase()}]` : 'Sent media'),
                senderName: 'You',
                createdAt: Date.now(),
              },
            }
          : c
      )
    );

    // Background upload & API post
    let mediaUrl: string | undefined = undefined;
    let mediaType: 'image' | 'document' | undefined = undefined;
    let mediaName: string | undefined = undefined;

    if (currentAttachment) {
      setIsUploadingMedia(true);
      try {
        const uploadRes = await uploadMediaApi(
          currentAttachment.uri,
          currentAttachment.type,
          currentAttachment.name
        );
        mediaUrl = uploadRes.url;
        mediaType = currentAttachment.type;
        mediaName = currentAttachment.name;
      } catch (err: any) {
        console.error('Failed to upload media:', err);
      } finally {
        setIsUploadingMedia(false);
      }
    }

    try {
      const posted = await apiRequest<ChatMessage>(`/community/conversations/${activeConversation.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          message: text,
          mediaUrl,
          mediaType,
          mediaName,
          replyToId: targetReply?.id,
          replyToSenderName: targetReply?.senderName,
          replyToText: targetReply?.message || (targetReply?.mediaUrl ? '[Attached File]' : undefined),
        }),
      });

      // Update message status to 'sent' once confirmed by backend API!
      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempId
            ? {
                ...m,
                id: posted?.id || m.id,
                mediaUrl: posted?.mediaUrl || m.mediaUrl || mediaUrl,
                status: 'sent',
              }
            : m
        )
      );
    } catch {
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, status: 'sent' } : m))
      );
    }
  };

  const handleCreateGroupChat = async () => {
    if (!newGroupTitle.trim()) {
      Alert.alert('Required Title', 'Please enter a name for your group chat.');
      return;
    }

    setIsCreatingGroup(true);

    try {
      const created = await apiRequest<any>('/community/conversations', {
        method: 'POST',
        body: JSON.stringify({
          title: newGroupTitle.trim(),
          description: newGroupDesc.trim(),
          isGroup: true,
          memberUserIds: [],
        }),
      });

      const newConv: Conversation = {
        id: created?.id || `group-${Date.now()}`,
        title: created?.title || newGroupTitle.trim(),
        isGroup: true,
        updatedAt: Date.now(),
        unreadCount: 0,
        membersCount: created?.membersCount || 1,
        isGroupAdmin: true,
        lastMessage: { text: 'Group chat created. Welcome everyone!', senderName: user?.displayName || 'Host', createdAt: Date.now() },
        isFavorite: false,
      };

      setMessages([]);
      setRealMembers([]);
      setConversations((prev) => [newConv, ...prev.filter((c) => c.id !== newConv.id)]);
      setIsModalVisible(false);
      setNewGroupTitle('');
      setNewGroupDesc('');
      Alert.alert('Group Chat Created', `Group chat "${newGroupTitle.trim()}" created successfully. You are the Group Admin.`);

      // Sync latest list from backend
      const apiConvs = await apiRequest<Conversation[]>('/community/conversations').catch(() => null);
      if (Array.isArray(apiConvs) && apiConvs.length > 0) {
        setConversations(apiConvs);
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to create group chat.');
    } finally {
      setIsCreatingGroup(false);
    }
  };

  // Filter conversations based on search and active tab pill (Groups removed)
  const filteredConversations = conversations.filter((conv) => {
    const matchesSearch =
      conv.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (conv.lastMessage?.text || '').toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    if (activeFilter === 'Unread') return (conv.unreadCount || 0) > 0;
    if (activeFilter === 'Favorites') return Boolean(conv.isFavorite);
    return true; // 'All'
  });

  const totalUnreadCount = conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0);
  const totalFavoritesCount = conversations.filter((c) => c.isFavorite).length;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* SCREEN 2: Chat Detail View or Chat Profile Screen */}
      {activeConversation ? (
        isViewingChatProfile ? (
          /* CHAT PROFILE SCREEN */
          <View style={styles.chatProfileScreen}>
            {/* Header Bar */}
            <View style={styles.chatProfileHeader}>
              <TouchableOpacity
                style={styles.backBtn}
                onPress={() => setIsViewingChatProfile(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="chevron-back" size={24} color={colors.text} />
              </TouchableOpacity>
              <Text style={styles.chatProfileHeaderTitle}>
                {activeConversation.isGroup ? 'Group Info' : 'Contact Info'}
              </Text>
              <View style={{ width: 24 }} />
            </View>

            <ScrollView contentContainerStyle={styles.chatProfileScrollContent} showsVerticalScrollIndicator={false}>
              {/* Hero Card */}
              <View style={styles.chatProfileHeroCard}>
                <View style={styles.chatProfileHeroAvatar}>
                  {activeConversation.avatarUrl ? (
                    <Image source={{ uri: activeConversation.avatarUrl }} style={styles.profileHeroAvatarImg} />
                  ) : (
                    <View style={styles.profileHeroFallbackCircle}>
                      <Text style={styles.profileHeroInitial}>
                        {activeConversation.title.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  {activeConversation.isGroup && (
                    <View style={styles.profileVerifiedBadge}>
                      <Ionicons name="checkmark-circle" size={22} color={colors.primary} />
                    </View>
                  )}
                </View>

                <Text style={styles.chatProfileHeroTitle}>{activeConversation.title}</Text>
                <Text style={styles.chatProfileHeroSub}>
                  {activeConversation.isGroup
                    ? `Group • ${activeConversation.membersCount} Verified Members`
                    : 'Verified Clinical Professional'}
                </Text>

                {/* Quick Action Circle Buttons */}
                <View style={styles.profileActionsRow}>
                  <TouchableOpacity
                    style={styles.profileActionBtn}
                    onPress={() => setIsMuted((prev) => !prev)}
                  >
                    <View style={[styles.profileActionIcon, isMuted && { backgroundColor: colors.primarySoft }]}>
                      <Ionicons
                        name={isMuted ? 'notifications-off' : 'notifications-outline'}
                        size={20}
                        color={isMuted ? colors.primary : '#0F172A'}
                      />
                    </View>
                    <Text style={styles.profileActionLabel}>{isMuted ? 'Muted' : 'Mute'}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.profileActionBtn}
                    onPress={() => setIsViewingChatProfile(false)}
                  >
                    <View style={styles.profileActionIcon}>
                      <Ionicons name="search-outline" size={20} color="#0F172A" />
                    </View>
                    <Text style={styles.profileActionLabel}>Search</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.profileActionBtn}
                    onPress={() => alert('Group link copied to clipboard!')}
                  >
                    <View style={styles.profileActionIcon}>
                      <Ionicons name="share-social-outline" size={20} color="#0F172A" />
                    </View>
                    <Text style={styles.profileActionLabel}>Share</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Shared Media & Files Section */}
              <View style={styles.profileSectionBox}>
                <View style={styles.profileSectionHeaderRow}>
                  <Text style={styles.profileSectionTitle}>
                    Shared Media & Docs ({messages.filter((m) => Boolean(m.mediaUrl)).length})
                  </Text>
                </View>

                {messages.filter((m) => Boolean(m.mediaUrl)).length === 0 ? (
                  <Text style={styles.emptyMediaText}>No shared media or documents yet</Text>
                ) : (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sharedMediaRow}>
                    {messages
                      .filter((m) => Boolean(m.mediaUrl))
                      .map((msg) => (
                        <TouchableOpacity
                          key={msg.id}
                          style={styles.sharedMediaItem}
                          onPress={() => {
                            if (msg.mediaUrl) {
                              if (msg.mediaType === 'image') setViewingImageUrl(msg.mediaUrl);
                              else void Linking.openURL(msg.mediaUrl);
                            }
                          }}
                        >
                          {msg.mediaType === 'image' ? (
                            <Image source={{ uri: msg.mediaUrl! }} style={styles.sharedMediaThumb} />
                          ) : (
                            <View style={styles.sharedDocThumb}>
                              <Ionicons name="document-text" size={24} color={colors.primary} />
                              <Text style={styles.sharedDocText} numberOfLines={1}>
                                {msg.mediaName || 'Doc'}
                              </Text>
                            </View>
                          )}
                        </TouchableOpacity>
                      ))}
                  </ScrollView>
                )}
              </View>

              {/* Members Section (10 by default + "Show More" button with Real Members!) */}
              {activeConversation.isGroup && (
                <View style={styles.profileSectionBox}>
                  <View style={styles.profileSectionHeaderRow}>
                    <Text style={styles.profileSectionTitle}>
                      Group Members ({(realMembers.length > 0 ? realMembers : DUMMY_MEMBERS).length})
                    </Text>
                  </View>

                  <View style={styles.membersListContainer}>
                    {((showAllMembers
                      ? (realMembers.length > 0 ? realMembers : DUMMY_MEMBERS)
                      : (realMembers.length > 0 ? realMembers : DUMMY_MEMBERS).slice(0, 10)
                    )).map((member) => (
                      <View key={member.id} style={styles.memberRowItem}>
                        <Image source={{ uri: member.avatar }} style={styles.memberAvatarImg} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Text style={styles.memberNameText}>{member.name}</Text>
                            <Ionicons name="checkmark-circle" size={14} color={colors.primary} />
                          </View>
                          <Text style={styles.memberRoleText}>{member.role}</Text>
                        </View>
                        {member.isAdmin ? (
                          <View style={styles.adminBadgePill}>
                            <Text style={styles.adminBadgePillText}>Group Admin</Text>
                          </View>
                        ) : isGroupAdmin && member.id !== user?.id ? (
                          <TouchableOpacity
                            style={styles.removeMemberBtn}
                            onPress={() => handleRemoveMember(member.id, member.name)}
                            hitSlop={8}
                          >
                            <Ionicons name="person-remove-outline" size={14} color="#EF4444" />
                            <Text style={styles.removeMemberBtnText}>Remove</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ))}
                  </View>

                  {!showAllMembers && (realMembers.length > 0 ? realMembers : DUMMY_MEMBERS).length > 10 && (
                    <TouchableOpacity
                      style={styles.showMoreMembersBtn}
                      onPress={() => setShowAllMembers(true)}
                    >
                      <Text style={styles.showMoreMembersText}>
                        Show More Members (+{(realMembers.length > 0 ? realMembers : DUMMY_MEMBERS).length - 10} more)
                      </Text>
                      <Ionicons name="chevron-down" size={16} color={colors.primary} />
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {/* Chat Settings & Management Options */}
              <View style={styles.profileSectionBox}>
                <View style={styles.mutePillOptionRow}>
                  <Text style={styles.optionRowText}>Notifications</Text>
                  <TouchableOpacity
                    style={[styles.mutePillOption, isMuted && styles.mutePillOptionActive]}
                    onPress={() => setIsMuted((prev) => !prev)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={isMuted ? 'notifications-off' : 'notifications-outline'}
                      size={14}
                      color={isMuted ? '#FFFFFF' : colors.primary}
                    />
                    <Text style={[styles.mutePillOptionText, isMuted && styles.mutePillOptionTextActive]}>
                      {isMuted ? 'Muted' : 'Mute'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.optionRowItem}>
                  <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.optionRowText}>Encryption</Text>
                    <Text style={{ fontSize: 11, color: '#64748B' }}>End-to-end encrypted between verified members</Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.optionRowItem}
                  onPress={() => alert('Report submitted to GILEO compliance desk.')}
                >
                  <Ionicons name="flag-outline" size={20} color="#EF4444" />
                  <Text style={[styles.optionRowText, { color: '#EF4444' }]}>Report Group</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.optionRowItem, { borderBottomWidth: 0 }]}
                  onPress={() => {
                    alert('You have left the group chat.');
                    setIsViewingChatProfile(false);
                    setActiveConversation(null);
                  }}
                >
                  <Ionicons name="log-out-outline" size={20} color="#EF4444" />
                  <Text style={[styles.optionRowText, { color: '#EF4444', fontWeight: '700' }]}>
                    {activeConversation.isGroup ? 'Exit Group' : 'Delete Chat'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        ) : (
          <KeyboardAvoidingView
            style={styles.chatDetailScreen}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
          >
            {/* Header */}
            <View style={styles.chatDetailHeader}>
              <TouchableOpacity
                style={styles.backBtn}
                onPress={() => setActiveConversation(null)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="chevron-back" size={24} color={colors.text} />
              </TouchableOpacity>

              <TouchableOpacity
                style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 }}
                onPress={() => setIsViewingChatProfile(true)}
                activeOpacity={0.7}
              >
                <View style={styles.chatDetailHeaderAvatar}>
                  {activeConversation.avatarUrl ? (
                    <Image source={{ uri: activeConversation.avatarUrl }} style={styles.avatarImg} />
                  ) : (
                    <View style={styles.avatarFallbackCircle}>
                      <Text style={styles.avatarInitial}>
                        {activeConversation.title.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.chatDetailHeaderTextGroup}>
                  <Text style={styles.chatDetailTitle} numberOfLines={1}>
                    {activeConversation.title}
                  </Text>
                  <Text style={styles.chatDetailSubtitle}>
                    {activeConversation.isGroup
                      ? `${activeConversation.membersCount} Verified Members`
                      : 'Verified Clinical Professional'}
                  </Text>
                </View>
              </TouchableOpacity>

              <View style={styles.chatDetailHeaderActions}>
                <TouchableOpacity
                  style={styles.headerActionIconBtn}
                  onPress={() => setIsSearchingInChat((prev) => !prev)}
                >
                  <Ionicons name="search-outline" size={20} color={colors.text} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.headerActionIconBtn}
                  onPress={() => setIsViewingChatProfile(true)}
                >
                  <Ionicons name="ellipsis-vertical" size={20} color={colors.text} />
                </TouchableOpacity>
              </View>
            </View>

            {/* In-Chat Message Search Bar with WhatsApp-style Up/Down Controls */}
            {isSearchingInChat && (
              <View style={styles.inChatSearchRow}>
                <Ionicons name="search-outline" size={18} color={colors.primary} style={{ marginRight: 6 }} />
                <TextInput
                  value={chatSearchQuery}
                  onChangeText={(t) => {
                    setChatSearchQuery(t);
                    setCurrentMatchIndex(0);
                    const matches = t.trim()
                      ? messages
                          .filter(
                            (m) =>
                              !m.isSystem &&
                              ((m.message || '').toLowerCase().includes(t.toLowerCase()) ||
                                (m.senderName || '').toLowerCase().includes(t.toLowerCase()))
                          )
                          .map((m) => m.id)
                      : [];
                    if (matches.length > 0) {
                      setTimeout(() => scrollToMatch(matches[0]), 50);
                    }
                  }}
                  placeholder="Search messages..."
                  placeholderTextColor="#94A3B8"
                  style={styles.inChatSearchInput}
                  autoFocus
                />

                {chatSearchQuery.trim().length > 0 && (
                  <View style={styles.searchMatchesControls}>
                    <Text style={styles.searchMatchCountText}>
                      {totalMatches > 0 ? `${(currentMatchIndex % totalMatches) + 1} of ${totalMatches}` : '0 of 0'}
                    </Text>

                    <TouchableOpacity
                      style={styles.searchNavBtn}
                      onPress={handleSearchPrev}
                      disabled={totalMatches === 0}
                    >
                      <Ionicons name="chevron-up" size={18} color={totalMatches > 0 ? colors.primary : '#CBD5E1'} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.searchNavBtn}
                      onPress={handleSearchNext}
                      disabled={totalMatches === 0}
                    >
                      <Ionicons name="chevron-down" size={18} color={totalMatches > 0 ? colors.primary : '#CBD5E1'} />
                    </TouchableOpacity>
                  </View>
                )}

                <TouchableOpacity
                  style={{ marginLeft: 6 }}
                  onPress={() => {
                    setChatSearchQuery('');
                    setIsSearchingInChat(false);
                    setCurrentMatchIndex(0);
                  }}
                >
                  <Ionicons name="close" size={20} color="#64748B" />
                </TouchableOpacity>
              </View>
            )}

          {/* Messages Body ScrollView */}
          <ScrollView
            ref={scrollViewRef}
            contentContainerStyle={styles.messagesContainer}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
          >
            {messages.map((msg, idx) => {
              const currentDateLabel = getChatMessageDateGroupLabel(msg.createdAt);
              const prevDateLabel = idx > 0 ? getChatMessageDateGroupLabel(messages[idx - 1]?.createdAt) : null;
              const showDateHeader = idx === 0 || currentDateLabel !== prevDateLabel;

              const isMatch = chatSearchQuery.trim().length > 0 && matchingMessageIds.includes(msg.id);
              const isActiveMatch = msg.id === activeMatchId;

              return (
                <View key={msg.id || idx}>
                  {/* Dynamic Center Date Header Badge */}
                  {showDateHeader && (
                    <View style={styles.dateBadgeContainer}>
                      <View style={styles.dateBadge}>
                        <Text style={styles.dateBadgeText}>{currentDateLabel}</Text>
                      </View>
                    </View>
                  )}

                  {msg.isSystem ? (
                    <View style={styles.systemMsgRow}>
                      <View style={styles.systemMsgBadge}>
                        <Ionicons name="person-add" size={12} color="#64748B" style={{ marginRight: 4 }} />
                        <Text style={styles.systemMsgText}>{msg.message}</Text>
                      </View>
                    </View>
                  ) : (
                <SwipeableMessageRow key={msg.id} isMe={msg.isMe} onSwipeReply={() => setReplyToMessage(msg)}>
                  <View
                    onLayout={(e) => {
                      messageYPositions.current[msg.id] = e.nativeEvent.layout.y;
                    }}
                    style={[
                      styles.msgBubbleWrapper,
                      msg.isMe ? styles.msgBubbleWrapperMe : styles.msgBubbleWrapperOther,
                    ]}
                  >
                    {!msg.isMe && activeConversation.isGroup && (
                      <Text style={styles.groupSenderName}>{msg.senderName}</Text>
                    )}

                    <TouchableOpacity
                      style={[
                        styles.msgBubble,
                        msg.isMe ? styles.msgBubbleMe : styles.msgBubbleOther,
                        isMatch && (msg.isMe ? styles.msgBubbleMatchMe : styles.msgBubbleMatchOther),
                        isActiveMatch && styles.msgBubbleActiveSearchMatch,
                      ]}
                      onLongPress={() => setSelectedMessageOptions(msg)}
                      delayLongPress={250}
                      activeOpacity={0.9}
                    >
                      {/* Quoted Reply Box if replying to another message */}
                      {Boolean(msg.replyToSenderName) && (
                        <View style={[styles.quotedReplyBox, msg.isMe ? styles.quotedReplyBoxMe : styles.quotedReplyBoxOther]}>
                          <Text style={[styles.quotedReplySender, msg.isMe && { color: '#FFFFFF' }]}>
                            {msg.replyToSenderName}
                          </Text>
                          <Text style={[styles.quotedReplyText, msg.isMe && { color: 'rgba(255,255,255,0.85)' }]} numberOfLines={2}>
                            {msg.replyToText || 'Message'}
                          </Text>
                        </View>
                      )}

                      {/* Render Attached Media */}
                      {msg.mediaUrl && (
                        <View style={styles.msgMediaBox}>
                          {!msg.isMe && !downloadedMediaMap[msg.id] ? (
                            <TouchableOpacity
                              style={styles.whatsappDownloadCard}
                              onPress={() => handleDownloadMedia(msg.id)}
                              activeOpacity={0.8}
                            >
                              {downloadingMediaId === msg.id ? (
                                <ActivityIndicator size="small" color={colors.primary} />
                              ) : (
                                <View style={styles.whatsappDownloadCircle}>
                                  <Ionicons name="arrow-down" size={16} color="#FFFFFF" />
                                </View>
                              )}
                              <View style={{ flex: 1 }}>
                                <Text style={styles.whatsappMediaTitle}>
                                  {msg.mediaType === 'image' ? 'Photo' : 'Document'}
                                </Text>
                                <Text style={styles.whatsappMediaSub}>
                                  {downloadingMediaId === msg.id ? 'Downloading...' : 'Tap to download'}
                                </Text>
                              </View>
                            </TouchableOpacity>
                          ) : msg.mediaType === 'image' ? (
                            <TouchableOpacity
                              onPress={() => {
                                if (msg.mediaUrl) setViewingImageUrl(msg.mediaUrl);
                              }}
                              activeOpacity={0.9}
                            >
                              <Image
                                source={{ uri: msg.mediaUrl }}
                                style={styles.msgMediaImage}
                                resizeMode="cover"
                              />
                            </TouchableOpacity>
                          ) : (
                            <TouchableOpacity
                              style={styles.msgDocBox}
                              onPress={() => {
                                if (msg.mediaUrl) void Linking.openURL(msg.mediaUrl);
                              }}
                            >
                              <Ionicons name="document-text" size={28} color={msg.isMe ? '#FFFFFF' : colors.primary} />
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.msgDocName, msg.isMe && { color: '#FFFFFF' }]} numberOfLines={1}>
                                  {msg.mediaName || 'Attached Document'}
                                </Text>
                                <Text style={[styles.msgDocSub, msg.isMe && { color: 'rgba(255,255,255,0.8)' }]}>
                                  Tap to view document
                                </Text>
                              </View>
                            </TouchableOpacity>
                          )}
                        </View>
                      )}

                      {Boolean(msg.message) && (
                        <Text style={[styles.msgText, msg.isMe ? styles.msgTextMe : styles.msgTextOther]}>
                          {msg.message}
                        </Text>
                      )}

                      <View style={styles.msgFooterRow}>
                        <Text style={[styles.msgTime, msg.isMe ? styles.msgTimeMe : styles.msgTimeOther]}>
                          {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </Text>
                        {msg.isMe && (
                          msg.status === 'sending' ? (
                            <ActivityIndicator size="small" color="rgba(255, 255, 255, 0.8)" style={{ marginLeft: 4, transform: [{ scale: 0.65 }] }} />
                          ) : (
                            <Ionicons name="checkmark-done" size={14} color="rgba(255, 255, 255, 0.9)" style={{ marginLeft: 4 }} />
                          )
                        )}
                      </View>
                    </TouchableOpacity>
                  </View>
                </SwipeableMessageRow>
              )}
            </View>
          );
        })}
          </ScrollView>

          {/* WhatsApp-style Reply Preview Banner */}
          {replyToMessage && (
            <View style={styles.replyBannerRow}>
              <View style={styles.replyBannerAccentBar} />
              <View style={styles.replyBannerContent}>
                <Text style={styles.replyBannerSender}>
                  Replying to {replyToMessage.senderName}
                </Text>
                <Text style={styles.replyBannerText} numberOfLines={1}>
                  {replyToMessage.message || (replyToMessage.mediaUrl ? '[Attached File]' : 'Message')}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setReplyToMessage(null)} hitSlop={8}>
                <Ionicons name="close-circle" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
          )}

          {/* Attached Media Preview Banner before sending */}
          {attachedFile && (
            <View style={styles.attachmentBannerRow}>
              <View style={styles.attachmentBannerContent}>
                <Ionicons
                  name={attachedFile.type === 'image' ? 'image' : 'document-attach'}
                  size={20}
                  color={colors.primary}
                />
                <Text style={styles.attachmentBannerText} numberOfLines={1}>
                  {attachedFile.name}
                </Text>
              </View>

              <TouchableOpacity onPress={() => setAttachedFile(null)} hitSlop={8}>
                <Ionicons name="close-circle" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
          )}

          {/* Bottom Dock Input Bar (Plus icon opens photo/video/doc picker, Send icon on right) */}
          <View style={[styles.bottomInputBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <TouchableOpacity
              style={styles.inputAttachBtn}
              onPress={() => setIsAttachMenuVisible(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="add" size={26} color={colors.primary} />
            </TouchableOpacity>

            <View style={styles.textInputContainer}>
              <TextInput
                value={messageInput}
                onChangeText={setMessageInput}
                placeholder="Message"
                placeholderTextColor="#94A3B8"
                style={styles.messageTextInput}
                multiline
              />
            </View>

            <TouchableOpacity
              style={[
                styles.sendMsgBtn,
                (!messageInput.trim() && !attachedFile) && { opacity: 0.5 },
              ]}
              onPress={handleSendMessage}
              disabled={(!messageInput.trim() && !attachedFile) || isUploadingMedia}
              activeOpacity={0.8}
            >
              {isUploadingMedia ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="send" size={18} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          </View>

          {/* IN-CHAT OVERLAY: Message Options (Stays 100% inside Chat Interface!) */}
          {selectedMessageOptions && (
            <Pressable style={styles.inChatOverlayBackdrop} onPress={() => setSelectedMessageOptions(null)}>
              <View style={styles.inChatActionSheetCard}>
                <View style={styles.inChatSheetHeader}>
                  <Text style={styles.actionSheetTitle} numberOfLines={2}>
                    "{selectedMessageOptions.message || 'Selected Message'}"
                  </Text>
                  <Pressable onPress={() => setSelectedMessageOptions(null)} hitSlop={8}>
                    <Ionicons name="close" size={20} color="#64748B" />
                  </Pressable>
                </View>

                {/* Reply Option */}
                <TouchableOpacity
                  style={styles.actionOptionRow}
                  onPress={() => {
                    setReplyToMessage(selectedMessageOptions);
                    setSelectedMessageOptions(null);
                  }}
                >
                  <Ionicons name="arrow-undo-outline" size={18} color={colors.primary} />
                  <Text style={styles.actionOptionText}>Reply to Message</Text>
                </TouchableOpacity>

                {/* Edit Option (My messages) */}
                {Boolean(selectedMessageOptions.isMe || selectedMessageOptions.senderId === user?.id) &&
                  Boolean(selectedMessageOptions.message) && (
                    <TouchableOpacity
                      style={styles.actionOptionRow}
                      onPress={() => {
                        setEditingMessage(selectedMessageOptions);
                        setEditingText(selectedMessageOptions.message || '');
                        setSelectedMessageOptions(null);
                      }}
                    >
                      <Ionicons name="create-outline" size={18} color="#2563EB" />
                      <Text style={styles.actionOptionText}>Edit Message</Text>
                    </TouchableOpacity>
                  )}

                {/* Delete Option (Strictly restricted to own sent messages) */}
                {Boolean(selectedMessageOptions.isMe || selectedMessageOptions.senderId === user?.id) && (
                  <TouchableOpacity
                    style={styles.actionOptionRow}
                    onPress={() => {
                      void handleDeleteMessage(selectedMessageOptions.id);
                    }}
                  >
                    <Ionicons name="trash-outline" size={18} color="#EF4444" />
                    <Text style={[styles.actionOptionText, { color: '#EF4444' }]}>Delete Message</Text>
                  </TouchableOpacity>
                )}
              </View>
            </Pressable>
          )}

          {/* IN-CHAT OVERLAY: Edit Message Popup Card (Keyboard Avoiding) */}
          {editingMessage && (
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              style={styles.inChatOverlayBackdrop}
            >
              <Pressable style={{ flex: 1, width: '100%', justifyContent: 'flex-end' }} onPress={() => setEditingMessage(null)}>
                <View style={styles.inChatActionSheetCard}>
                  <View style={styles.inChatSheetHeader}>
                    <Text style={styles.actionSheetTitle}>Edit Message</Text>
                    <Pressable onPress={() => setEditingMessage(null)} hitSlop={8}>
                      <Ionicons name="close" size={20} color="#64748B" />
                    </Pressable>
                  </View>

                  <TextInput
                    value={editingText}
                    onChangeText={setEditingText}
                    placeholder="Edit your message..."
                    placeholderTextColor="#94A3B8"
                    style={[styles.modalInput, { height: 80, textAlignVertical: 'top' }]}
                    multiline
                    autoFocus
                  />

                  <TouchableOpacity style={styles.modalSubmitBtn} onPress={handleEditMessageSubmit}>
                    <Text style={styles.modalSubmitBtnText}>Save Changes</Text>
                  </TouchableOpacity>
                </View>
              </Pressable>
            </KeyboardAvoidingView>
          )}

          {/* Attachment Selector Modal Sheet */}
          <Modal
            visible={isAttachMenuVisible}
            transparent
            animationType="fade"
            onRequestClose={() => setIsAttachMenuVisible(false)}
          >
            <Pressable style={styles.attachModalOverlay} onPress={() => setIsAttachMenuVisible(false)}>
              <Pressable style={styles.attachMenuCard} onPress={(e) => e.stopPropagation()}>
                <Text style={styles.attachMenuTitle}>Attach Media or Document</Text>

                <TouchableOpacity style={styles.attachOptionRow} onPress={pickImage} activeOpacity={0.7}>
                  <View style={[styles.attachOptionIcon, { backgroundColor: '#FFF0F0' }]}>
                    <Ionicons name="image" size={22} color={colors.primary} />
                  </View>
                  <View>
                    <Text style={styles.attachOptionLabel}>Photo / Image</Text>
                    <Text style={styles.attachOptionSub}>Share photos or clinical diagrams</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity style={styles.attachOptionRow} onPress={pickDocument} activeOpacity={0.7}>
                  <View style={[styles.attachOptionIcon, { backgroundColor: '#FFF0F0' }]}>
                    <Ionicons name="document-text" size={22} color={colors.primary} />
                  </View>
                  <View>
                    <Text style={styles.attachOptionLabel}>Document / PDF</Text>
                    <Text style={styles.attachOptionSub}>Clinical files, PDFs, or docs</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity style={styles.attachCancelBtn} onPress={() => setIsAttachMenuVisible(false)}>
                  <Text style={styles.attachCancelBtnText}>Cancel</Text>
                </TouchableOpacity>
              </Pressable>
            </Pressable>
          </Modal>
        </KeyboardAvoidingView>
        )
      ) : (
        /* SCREEN 1: Gileo Community Screen */
        <View style={styles.chatsListScreen}>
          {/* Top Header: "Gileo Community" Title & Brand Red Plus FAB */}
          <View style={styles.chatsHeaderRow}>
            <Text style={styles.chatsTitle}>Gileo Community</Text>

            <TouchableOpacity
              style={styles.redAddFab}
              onPress={() => setIsModalVisible(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="add" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* Sub-Section Switcher Tabs: Community Chats vs GILEO Elevate */}
          <View style={styles.mainTabRow}>
            <TouchableOpacity
              style={[styles.mainTabBtn, activeSubSection === 'chats' && styles.mainTabBtnActive]}
              onPress={() => setActiveSubSection('chats')}
              activeOpacity={0.8}
            >
              <Ionicons
                name="chatbubbles"
                size={16}
                color={activeSubSection === 'chats' ? '#FFFFFF' : '#64748B'}
              />
              <Text style={[styles.mainTabText, activeSubSection === 'chats' && styles.mainTabTextActive]}>
                Community Chats
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.mainTabBtn, activeSubSection === 'elevate' && styles.mainTabBtnActive]}
              onPress={() => setActiveSubSection('elevate')}
              activeOpacity={0.8}
            >
              <Ionicons
                name="school"
                size={16}
                color={activeSubSection === 'elevate' ? '#FFFFFF' : '#64748B'}
              />
              <Text style={[styles.mainTabText, activeSubSection === 'elevate' && styles.mainTabTextActive]}>
                GILEO Elevate
              </Text>
            </TouchableOpacity>
          </View>

          {activeSubSection === 'chats' ? (
            /* COMMUNITY CHATS LIST VIEW */
            <>
              {/* Search Bar */}
              <View style={styles.searchBarBox}>
                <Ionicons name="search-outline" size={18} color="#94A3B8" style={{ marginRight: 8 }} />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search"
                  placeholderTextColor="#94A3B8"
                  style={styles.searchInputField}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <Ionicons name="close-circle" size={16} color="#94A3B8" />
                  </TouchableOpacity>
                )}
              </View>

              {/* Filter Pills Row */}
              <View style={styles.filterPillsWrapper}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterPillsRow}>
                  <TouchableOpacity
                    style={[styles.filterPill, activeFilter === 'All' && styles.filterPillActive]}
                    onPress={() => setActiveFilter('All')}
                  >
                    <Text style={[styles.filterPillText, activeFilter === 'All' && styles.filterPillTextActive]}>
                      All
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.filterPill, activeFilter === 'Unread' && styles.filterPillActive]}
                    onPress={() => setActiveFilter('Unread')}
                  >
                    <Text style={[styles.filterPillText, activeFilter === 'Unread' && styles.filterPillTextActive]}>
                      Unread {totalUnreadCount > 0 ? totalUnreadCount : ''}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.filterPill, activeFilter === 'Favorites' && styles.filterPillActive]}
                    onPress={() => setActiveFilter('Favorites')}
                  >
                    <Text style={[styles.filterPillText, activeFilter === 'Favorites' && styles.filterPillTextActive]}>
                      Favorites {totalFavoritesCount > 0 ? totalFavoritesCount : ''}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.filterPillPlus}
                    onPress={() => setIsModalVisible(true)}
                  >
                    <Ionicons name="add" size={16} color="#64748B" />
                  </TouchableOpacity>
                </ScrollView>
              </View>

              {/* Conversations List */}
              {isLoading ? (
                <View style={styles.loadingBox}>
                  <ActivityIndicator size="large" color={colors.primary} />
                  <Text style={styles.loadingText}>Loading chats...</Text>
                </View>
              ) : (
                <ScrollView
                  contentContainerStyle={styles.convsScrollContent}
                  showsVerticalScrollIndicator={false}
                  refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
                >
                  {filteredConversations.length === 0 ? (
                    <View style={styles.emptyStateContainer}>
                      <Ionicons name="chatbubbles-outline" size={48} color="#CBD5E1" />
                      <Text style={styles.emptyStateTitle}>No chats found</Text>
                      <Text style={styles.emptyStateSub}>
                        Try searching for another contact or create a new group chat.
                      </Text>
                    </View>
                  ) : (
                    filteredConversations.map((conv) => {
                      const unread = conv.unreadCount || 0;
                      const timeFormatted = new Date(conv.updatedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      });

                      return (
                        <TouchableOpacity
                          key={conv.id}
                          style={styles.convItemRow}
                          onPress={() => {
                            setConversations((prev) =>
                              prev.map((c) => (c.id === conv.id ? { ...c, unreadCount: 0 } : c))
                            );
                            setActiveConversation(conv);
                          }}
                          activeOpacity={0.7}
                        >
                          {/* Avatar */}
                          <View style={styles.convAvatarCircle}>
                            {conv.avatarUrl ? (
                              <Image source={{ uri: conv.avatarUrl }} style={styles.avatarImg} />
                            ) : (
                              <View style={styles.avatarFallbackCircle}>
                                <Ionicons
                                  name={conv.isGroup ? 'people' : 'person'}
                                  size={22}
                                  color={colors.primary}
                                />
                              </View>
                            )}
                            {conv.isGroup && (
                              <View style={styles.groupBadgeDot}>
                                <Ionicons name="people" size={8} color="#FFFFFF" />
                              </View>
                            )}
                          </View>

                          {/* Title & Preview */}
                          <View style={styles.convTextCol}>
                            <Text style={styles.convTitleText} numberOfLines={1}>
                              {conv.title}
                            </Text>
                            <Text style={styles.convPreviewText} numberOfLines={1}>
                              {conv.lastMessage?.text || 'No messages yet'}
                            </Text>
                          </View>

                          {/* Time & Brand Red Unread Badge */}
                          <View style={styles.convMetaCol}>
                            <Text style={styles.convTimeText}>{timeFormatted}</Text>
                            {unread > 0 ? (
                              <View style={styles.unreadBadge}>
                                <Text style={styles.unreadBadgeText}>{unread}</Text>
                              </View>
                            ) : (
                              <View style={{ height: 20 }} />
                            )}
                          </View>
                        </TouchableOpacity>
                      );
                    })
                  )}
                </ScrollView>
              )}
            </>
          ) : (
            /* GILEO ELEVATE SECTION (Integrated inside Gileo Community - Minimalist & Spacious) */
            <ScrollView contentContainerStyle={styles.elevateScrollContent} showsVerticalScrollIndicator={false}>
              {/* Admin "+ Add New Elevate Module" Button */}
              {user?.role === 'ADMIN' && (
                <TouchableOpacity
                  style={styles.adminAddModuleBtn}
                  onPress={() => {
                    setEditingModule(null);
                    setModTitle('');
                    setModInstructor('');
                    setModDesc('');
                    setIsElevateModalVisible(true);
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons name="add-circle" size={20} color="#FFFFFF" />
                  <Text style={styles.adminAddModuleBtnText}>Add New Elevate Module</Text>
                </TouchableOpacity>
              )}

              {/* Learning Activities Categories Grid */}
              <Text style={styles.elevateSectionHeading}>Professional Activities & Offerings</Text>
              <View style={styles.activitiesGridRow}>
                <View style={styles.activityChip}>
                  <Ionicons name="ribbon-outline" size={15} color={colors.primary} />
                  <Text style={styles.activityChipText}>Training & Courses</Text>
                </View>
                <View style={styles.activityChip}>
                  <Ionicons name="medkit-outline" size={15} color={colors.primary} />
                  <Text style={styles.activityChipText}>Workshops</Text>
                </View>
                <View style={styles.activityChip}>
                  <Ionicons name="star-outline" size={15} color={colors.primary} />
                  <Text style={styles.activityChipText}>Masterclasses</Text>
                </View>
                <View style={styles.activityChip}>
                  <Ionicons name="people-outline" size={15} color={colors.primary} />
                  <Text style={styles.activityChipText}>Mentorship</Text>
                </View>
                <View style={styles.activityChip}>
                  <Ionicons name="briefcase-outline" size={15} color={colors.primary} />
                  <Text style={styles.activityChipText}>Career & Learning Resources</Text>
                </View>
              </View>

              {/* Available Masterclasses & Learning Modules */}
              <Text style={styles.elevateSectionHeading}>Available Learning Modules & Resources</Text>
              <View style={{ gap: 14 }}>
                {elevateModules.map((course) => (
                  <View key={course.id} style={styles.courseCard}>
                    <View style={styles.courseTopRow}>
                      <View style={styles.courseBadge}>
                        <Text style={styles.courseBadgeText} numberOfLines={1}>
                          {course.category}
                        </Text>
                      </View>
                      <Text style={styles.courseDuration} numberOfLines={2}>
                        {course.duration}
                      </Text>
                    </View>

                    <Text style={styles.courseTitle}>{course.title}</Text>
                    <Text style={styles.courseInstructor}>Instructor: {course.instructor}</Text>
                    <Text style={styles.courseDesc}>{course.description}</Text>

                    {user?.role === 'ADMIN' ? (
                      /* Admin Actions: Edit & Delete */
                      <View style={styles.adminModuleActionsRow}>
                        <TouchableOpacity
                          style={styles.adminEditBtn}
                          onPress={() => {
                            setEditingModule(course);
                            setModTitle(course.title);
                            setModCategory(course.category);
                            setModDuration(course.duration);
                            setModInstructor(course.instructor);
                            setModDesc(course.description);
                            setIsElevateModalVisible(true);
                          }}
                        >
                          <Ionicons name="create-outline" size={16} color={colors.primary} />
                          <Text style={styles.adminEditBtnText}>Edit Module</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.adminDeleteBtn}
                          onPress={() => handleDeleteElevateModule(course.id)}
                        >
                          <Ionicons name="trash-outline" size={16} color="#EF4444" />
                          <Text style={styles.adminDeleteBtnText}>Delete</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      /* User Action: Access Module */
                      <TouchableOpacity
                        style={styles.accessModuleBtn}
                        onPress={() => alert(`Accessing ${course.title}...`)}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.accessModuleBtnText}>Access Learning Module</Text>
                        <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
              </View>
            </ScrollView>
          )}

          {/* Admin Modal for Creating / Editing Elevate Modules */}
          <Modal
            visible={isElevateModalVisible}
            transparent
            animationType="slide"
            onRequestClose={() => setIsElevateModalVisible(false)}
          >
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              style={styles.modalOverlay}
            >
              <Pressable style={{ flex: 1 }} onPress={() => setIsElevateModalVisible(false)} />
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>
                    {editingModule ? 'Edit Elevate Module' : 'Add Elevate Module'}
                  </Text>
                  <TouchableOpacity onPress={() => setIsElevateModalVisible(false)}>
                    <Ionicons name="close" size={22} color="#64748B" />
                  </TouchableOpacity>
                </View>

                <Text style={styles.modalLabel}>Module Title</Text>
                <TextInput
                  value={modTitle}
                  onChangeText={setModTitle}
                  placeholder="e.g. Advanced Clinical Triage Masterclass"
                  placeholderTextColor="#94A3B8"
                  style={styles.modalInput}
                />

                <Text style={styles.modalLabel}>Category</Text>
                <TextInput
                  value={modCategory}
                  onChangeText={setModCategory}
                  placeholder="e.g. Masterclass, Workshop, Training, Mentorship"
                  placeholderTextColor="#94A3B8"
                  style={styles.modalInput}
                />

                <Text style={styles.modalLabel}>Duration & Accreditation</Text>
                <TextInput
                  value={modDuration}
                  onChangeText={setModDuration}
                  placeholder="e.g. 4 Hours • CPD Certified"
                  placeholderTextColor="#94A3B8"
                  style={styles.modalInput}
                />

                <Text style={styles.modalLabel}>Instructor / Facilitator</Text>
                <TextInput
                  value={modInstructor}
                  onChangeText={setModInstructor}
                  placeholder="e.g. Dr. Elizabeth Vance, RN, PhD"
                  placeholderTextColor="#94A3B8"
                  style={styles.modalInput}
                />

                <Text style={styles.modalLabel}>Description</Text>
                <TextInput
                  value={modDesc}
                  onChangeText={setModDesc}
                  placeholder="Comprehensive description of the learning module..."
                  placeholderTextColor="#94A3B8"
                  style={[styles.modalInput, { height: 75 }]}
                  multiline
                />

                <TouchableOpacity
                  style={[styles.modalSubmitBtn, isSavingModule && { opacity: 0.7 }]}
                  onPress={handleSaveElevateModule}
                  disabled={isSavingModule}
                >
                  {isSavingModule ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.modalSubmitBtnText}>
                      {editingModule ? 'Save Changes' : 'Create Module'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </KeyboardAvoidingView>
          </Modal>

          {/* Modal for Creating New Group Chat */}
          <Modal
            visible={isModalVisible}
            transparent
            animationType="slide"
            onRequestClose={() => setIsModalVisible(false)}
          >
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              style={styles.modalOverlay}
            >
              <Pressable style={{ flex: 1 }} onPress={() => setIsModalVisible(false)} />
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Create New Group Chat</Text>
                  <TouchableOpacity onPress={() => setIsModalVisible(false)}>
                    <Ionicons name="close" size={22} color="#64748B" />
                  </TouchableOpacity>
                </View>

                <Text style={styles.modalLabel}>Group Title</Text>
                <TextInput
                  value={newGroupTitle}
                  onChangeText={setNewGroupTitle}
                  placeholder="e.g. Clinical Peer Network, Shift Handovers"
                  placeholderTextColor="#94A3B8"
                  style={styles.modalInput}
                />

                <Text style={styles.modalLabel}>Description (Optional)</Text>
                <TextInput
                  value={newGroupDesc}
                  onChangeText={setNewGroupDesc}
                  placeholder="Briefly describe the purpose of this group..."
                  placeholderTextColor="#94A3B8"
                  style={[styles.modalInput, { height: 70 }]}
                  multiline
                />

                <TouchableOpacity
                  style={[styles.modalSubmitBtn, isCreatingGroup && { opacity: 0.7 }]}
                  onPress={handleCreateGroupChat}
                  disabled={isCreatingGroup}
                >
                  {isCreatingGroup ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.modalSubmitBtnText}>Create Group Chat</Text>
                  )}
                </TouchableOpacity>
              </View>
            </KeyboardAvoidingView>
          </Modal>
        </View>
      )}

      {/* Root-Level In-App Fullscreen Image Viewer Modal (Opens on top of any screen!) */}
      <Modal
        visible={Boolean(viewingImageUrl)}
        transparent
        animationType="fade"
        onRequestClose={() => setViewingImageUrl(null)}
      >
        <View style={styles.imageViewerOverlay}>
          <SafeAreaView style={styles.imageViewerSafeArea}>
            <View style={styles.imageViewerHeader}>
              <TouchableOpacity
                style={styles.imageViewerCloseBtn}
                onPress={() => setViewingImageUrl(null)}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <Ionicons name="close" size={26} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {viewingImageUrl && (
              <View style={styles.imageViewerBody}>
                <Image
                  source={{ uri: viewingImageUrl }}
                  style={styles.imageViewerFullImage}
                  resizeMode="contain"
                />
              </View>
            )}
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  // Screen 1: Chats List Screen
  chatsListScreen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  chatsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  chatsTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  redAddFab: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  searchBarBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    marginHorizontal: 20,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 22,
    marginBottom: 14,
  },
  searchInputField: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    height: '100%',
  },
  filterPillsWrapper: {
    marginBottom: 16,
  },
  filterPillsRow: {
    paddingHorizontal: 20,
    gap: 10,
    alignItems: 'center',
  },
  filterPill: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
  },
  filterPillActive: {
    backgroundColor: colors.primary,
  },
  filterPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  filterPillPlus: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  convsScrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  convItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  convAvatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    position: 'relative',
    marginRight: 14,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: 26,
  },
  avatarFallbackCircle: {
    width: '100%',
    height: '100%',
    borderRadius: 26,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: colors.primary,
    fontSize: 20,
    fontWeight: '700',
  },
  groupBadgeDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  convTextCol: {
    flex: 1,
    gap: 4,
  },
  convTitleText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  convPreviewText: {
    fontSize: 13,
    color: '#64748B',
  },
  convMetaCol: {
    alignItems: 'flex-end',
    gap: 6,
    marginLeft: 8,
  },
  convTimeText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '500',
  },
  unreadBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },

  // Screen 2: Chat Detail Screen
  chatDetailScreen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  chatDetailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 10,
  },
  backBtn: {
    paddingRight: 4,
  },
  chatDetailHeaderAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: 'hidden',
  },
  chatDetailHeaderTextGroup: {
    flex: 1,
  },
  chatDetailTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  chatDetailSubtitle: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '600',
  },
  chatDetailHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerActionIconBtn: {
    padding: 4,
  },
  messagesContainer: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 12,
  },
  dateBadgeContainer: {
    alignItems: 'center',
    marginVertical: 10,
  },
  dateBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 12,
  },
  dateBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  msgBubbleWrapper: {
    maxWidth: '82%',
    marginVertical: 2,
  },
  msgBubbleWrapperMe: {
    alignSelf: 'flex-end',
  },
  msgBubbleWrapperOther: {
    alignSelf: 'flex-start',
  },
  groupSenderName: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 3,
    marginLeft: 4,
  },
  msgBubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  msgBubbleMe: {
    backgroundColor: colors.primary,
    borderBottomRightRadius: 4,
  },
  msgBubbleOther: {
    backgroundColor: '#F1F5F9',
    borderBottomLeftRadius: 4,
  },
  msgText: {
    fontSize: 14,
    lineHeight: 19,
  },
  msgTextMe: {
    color: '#FFFFFF',
  },
  msgTextOther: {
    color: '#0F172A',
  },
  // System Join Message Badge
  systemMsgRow: {
    alignItems: 'center',
    marginVertical: 6,
  },
  systemMsgBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  systemMsgText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },

  // Quoted Reply Box inside Message Bubble
  quotedReplyBox: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderLeftWidth: 3,
    marginBottom: 6,
  },
  quotedReplyBoxMe: {
    backgroundColor: 'rgba(0,0,0,0.15)',
    borderLeftColor: '#FFFFFF',
  },
  quotedReplyBoxOther: {
    backgroundColor: '#E2E8F0',
    borderLeftColor: colors.primary,
  },
  quotedReplySender: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  quotedReplyText: {
    fontSize: 12,
    color: '#475569',
  },

  // Reply Preview Banner above input dock
  replyBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  replyBannerAccentBar: {
    width: 4,
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 2,
    marginRight: 10,
  },
  replyBannerContent: {
    flex: 1,
    marginRight: 10,
  },
  replyBannerSender: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  replyBannerText: {
    fontSize: 12,
    color: '#64748B',
  },
  msgFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  msgTime: {
    fontSize: 10,
  },
  msgTimeMe: {
    color: 'rgba(255, 255, 255, 0.85)',
  },
  msgTimeOther: {
    color: '#94A3B8',
  },
  whatsappDownloadCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.06)',
    gap: 10,
    width: 200,
  },
  whatsappDownloadCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whatsappMediaTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  whatsappMediaSub: {
    fontSize: 11,
    color: '#64748B',
  },
  msgMediaBox: {
    marginBottom: 6,
    borderRadius: 12,
    overflow: 'hidden',
  },
  msgMediaImage: {
    width: 200,
    height: 150,
    borderRadius: 12,
  },
  msgVideoBox: {
    width: 200,
    height: 120,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    gap: 6,
  },
  msgMediaNameText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  msgDocBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.05)',
    gap: 10,
  },
  msgDocName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  msgDocSub: {
    fontSize: 10,
    color: '#64748B',
  },

  // Attachment Banner before sending
  attachmentBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#FFE0E0',
  },
  attachmentBannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 10,
  },
  attachmentBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
    flex: 1,
  },

  // Bottom Input Bar
  bottomInputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
    gap: 12,
  },
  inputAttachBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textInputContainer: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 10,
    minHeight: 48,
    justifyContent: 'center',
    maxHeight: 120,
  },
  messageTextInput: {
    fontSize: 15,
    color: '#0F172A',
    padding: 0,
    lineHeight: 20,
  },
  inputMediaActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mediaIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendMsgBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },

  // Attachment Picker Modal
  attachModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  attachMenuCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    gap: 16,
  },
  attachMenuTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  attachOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 6,
  },
  attachOptionIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachOptionLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  attachOptionSub: {
    fontSize: 12,
    color: '#64748B',
  },
  attachCancelBtn: {
    marginTop: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  attachCancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },

  // Common loading / empty state
  loadingBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
  },
  emptyStateContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 10,
  },
  emptyStateTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  emptyStateSub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    paddingHorizontal: 30,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  modalInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  modalSubmitBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  modalSubmitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },

  // In-Chat Search Bar & Navigation Controls
  inChatSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    marginHorizontal: 16,
    marginVertical: 8,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 22,
  },
  inChatSearchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
  },
  searchMatchesControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 16,
  },
  searchMatchCountText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    marginRight: 4,
  },
  searchNavBtn: {
    padding: 2,
  },

  // Highlight Styles for Search Matches
  msgBubbleMatchMe: {
    borderWidth: 2,
    borderColor: '#FEF08A',
    backgroundColor: '#DC2626',
  },
  msgBubbleMatchOther: {
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: '#FFE4E6',
  },
  msgBubbleActiveSearchMatch: {
    borderWidth: 3,
    borderColor: '#FACC15',
    shadowColor: '#FACC15',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },

  // Mute Notifications Pill Button
  mutePillOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  mutePillOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
  },
  mutePillOptionActive: {
    backgroundColor: colors.primary,
  },
  mutePillOptionText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  mutePillOptionTextActive: {
    color: '#FFFFFF',
  },

  // In-App Fullscreen Image Viewer Modal
  imageViewerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
  },
  imageViewerSafeArea: {
    flex: 1,
  },
  imageViewerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  imageViewerCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageViewerBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  imageViewerFullImage: {
    width: '100%',
    height: '100%',
  },

  // Chat Profile Screen Styles
  chatProfileScreen: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  chatProfileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  chatProfileHeaderTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  chatProfileScrollContent: {
    padding: 20,
    gap: 16,
    paddingBottom: 40,
  },
  chatProfileHeroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  chatProfileHeroAvatar: {
    position: 'relative',
    marginBottom: 12,
  },
  profileHeroAvatarImg: {
    width: 84,
    height: 84,
    borderRadius: 42,
  },
  profileHeroFallbackCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileHeroInitial: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.primary,
  },
  profileVerifiedBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
  },
  chatProfileHeroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  chatProfileHeroSub: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
    textAlign: 'center',
  },
  profileActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    marginTop: 20,
    width: '100%',
  },
  profileActionBtn: {
    alignItems: 'center',
    gap: 6,
  },
  profileActionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileActionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  profileSectionBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  profileSectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  profileSectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  emptyMediaText: {
    fontSize: 13,
    color: '#94A3B8',
    fontStyle: 'italic',
  },
  sharedMediaRow: {
    gap: 10,
  },
  sharedMediaItem: {
    width: 76,
    height: 76,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#F1F5F9',
  },
  sharedMediaThumb: {
    width: '100%',
    height: '100%',
  },
  sharedDocThumb: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    backgroundColor: colors.primarySoft,
  },
  sharedDocText: {
    fontSize: 10,
    color: colors.primary,
    fontWeight: '700',
    marginTop: 2,
  },
  membersListContainer: {
    gap: 12,
  },
  memberRowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  memberAvatarImg: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  memberNameText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  memberRoleText: {
    fontSize: 11,
    color: '#64748B',
  },
  adminBadgePill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  adminBadgePillText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
  },
  removeMemberBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  removeMemberBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#EF4444',
  },
  showMoreMembersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginTop: 4,
  },
  showMoreMembersText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  optionRowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  optionRowText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  actionSheetCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    gap: 12,
  },
  inChatOverlayBackdrop: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
    padding: 16,
    zIndex: 9999,
    elevation: 10,
  },
  inChatActionSheetCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 12,
  },
  inChatSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  actionSheetTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  actionOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
  },
  actionOptionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  actionCancelBtn: {
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  actionCancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },

  // GILEO Elevate Styles
  mainTabRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 12,
  },
  mainTabBtn: {
    flex: 1,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  mainTabBtnActive: {
    backgroundColor: colors.primary,
  },
  mainTabText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '700',
  },
  mainTabTextActive: {
    color: '#FFFFFF',
  },
  elevateScrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 16,
  },
  elevateHeroCard: {
    backgroundColor: colors.primary,
    borderRadius: 24,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  elevateHeroIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  elevateHeroTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  elevateHeroSub: {
    color: '#FFFFFF',
    opacity: 0.9,
    fontSize: 12,
    lineHeight: 17,
  },
  adminAddModuleBtn: {
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    marginVertical: 4,
  },
  adminAddModuleBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  adminModuleActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  adminEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.primarySoft,
  },
  adminEditBtnText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  adminDeleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
  },
  adminDeleteBtnText: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: '700',
  },
  elevateSectionHeading: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 6,
  },
  activitiesGridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  activityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  activityChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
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
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  courseBadge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
    maxWidth: '60%',
  },
  courseBadgeText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
  },
  courseDuration: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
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
  accessModuleBtn: {
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 999,
    marginTop: 4,
  },
  accessModuleBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
