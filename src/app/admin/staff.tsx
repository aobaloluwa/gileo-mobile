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
import { colors } from '../../theme/colors';

type StaffItem = {
  id: string;
  displayName: string;
  email: string;
  department?: string | null;
  jobTitle?: string | null;
  isManager: boolean;
};

export default function StaffManagementScreen() {
  const [staffList, setStaffList] = useState<StaffItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal: Create Staff / Appoint Manager
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [department, setDepartment] = useState('Operations');
  const [jobTitle, setJobTitle] = useState('Operations Officer');
  const [isManager, setIsManager] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchStaff = async () => {
    try {
      const res = await apiRequest<any>('/admin/dashboard').catch(() => null);
      if (res && Array.isArray(res.users)) {
        const filtered = res.users.filter((u: any) => u.isStaff || u.isManager);
        setStaffList(filtered);
      }
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void fetchStaff();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchStaff();
  };

  const handleCreateStaff = async () => {
    if (!email.trim() || !displayName.trim()) {
      Alert.alert('Required Fields', 'Please enter email and full name.');
      return;
    }

    setIsSubmitting(true);
    try {
      await apiRequest('/admin/staff/create', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          displayName: displayName.trim(),
          department: department.trim(),
          jobTitle: jobTitle.trim(),
          isManager,
        }),
      });

      Alert.alert('Success', `Staff account created/upgraded for ${email}.`);
      setShowCreateModal(false);
      setEmail('');
      setDisplayName('');
      void fetchStaff();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to create staff account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity style={styles.backBtnCircle} onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="chevron-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Staff & Manager Control</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <Text style={styles.pageSubHeading}>
          Onboard staff, appoint department managers, assign responsibilities & oversee internal operations.
        </Text>

        {/* 100% Responsive Full-Width Action Button */}
        <TouchableOpacity
          style={styles.createStaffHeroBtn}
          onPress={() => setShowCreateModal(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="add-circle" size={20} color="#FFFFFF" />
          <Text style={styles.createStaffHeroBtnText}>+ Create Staff or Appoint Manager</Text>
        </TouchableOpacity>

        {isLoading ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Fetching staff directory...</Text>
          </View>
        ) : staffList.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="briefcase-outline" size={40} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No staff members onboarded yet</Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {staffList.map((s) => (
              <View key={s.id} style={styles.userCard}>
                <View style={styles.userCardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.userNameText}>{s.displayName}</Text>
                    <Text style={styles.userEmailText}>{s.jobTitle || 'Staff Member'} • {s.department || 'Operations'}</Text>
                  </View>
                  {s.isManager ? (
                    <Text style={[styles.roleTagPill, { backgroundColor: '#FEF3C7', color: '#D97706' }]}>Manager / Dept Head</Text>
                  ) : (
                    <Text style={[styles.roleTagPill, { backgroundColor: '#F3E8FF', color: '#9333EA' }]}>Internal Staff</Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Modal: Create Staff Account */}
      <Modal visible={showCreateModal} transparent animationType="slide" onRequestClose={() => setShowCreateModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setShowCreateModal(false)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Staff / Appoint Manager</Text>
              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
              <Text style={styles.inputLabel}>Staff Email *</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="staff@gileomedicals.com"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Full Name *</Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Full Name"
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Assigned Department</Text>
              <TextInput
                value={department}
                onChangeText={setDepartment}
                placeholder="Operations, Healthcare Coordination, Finance, HR..."
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Job Title</Text>
              <TextInput
                value={jobTitle}
                onChangeText={setJobTitle}
                placeholder="Clinical Coordinator / Operations Officer"
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Appoint as Department Head / Manager</Text>
                <TouchableOpacity
                  style={[styles.toggleBtn, isManager && styles.toggleBtnActive]}
                  onPress={() => setIsManager(!isManager)}
                >
                  <Text style={styles.toggleBtnText}>{isManager ? 'YES' : 'NO'}</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.submitActionBtn, isSubmitting && { opacity: 0.7 }]}
                onPress={handleCreateStaff}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitActionBtnText}>Create / Upgrade Account</Text>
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
  createStaffHeroBtn: {
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    marginBottom: 4,
  },
  createStaffHeroBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 40 },
  pageSubHeading: { fontSize: 12, color: '#64748B', marginBottom: 4 },
  centerLoading: { paddingVertical: 40, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, color: '#64748B' },
  emptyBox: { paddingVertical: 40, alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  userCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16, gap: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  userCardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  userNameText: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  userEmailText: { fontSize: 12, color: '#64748B' },
  roleTagPill: { fontSize: 10, fontWeight: '800', color: colors.primary, backgroundColor: colors.primarySoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%', gap: 14 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  inputLabel: { fontSize: 12, fontWeight: '700', color: '#334155' },
  modalInput: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 13, color: '#0F172A' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  toggleLabel: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  toggleBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: '#F1F5F9' },
  toggleBtnActive: { backgroundColor: colors.primary },
  toggleBtnText: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
  submitActionBtn: { backgroundColor: colors.primary, paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 8 },
  submitActionBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
