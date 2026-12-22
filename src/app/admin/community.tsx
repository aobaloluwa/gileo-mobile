import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiRequest } from '../../services/api';
import { colors, formatKobo } from '../../theme/colors';

type ConversationItem = {
  id: string;
  title: string;
  isGroup: boolean;
  createdAt: string;
  _count?: {
    members: number;
    messages: number;
  };
};

type ElevateModuleItem = {
  id: string;
  slug?: string;
  title: string;
  category?: string | null;
  description: string;
  priceKobo: number;
  cpdHours?: number | null;
  status?: string | null;
};

export default function AdminCommunityManagementScreen() {
  const [activeSection, setActiveSection] = useState<'COMMUNITY' | 'ELEVATE'>('COMMUNITY');

  // Data State
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [elevateModules, setElevateModules] = useState<ElevateModuleItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Search Filters State
  const [communitySearchQuery, setCommunitySearchQuery] = useState('');
  const [elevateSearchQuery, setElevateSearchQuery] = useState('');

  // Modal State: Create Official Community Channel
  const [showCreateChannelModal, setShowCreateChannelModal] = useState(false);
  const [channelTitle, setChannelTitle] = useState('');
  const [isCreatingChannel, setIsCreatingChannel] = useState(false);

  // Modal State: Create/Edit Elevate CPD Module
  const [editingModule, setEditingModule] = useState<ElevateModuleItem | null>(null);
  const [isNewModule, setIsNewModule] = useState(false);
  const [moduleTitle, setModuleTitle] = useState('');
  const [moduleCategory, setModuleCategory] = useState('Clinical Practice');
  const [modulePriceNaira, setModulePriceNaira] = useState('15000');
  const [moduleCpdHours, setModuleCpdHours] = useState('5');
  const [moduleDesc, setModuleDesc] = useState('');
  const [moduleStatus, setModuleStatus] = useState('PUBLISHED');
  const [isSavingModule, setIsSavingModule] = useState(false);

  const fetchAdminCommunityData = async () => {
    try {
      const [execRes, convsRes, elevateRes] = await Promise.allSettled([
        apiRequest<any>('/admin/dashboard'),
        apiRequest<any[]>('/community/conversations'),
        apiRequest<any[]>('/community/elevate'),
      ]);

      if (convsRes.status === 'fulfilled' && Array.isArray(convsRes.value)) {
        setConversations(convsRes.value);
      } else if (execRes.status === 'fulfilled' && execRes.value?.community?.conversations) {
        setConversations(execRes.value.community.conversations);
      }

      if (elevateRes.status === 'fulfilled' && Array.isArray(elevateRes.value)) {
        setElevateModules(elevateRes.value);
      } else if (execRes.status === 'fulfilled' && execRes.value?.community?.elevateModules) {
        setElevateModules(execRes.value.community.elevateModules);
      }
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void fetchAdminCommunityData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchAdminCommunityData();
  };

  const handleCreateOfficialChannel = async () => {
    if (!channelTitle.trim()) {
      Alert.alert('Required Title', 'Please enter official channel/group title.');
      return;
    }

    setIsCreatingChannel(true);
    try {
      await apiRequest('/community/conversations', {
        method: 'POST',
        body: JSON.stringify({
          title: channelTitle.trim(),
          isGroup: true,
          memberUserIds: [],
        }),
      });

      Alert.alert('Channel Created', 'New official community channel created successfully.');
      setShowCreateChannelModal(false);
      setChannelTitle('');
      void fetchAdminCommunityData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to create channel.');
    } finally {
      setIsCreatingChannel(false);
    }
  };

  const openNewModuleModal = () => {
    setIsNewModule(true);
    setEditingModule({
      id: '',
      title: '',
      description: '',
      priceKobo: 1500000,
      cpdHours: 5,
      status: 'PUBLISHED',
    });
    setModuleTitle('');
    setModuleCategory('Clinical Practice');
    setModulePriceNaira('15000');
    setModuleCpdHours('5');
    setModuleDesc('');
    setModuleStatus('PUBLISHED');
  };

  const openEditModuleModal = (mod: ElevateModuleItem) => {
    setIsNewModule(false);
    setEditingModule(mod);
    setModuleTitle(mod.title);
    setModuleCategory(mod.category || 'Clinical Practice');
    setModulePriceNaira(Math.round((mod.priceKobo || 0) / 100).toString());
    setModuleCpdHours((mod.cpdHours ?? 5).toString());
    setModuleDesc(mod.description || '');
    setModuleStatus(mod.status || 'PUBLISHED');
  };

  const handleSaveElevateModule = async () => {
    if (!moduleTitle.trim() || !modulePriceNaira.trim()) {
      Alert.alert('Required Fields', 'Please enter course title and price.');
      return;
    }

    setIsSavingModule(true);
    try {
      const priceNum = parseFloat(modulePriceNaira) || 0;
      const priceKobo = Math.round(priceNum * 100);
      const cpdNum = parseInt(moduleCpdHours, 10) || 5;

      const body = {
        title: moduleTitle.trim(),
        category: moduleCategory.trim(),
        priceKobo,
        priceLabel: `₦${priceNum.toLocaleString()}`,
        cpdHours: cpdNum,
        description: moduleDesc.trim() || 'Accredited GILEO Elevate CPD Nursing Program.',
        status: moduleStatus,
      };

      if (isNewModule) {
        await apiRequest('/community/elevate', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        Alert.alert('CPD Course Created', 'New Elevate CPD program published successfully.');
      } else {
        await apiRequest(`/community/elevate/${editingModule?.id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
        Alert.alert('CPD Course Updated', 'Elevate CPD program details updated.');
      }

      setEditingModule(null);
      void fetchAdminCommunityData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not save Elevate course.');
    } finally {
      setIsSavingModule(false);
    }
  };

  const handleDeleteElevateModule = async (moduleId: string) => {
    Alert.alert('Confirm Delete', 'Are you sure you want to delete this Elevate CPD program?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete Course',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiRequest(`/community/elevate/${moduleId}`, { method: 'DELETE' });
            Alert.alert('Deleted', 'Elevate CPD course deleted.');
            void fetchAdminCommunityData();
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Failed to delete course.');
          }
        },
      },
    ]);
  };

  const filteredConversations = conversations.filter((c) => {
    if (!communitySearchQuery.trim()) return true;
    const q = communitySearchQuery.toLowerCase().trim();
    return c.title.toLowerCase().includes(q);
  });

  const filteredElevateModules = elevateModules.filter((m) => {
    if (!elevateSearchQuery.trim()) return true;
    const q = elevateSearchQuery.toLowerCase().trim();
    return (
      m.title.toLowerCase().includes(q) ||
      (m.category || '').toLowerCase().includes(q) ||
      m.description.toLowerCase().includes(q)
    );
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Page Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity style={styles.backBtnCircle} onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="chevron-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Community & Elevate Hub</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Section Switcher Pills - 100% Responsive & Vector Icons */}
        <View style={styles.sectionPillsRow}>
          <TouchableOpacity
            style={[styles.sectionPillBtn, activeSection === 'COMMUNITY' && styles.sectionPillBtnActive]}
            onPress={() => setActiveSection('COMMUNITY')}
            activeOpacity={0.8}
          >
            <Ionicons name="chatbubbles" size={17} color={activeSection === 'COMMUNITY' ? '#FFFFFF' : colors.primary} />
            <Text
              style={[styles.sectionPillText, activeSection === 'COMMUNITY' && styles.sectionPillTextActive]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              Nurses Community ({conversations.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.sectionPillBtn, activeSection === 'ELEVATE' && styles.sectionPillBtnActive]}
            onPress={() => setActiveSection('ELEVATE')}
            activeOpacity={0.8}
          >
            <Ionicons name="school" size={17} color={activeSection === 'ELEVATE' ? '#FFFFFF' : colors.primary} />
            <Text
              style={[styles.sectionPillText, activeSection === 'ELEVATE' && styles.sectionPillTextActive]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              Elevate CPD ({elevateModules.length})
            </Text>
          </TouchableOpacity>
        </View>

        {isLoading ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading Community & Elevate Hub...</Text>
          </View>
        ) : activeSection === 'COMMUNITY' ? (
          /* SECTION 1: NURSES COMMUNITY CHANNELS & MODERATION */
          <View style={{ gap: 14 }}>
            <View style={styles.sectionHeaderBetween}>
              <View>
                <Text style={styles.sectionHeading}>Official Community Channels & Moderation</Text>
                <Text style={styles.pageSubHeading}>Manage GILEO Nurses Community channels, member discussions & groups.</Text>
              </View>

              <TouchableOpacity style={styles.heroActionBtn} onPress={() => setShowCreateChannelModal(true)} activeOpacity={0.8}>
                <Ionicons name="add-circle" size={18} color="#FFFFFF" />
                <Text style={styles.heroActionBtnText}>Create Official Channel</Text>
              </TouchableOpacity>
            </View>

            {/* Live Channel Search Input */}
            <View style={styles.searchBox}>
              <Ionicons name="search-outline" size={16} color="#64748B" />
              <TextInput
                value={communitySearchQuery}
                onChangeText={setCommunitySearchQuery}
                placeholder="Search community channels or groups..."
                placeholderTextColor="#94A3B8"
                style={styles.searchInput}
              />
              {communitySearchQuery.length > 0 && (
                <Pressable onPress={() => setCommunitySearchQuery('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={16} color="#64748B" />
                </Pressable>
              )}
            </View>

            {filteredConversations.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="chatbubbles-outline" size={40} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>No matching community channels</Text>
              </View>
            ) : (
              filteredConversations.map((conv) => (
                <View key={conv.id} style={styles.card}>
                  <View style={styles.cardHeaderRow}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={styles.cardTitleText}>{conv.title}</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Ionicons name="people-outline" size={14} color="#64748B" />
                          <Text style={styles.cardSubText}>{conv._count?.members || 1} Members</Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Ionicons name="chatbubbles-outline" size={14} color="#64748B" />
                          <Text style={styles.cardSubText}>{conv._count?.messages || 0} Messages</Text>
                        </View>
                      </View>
                    </View>
                    <View style={styles.groupBadge}>
                      <Text style={styles.groupBadgeText}>OFFICIAL</Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={styles.openChatBtn}
                    onPress={() => router.push('/(tabs)/community')}
                  >
                    <Ionicons name="chatbubble-ellipses-outline" size={16} color={colors.primary} />
                    <Text style={styles.openChatBtnText}>Open Channel & Moderate Chat</Text>
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>
        ) : (
          /* SECTION 2: GILEO ELEVATE CPD PROGRAMS & COURSES */
          <View style={{ gap: 14 }}>
            <View style={styles.sectionHeaderBetween}>
              <View>
                <Text style={styles.sectionHeading}>GILEO Elevate CPD Programs</Text>
                <Text style={styles.pageSubHeading}>Publish accredited nursing courses, manage pricing & CPD credits.</Text>
              </View>

              <TouchableOpacity style={styles.heroActionBtn} onPress={openNewModuleModal} activeOpacity={0.8}>
                <Ionicons name="add-circle" size={18} color="#FFFFFF" />
                <Text style={styles.heroActionBtnText}>Add CPD Course</Text>
              </TouchableOpacity>
            </View>

            {/* Live Elevate Search Input */}
            <View style={styles.searchBox}>
              <Ionicons name="search-outline" size={16} color="#64748B" />
              <TextInput
                value={elevateSearchQuery}
                onChangeText={setElevateSearchQuery}
                placeholder="Search CPD programs by title or category..."
                placeholderTextColor="#94A3B8"
                style={styles.searchInput}
              />
              {elevateSearchQuery.length > 0 && (
                <Pressable onPress={() => setElevateSearchQuery('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={16} color="#64748B" />
                </Pressable>
              )}
            </View>

            {filteredElevateModules.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="school-outline" size={40} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>No matching Elevate CPD programs</Text>
              </View>
            ) : (
              filteredElevateModules.map((mod) => (
                <View key={mod.id} style={styles.card}>
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.categoryPill}>
                      <Text style={styles.categoryPillText}>{mod.category || 'Clinical Practice'}</Text>
                    </View>

                    <View style={styles.cpdBadge}>
                      <Text style={styles.cpdBadgeText}>{mod.cpdHours || 5} CPD Hours</Text>
                    </View>
                  </View>

                  <Text style={styles.cardTitleText}>{mod.title}</Text>
                  <Text style={styles.priceTagText}>{formatKobo(mod.priceKobo)}</Text>
                  <Text style={styles.cardDescText}>{mod.description}</Text>

                  {/* Actions */}
                  <View style={styles.cardActionsRow}>
                    <TouchableOpacity style={styles.editBtn} onPress={() => openEditModuleModal(mod)}>
                      <Ionicons name="create-outline" size={16} color={colors.primary} />
                      <Text style={styles.editBtnText}>Edit Course & Price</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDeleteElevateModule(mod.id)}>
                      <Ionicons name="trash-outline" size={16} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>

      {/* MODAL: Create Official Channel */}
      <Modal visible={showCreateChannelModal} transparent animationType="slide" onRequestClose={() => setShowCreateChannelModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setShowCreateChannelModal(false)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Official Community Channel</Text>
              <TouchableOpacity onPress={() => setShowCreateChannelModal(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
              <Text style={styles.inputLabel}>Channel Title *</Text>
              <TextInput
                value={channelTitle}
                onChangeText={setChannelTitle}
                placeholder="e.g. Lagos Critical Care Nurses Network"
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              <TouchableOpacity
                style={[styles.submitActionBtn, isCreatingChannel && { opacity: 0.7 }]}
                onPress={handleCreateOfficialChannel}
                disabled={isCreatingChannel}
              >
                {isCreatingChannel ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitActionBtnText}>Publish Official Channel</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL: Create/Edit Elevate CPD Module */}
      <Modal visible={Boolean(editingModule)} transparent animationType="slide" onRequestClose={() => setEditingModule(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setEditingModule(null)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{isNewModule ? 'Create Elevate CPD Course' : 'Edit Elevate CPD Course'}</Text>
              <TouchableOpacity onPress={() => setEditingModule(null)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
              <Text style={styles.inputLabel}>Course Title *</Text>
              <TextInput
                value={moduleTitle}
                onChangeText={setModuleTitle}
                placeholder="e.g. Advanced Acute Cardiac Care & ECG Interpretation"
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>CPD Specialty Category *</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {['Clinical Practice', 'Maternal & Neonatal Care', 'ICU & Critical Care', 'Emergency Medicine', 'Nurse Leadership'].map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.chipPill, moduleCategory === cat && styles.chipPillActive]}
                    onPress={() => setModuleCategory(cat)}
                  >
                    <Text style={[styles.chipPillText, moduleCategory === cat && styles.chipPillTextActive]}>{cat}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Course Price (₦ Naira) *</Text>
              <TextInput
                value={modulePriceNaira}
                onChangeText={setModulePriceNaira}
                placeholder="e.g. 15000"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Accredited CPD Hours *</Text>
              <TextInput
                value={moduleCpdHours}
                onChangeText={setModuleCpdHours}
                placeholder="e.g. 5"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Course Description</Text>
              <TextInput
                value={moduleDesc}
                onChangeText={setModuleDesc}
                placeholder="Detailed curriculum, learning objectives, certification..."
                placeholderTextColor="#94A3B8"
                style={[styles.modalInput, { height: 80 }]}
                multiline
              />

              <TouchableOpacity
                style={[styles.submitActionBtn, isSavingModule && { opacity: 0.7 }]}
                onPress={handleSaveElevateModule}
                disabled={isSavingModule}
              >
                {isSavingModule ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitActionBtnText}>Publish Elevate CPD Course</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  headerBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  backBtnCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 40 },
  pageSubHeading: { fontSize: 12, color: '#64748B', marginBottom: 2 },
  sectionPillsRow: { flexDirection: 'row', gap: 10, marginBottom: 6 },
  sectionPillBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  sectionPillBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  sectionPillText: { fontSize: 13, fontWeight: '800', color: '#334155', flexShrink: 1 },
  sectionPillTextActive: { color: '#FFFFFF' },
  sectionHeading: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  sectionHeaderBetween: { gap: 8 },
  heroActionBtn: { backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 13, paddingHorizontal: 16, borderRadius: 24 },
  heroActionBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 20, paddingHorizontal: 14, height: 44, gap: 8 },
  searchInput: { flex: 1, fontSize: 12, color: '#0F172A' },
  centerLoading: { paddingVertical: 40, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, color: '#64748B' },
  emptyBox: { paddingVertical: 40, alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 20 },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginTop: 8 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, gap: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitleText: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  cardSubText: { fontSize: 12, color: '#64748B' },
  cardDescText: { fontSize: 12, color: '#475569', lineHeight: 17 },
  priceTagText: { fontSize: 15, fontWeight: '800', color: colors.primary },
  categoryPill: { backgroundColor: colors.primarySoft, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  categoryPillText: { fontSize: 11, fontWeight: '800', color: colors.primary },
  cpdBadge: { backgroundColor: '#DCFCE7', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  cpdBadgeText: { fontSize: 11, fontWeight: '800', color: '#16A34A' },
  groupBadge: { backgroundColor: '#DBEAFE', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  groupBadgeText: { fontSize: 10, fontWeight: '800', color: '#2563EB' },
  openChatBtn: { backgroundColor: colors.primarySoft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, borderRadius: 20, marginTop: 4 },
  openChatBtnText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  cardActionsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  editBtn: { flex: 1, backgroundColor: colors.primarySoft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 20 },
  editBtnText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  deleteBtn: { backgroundColor: '#FEF2F2', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 20 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%', gap: 14 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  inputLabel: { fontSize: 12, fontWeight: '700', color: '#334155' },
  modalInput: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, fontSize: 13, color: '#0F172A' },
  chipPill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#F1F5F9' },
  chipPillActive: { backgroundColor: colors.primary },
  chipPillText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  chipPillTextActive: { color: '#FFFFFF' },
  submitActionBtn: { backgroundColor: colors.primary, paddingVertical: 14, borderRadius: 24, alignItems: 'center', marginTop: 8 },
  submitActionBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
