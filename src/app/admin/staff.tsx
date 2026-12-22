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
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal: Create Staff / Appoint Manager
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [selectedTargetUserId, setSelectedTargetUserId] = useState('');
  const [department, setDepartment] = useState('Operations');
  const [jobTitle, setJobTitle] = useState('Operations Officer');
  const [isManager, setIsManager] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal: Manage Existing Staff Member (Edit, Upgrade, Downgrade, Remove)
  const [selectedManageStaff, setSelectedManageStaff] = useState<StaffItem | null>(null);
  const [editDept, setEditDept] = useState('');
  const [editJobTitle, setEditJobTitle] = useState('');
  const [editIsManager, setEditIsManager] = useState(false);
  const [isUpdatingRole, setIsUpdatingRole] = useState(false);

  const fetchStaffData = async () => {
    try {
      const res = await apiRequest<any>('/admin/dashboard').catch(() => null);
      if (res && Array.isArray(res.users)) {
        setAllUsers(res.users);
        const filtered = res.users.filter((u: any) => u.isStaff || u.isManager);
        setStaffList(filtered);
        if (res.users.length > 0 && !selectedTargetUserId) {
          setSelectedTargetUserId(res.users[0].id);
        }
      }
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void fetchStaffData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchStaffData();
  };

  const searchFilteredUsers = allUsers.filter((u) => {
    if (!userSearchQuery.trim()) return true;
    const q = userSearchQuery.toLowerCase().trim();
    return (
      u.displayName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.phoneNumber || '').toLowerCase().includes(q)
    );
  });

  const handleCreateStaff = async () => {
    if (!selectedTargetUserId) {
      Alert.alert('Required Fields', 'Please select a registered user account.');
      return;
    }

    if (!department.trim() || !jobTitle.trim()) {
      Alert.alert('Required Fields', 'Please enter department and job title.');
      return;
    }

    setIsSubmitting(true);
    try {
      await apiRequest('/admin/staff/create', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId: selectedTargetUserId,
          department: department.trim(),
          jobTitle: jobTitle.trim(),
          isManager,
        }),
      });

      Alert.alert('Success', `Staff onboarding completed successfully.`);
      setShowCreateModal(false);
      void fetchStaffData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to appoint staff account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openManageStaffModal = (staff: StaffItem) => {
    setSelectedManageStaff(staff);
    setEditDept(staff.department || 'Operations');
    setEditJobTitle(staff.jobTitle || 'Operations Officer');
    setEditIsManager(Boolean(staff.isManager));
  };

  const handleUpdateStaffRole = async () => {
    if (!selectedManageStaff) return;
    setIsUpdatingRole(true);
    try {
      await apiRequest(`/admin/staff/${selectedManageStaff.id}/update-role`, {
        method: 'PATCH',
        body: JSON.stringify({
          department: editDept.trim(),
          jobTitle: editJobTitle.trim(),
          isManager: editIsManager,
          isStaff: true,
        }),
      });

      Alert.alert('Staff Profile Updated', 'Staff member details and management role updated.');
      setSelectedManageStaff(null);
      void fetchStaffData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not update staff member.');
    } finally {
      setIsUpdatingRole(false);
    }
  };

  const handleRevokeStaffRole = async () => {
    if (!selectedManageStaff) return;
    Alert.alert(
      'Confirm Revoke Staff Role',
      `Are you sure you want to remove staff privileges from ${selectedManageStaff.displayName}? They will revert to a standard user account.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove Staff Privileges',
          style: 'destructive',
          onPress: async () => {
            setIsUpdatingRole(true);
            try {
              await apiRequest(`/admin/staff/${selectedManageStaff.id}/update-role`, {
                method: 'PATCH',
                body: JSON.stringify({ isStaff: false, isManager: false }),
              });

              Alert.alert('Staff Privileges Removed', 'Staff access has been revoked for this account.');
              setSelectedManageStaff(null);
              void fetchStaffData();
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Failed to remove staff privileges.');
            } finally {
              setIsUpdatingRole(false);
            }
          },
        },
      ],
    );
  };

  const renderToggleSwitch = (isOn: boolean, onPress: () => void) => (
    <Pressable
      style={[styles.switchTrack, isOn ? styles.switchTrackOn : styles.switchTrackOff]}
      onPress={onPress}
    >
      <View style={[styles.switchThumb, isOn ? styles.switchThumbOn : styles.switchThumbOff]} />
    </Pressable>
  );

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
          <Text style={styles.createStaffHeroBtnText}>Create Staff or Appoint Manager</Text>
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
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.userNameText}>{s.displayName}</Text>
                    <Text style={styles.userEmailText}>{s.jobTitle || 'Staff Officer'} • {s.department || 'Operations'}</Text>
                  </View>
                  <TouchableOpacity style={styles.manageBtn} onPress={() => openManageStaffModal(s)}>
                    <Ionicons name="settings-outline" size={15} color={colors.primary} />
                    <Text style={styles.manageBtnText}>Manage</Text>
                  </TouchableOpacity>
                </View>

                {/* Role Badges */}
                <View style={styles.badgesRow}>
                  <Text style={styles.roleTagPill}>DEPT: {s.department || 'Operations'}</Text>
                  {s.isManager ? (
                    <Text style={[styles.roleTagPill, { backgroundColor: '#FEF3C7', color: '#D97706' }]}>
                      Manager / Dept Head
                    </Text>
                  ) : (
                    <Text style={[styles.roleTagPill, { backgroundColor: '#F3E8FF', color: '#9333EA' }]}>
                      Internal Staff
                    </Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Modal: Onboard Existing Registered User as Staff or Appoint Manager */}
      <Modal visible={showCreateModal} transparent animationType="slide" onRequestClose={() => setShowCreateModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setShowCreateModal(false)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Appoint Staff or Department Manager</Text>
              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
              <Text style={styles.inputLabel}>Select Registered User Account ({allUsers.length} Available) *</Text>

              {/* Live Search Filter Input */}
              <View style={styles.userSearchBox}>
                <Ionicons name="search-outline" size={16} color="#64748B" />
                <TextInput
                  value={userSearchQuery}
                  onChangeText={setUserSearchQuery}
                  placeholder="Type to filter users by name or email..."
                  placeholderTextColor="#94A3B8"
                  style={styles.userSearchInput}
                />
                {userSearchQuery.length > 0 && (
                  <Pressable onPress={() => setUserSearchQuery('')} hitSlop={8}>
                    <Ionicons name="close-circle" size={16} color="#64748B" />
                  </Pressable>
                )}
              </View>

              {/* User Radio Selection List */}
              <View style={{ maxHeight: 200, marginTop: 2 }}>
                <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: 200 }}>
                  <View style={{ gap: 8 }}>
                    {searchFilteredUsers.length === 0 ? (
                      <Text style={{ fontSize: 12, color: '#64748B', fontStyle: 'italic', paddingVertical: 10, textAlign: 'center' }}>
                        No registered users found matching "{userSearchQuery}".
                      </Text>
                    ) : (
                      searchFilteredUsers.map((u) => {
                        const isSelected = selectedTargetUserId === u.id;
                        return (
                          <TouchableOpacity
                            key={u.id}
                            style={[styles.userOptionCard, isSelected && styles.userOptionCardActive]}
                            onPress={() => setSelectedTargetUserId(u.id)}
                            activeOpacity={0.7}
                          >
                            <Ionicons
                              name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                              size={20}
                              color={isSelected ? colors.primary : '#CBD5E1'}
                            />
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.userOptionName, isSelected && { color: colors.primary }]}>
                                {u.displayName}
                              </Text>
                              <Text style={styles.userOptionEmail}>{u.email}</Text>
                            </View>
                            {isSelected && (
                              <View style={styles.selectedCheckBadge}>
                                <Text style={styles.selectedCheckBadgeText}>SELECTED</Text>
                              </View>
                            )}
                          </TouchableOpacity>
                        );
                      })
                    )}
                  </View>
                </ScrollView>
              </View>

              <Text style={styles.inputLabel}>Assigned Department *</Text>
              <TextInput
                value={department}
                onChangeText={setDepartment}
                placeholder="Operations, Healthcare Coordination, Finance, HR..."
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Job Title *</Text>
              <TextInput
                value={jobTitle}
                onChangeText={setJobTitle}
                placeholder="Clinical Coordinator / Operations Officer"
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              {/* Appoint Manager Toggle Switch */}
              <View style={styles.toggleRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.toggleLabel}>Appoint as Department Head / Manager</Text>
                  <Text style={styles.toggleSub}>Grants department management & approval authority</Text>
                </View>
                {renderToggleSwitch(isManager, () => setIsManager(!isManager))}
              </View>

              <TouchableOpacity
                style={[styles.submitActionBtn, isSubmitting && { opacity: 0.7 }]}
                onPress={handleCreateStaff}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitActionBtnText}>Appoint & Onboard Staff</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal: Edit Staff Member, Upgrade/Downgrade Manager Role, or Revoke Staff Access */}
      <Modal visible={Boolean(selectedManageStaff)} transparent animationType="slide" onRequestClose={() => setSelectedManageStaff(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setSelectedManageStaff(null)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Manage Staff Profile & Role</Text>
              <TouchableOpacity onPress={() => setSelectedManageStaff(null)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
              <Text style={styles.userOptionName}>{selectedManageStaff?.displayName}</Text>
              <Text style={styles.userOptionEmail}>{selectedManageStaff?.email}</Text>

              <Text style={styles.inputLabel}>Assigned Department *</Text>
              <TextInput
                value={editDept}
                onChangeText={setEditDept}
                placeholder="Operations, Healthcare Coordination, Finance..."
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Job Title *</Text>
              <TextInput
                value={editJobTitle}
                onChangeText={setEditJobTitle}
                placeholder="Clinical Coordinator / Operations Officer"
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              {/* Upgrade/Downgrade Manager Role Toggle Switch */}
              <View style={styles.toggleRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.toggleLabel}>
                    {editIsManager ? 'Department Head / Manager (Upgraded)' : 'Appoint as Department Head / Manager'}
                  </Text>
                  <Text style={styles.toggleSub}>
                    {editIsManager ? 'Grants manager approval & supervisory authority' : 'Upgrade to department manager'}
                  </Text>
                </View>
                {renderToggleSwitch(editIsManager, () => setEditIsManager(!editIsManager))}
              </View>

              <TouchableOpacity
                style={[styles.submitActionBtn, isUpdatingRole && { opacity: 0.7 }]}
                onPress={handleUpdateStaffRole}
                disabled={isUpdatingRole}
              >
                {isUpdatingRole ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitActionBtnText}>Save Staff & Role Changes</Text>
                )}
              </TouchableOpacity>

              {/* Remove Staff Access Completely Button */}
              <TouchableOpacity
                style={styles.revokeStaffBtn}
                onPress={handleRevokeStaffRole}
                disabled={isUpdatingRole}
              >
                <Ionicons name="person-remove-outline" size={16} color="#EF4444" />
                <Text style={styles.revokeStaffBtnText}>Remove Staff Privileges Completely</Text>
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
    paddingHorizontal: 18,
    borderRadius: 24,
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
  emptyBox: { paddingVertical: 40, alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E2E8F0' },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  userCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, gap: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  userCardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  userNameText: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  userEmailText: { fontSize: 12, color: '#64748B' },
  manageBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: colors.primarySoft },
  manageBtnText: { fontSize: 11, fontWeight: '700', color: colors.primary },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  roleTagPill: { fontSize: 10, fontWeight: '800', color: colors.primary, backgroundColor: colors.primarySoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  revokeStaffBtn: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 24,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  revokeStaffBtnText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '800',
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%', gap: 14 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  inputLabel: { fontSize: 12, fontWeight: '700', color: '#334155' },
  modalInput: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 11, fontSize: 13, color: '#0F172A' },
  userSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    paddingHorizontal: 12,
    height: 40,
    gap: 6,
  },
  userSearchInput: {
    flex: 1,
    fontSize: 12,
    color: '#0F172A',
  },
  userOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 10,
  },
  userOptionCardActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  selectedCheckBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  selectedCheckBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  userOptionName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  userOptionEmail: {
    fontSize: 11,
    color: '#64748B',
  },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, gap: 10 },
  toggleLabel: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  toggleSub: { fontSize: 11, color: '#64748B' },
  switchTrack: {
    width: 48,
    height: 28,
    borderRadius: 14,
    padding: 2,
    justifyContent: 'center',
  },
  switchTrackOn: {
    backgroundColor: colors.primary,
  },
  switchTrackOff: {
    backgroundColor: '#CBD5E1',
  },
  switchThumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  switchThumbOn: {
    alignSelf: 'flex-end',
  },
  switchThumbOff: {
    alignSelf: 'flex-start',
  },
  submitActionBtn: { backgroundColor: colors.primary, paddingVertical: 14, borderRadius: 24, alignItems: 'center', marginTop: 8 },
  submitActionBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
