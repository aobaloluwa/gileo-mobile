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

type UserItem = {
  id: string;
  displayName: string;
  email: string;
  phoneNumber?: string | null;
  role: string;
  status?: string | null;
  isVerifiedProfessional: boolean;
  isHealthcareProvider: boolean;
  isStaff: boolean;
  isManager: boolean;
  department?: string | null;
  jobTitle?: string | null;
  createdAt: string;
};

export default function UserManagementScreen() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserItem | null>(null);
  const [isToggling, setIsToggling] = useState(false);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [activeRoleFilter, setActiveRoleFilter] = useState<'ALL' | 'VERIFIED_PRO' | 'PROVIDER' | 'STAFF' | 'MANAGER' | 'ADMIN'>('ALL');

  const fetchUsers = async () => {
    try {
      const res = await apiRequest<any>('/admin/dashboard').catch(() => null);
      if (res && Array.isArray(res.users)) {
        setUsers(res.users);
      }
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void fetchUsers();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchUsers();
  };

  const handleToggleVerification = async (flag: 'isVerifiedProfessional' | 'isHealthcareProvider' | 'isStaff' | 'isManager', currentValue: boolean) => {
    if (!selectedUser) return;
    setIsToggling(true);

    const nextVal = !currentValue;
    setSelectedUser((prev) => (prev ? { ...prev, [flag]: nextVal } : null));

    try {
      await apiRequest('/admin/users/toggle-verification', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId: selectedUser.id,
          [flag]: nextVal,
        }),
      });

      void fetchUsers();
    } catch (err: any) {
      setSelectedUser((prev) => (prev ? { ...prev, [flag]: currentValue } : null));
      Alert.alert('Error', err?.message || 'Could not update verification status.');
    } finally {
      setIsToggling(false);
    }
  };

  const handleToggleAccountStatus = async () => {
    if (!selectedUser) return;
    setIsToggling(true);

    const nextStatus = selectedUser.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    setSelectedUser((prev) => (prev ? { ...prev, status: nextStatus } : null));

    try {
      await apiRequest<any>(`/admin/users/${selectedUser.id}/toggle-status`, { method: 'POST' });
      void fetchUsers();
    } catch (err: any) {
      const prevStatus = nextStatus === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
      setSelectedUser((prev) => (prev ? { ...prev, status: prevStatus } : null));
      Alert.alert('Error', err?.message || 'Failed to update account status.');
    } finally {
      setIsToggling(false);
    }
  };

  const handleDeleteUserPermanently = async () => {
    if (!selectedUser) return;
    Alert.alert(
      'Confirm Permanent Deletion',
      `Are you sure you want to permanently delete ${selectedUser.displayName}'s account? This action cannot be undone and will delete all user data from the database.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Permanently',
          style: 'destructive',
          onPress: async () => {
            setIsToggling(true);
            try {
              const res = await apiRequest<any>(`/admin/users/${selectedUser.id}`, { method: 'DELETE' });
              Alert.alert('Account Deleted', res?.message || 'User account deleted permanently.');
              setSelectedUser(null);
              void fetchUsers();
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Failed to delete user account.');
            } finally {
              setIsToggling(false);
            }
          },
        },
      ],
    );
  };

  const filteredUsers = users.filter((u) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phoneNumber || '').toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        (u.department || '').toLowerCase().includes(q) ||
        (u.jobTitle || '').toLowerCase().includes(q);
      if (!matchesSearch) return false;
    }

    if (activeRoleFilter === 'VERIFIED_PRO') return u.isVerifiedProfessional;
    if (activeRoleFilter === 'PROVIDER') return u.isHealthcareProvider;
    if (activeRoleFilter === 'STAFF') return u.isStaff;
    if (activeRoleFilter === 'MANAGER') return u.isManager;
    if (activeRoleFilter === 'ADMIN') return u.role === 'ADMIN';

    return true;
  });

  const renderToggleSwitch = (isOn: boolean, onPress: () => void) => (
    <Pressable
      style={[styles.switchTrack, isOn ? styles.switchTrackOn : styles.switchTrackOff, isToggling && { opacity: 0.6 }]}
      onPress={onPress}
      disabled={isToggling}
    >
      {isToggling ? (
        <ActivityIndicator size="small" color="#FFFFFF" />
      ) : (
        <View style={[styles.switchThumb, isOn ? styles.switchThumbOn : styles.switchThumbOff]} />
      )}
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Page Header with Rounded Circle Back Button */}
      <View style={styles.headerBar}>
        <TouchableOpacity style={styles.backBtnCircle} onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="chevron-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>User Management & Roles</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <Text style={styles.pageSubHeading}>
          Manage registered users, verify professionals, assign staff & healthcare provider roles.
        </Text>

        {/* Live Search Bar */}
        <View style={styles.searchBarWrapper}>
          <Ionicons name="search-outline" size={18} color="#64748B" />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search users by name, email, phone, or role..."
            placeholderTextColor="#94A3B8"
            style={styles.searchInput}
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color="#64748B" />
            </Pressable>
          )}
        </View>

        {/* Role Filter Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.roleFilterRow}>
          {[
            { key: 'ALL', label: `All Users (${users.length})` },
            { key: 'VERIFIED_PRO', label: `Verified Pros (${users.filter((u) => u.isVerifiedProfessional).length})` },
            { key: 'PROVIDER', label: `Providers (${users.filter((u) => u.isHealthcareProvider).length})` },
            { key: 'STAFF', label: `Staff (${users.filter((u) => u.isStaff).length})` },
            { key: 'MANAGER', label: `Managers (${users.filter((u) => u.isManager).length})` },
            { key: 'ADMIN', label: `Admins (${users.filter((u) => u.role === 'ADMIN').length})` },
          ].map((filter) => (
            <TouchableOpacity
              key={filter.key}
              style={[styles.filterPill, activeRoleFilter === filter.key && styles.filterPillActive]}
              onPress={() => setActiveRoleFilter(filter.key as any)}
            >
              <Text style={[styles.filterPillText, activeRoleFilter === filter.key && styles.filterPillTextActive]}>
                {filter.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {isLoading ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Fetching registered users...</Text>
          </View>
        ) : filteredUsers.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="people-outline" size={40} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No matching users found</Text>
            <Text style={styles.emptySub}>Try searching with another name or clearing your filter.</Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {filteredUsers.map((u) => (
              <View key={u.id} style={styles.userCard}>
                <View style={styles.userCardHeader}>
                  <View style={styles.userAvatarCircle}>
                    <Text style={styles.userAvatarInitial}>{u.displayName.charAt(0).toUpperCase()}</Text>
                  </View>

                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.userNameText}>{u.displayName}</Text>
                    <Text style={styles.userEmailText}>{u.email}</Text>
                    {u.phoneNumber && <Text style={styles.userPhoneText}>📞 {u.phoneNumber}</Text>}
                  </View>

                  <TouchableOpacity style={styles.manageBtn} onPress={() => setSelectedUser(u)}>
                    <Ionicons name="settings-outline" size={16} color={colors.primary} />
                    <Text style={styles.manageBtnText}>Manage Roles</Text>
                  </TouchableOpacity>
                </View>

                {/* Badges */}
                <View style={styles.badgesRow}>
                  <Text style={styles.roleTagPill}>ROLE: {u.role}</Text>
                  {u.isVerifiedProfessional && (
                    <Text style={[styles.roleTagPill, { backgroundColor: '#DBEAFE', color: '#2563EB' }]}>Verified Pro</Text>
                  )}
                  {u.isHealthcareProvider && (
                    <Text style={[styles.roleTagPill, { backgroundColor: '#DCFCE7', color: '#16A34A' }]}>Healthcare Provider</Text>
                  )}
                  {u.isStaff && (
                    <Text style={[styles.roleTagPill, { backgroundColor: '#F3E8FF', color: '#9333EA' }]}>Staff ({u.department || 'Ops'})</Text>
                  )}
                  {u.isManager && (
                    <Text style={[styles.roleTagPill, { backgroundColor: '#FEF3C7', color: '#D97706' }]}>Manager ({u.department || 'Ops'})</Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Role Management Modal with Interactive Toggle Switches */}
      <Modal visible={Boolean(selectedUser)} transparent animationType="slide" onRequestClose={() => setSelectedUser(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setSelectedUser(null)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Manage User Roles & Verifications</Text>
              <TouchableOpacity onPress={() => setSelectedUser(null)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
              <Text style={styles.modalUserName}>{selectedUser?.displayName}</Text>
              <Text style={styles.modalUserEmail}>{selectedUser?.email}</Text>

              <View style={styles.toggleRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.toggleLabel}>Verified Clinical Professional</Text>
                  <Text style={styles.toggleSub}>Grants access to Nurses Community & Elevate</Text>
                </View>
                {renderToggleSwitch(selectedUser?.isVerifiedProfessional || false, () =>
                  handleToggleVerification('isVerifiedProfessional', selectedUser?.isVerifiedProfessional || false)
                )}
              </View>

              <View style={styles.toggleRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.toggleLabel}>GILEO Healthcare Provider</Text>
                  <Text style={styles.toggleSub}>Approved to receive patient care job assignments</Text>
                </View>
                {renderToggleSwitch(selectedUser?.isHealthcareProvider || false, () =>
                  handleToggleVerification('isHealthcareProvider', selectedUser?.isHealthcareProvider || false)
                )}
              </View>

              <View style={styles.toggleRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.toggleLabel}>Internal Staff Member</Text>
                  <Text style={styles.toggleSub}>Grants access to internal operations dashboard</Text>
                </View>
                {renderToggleSwitch(selectedUser?.isStaff || false, () =>
                  handleToggleVerification('isStaff', selectedUser?.isStaff || false)
                )}
              </View>

              <View style={styles.toggleRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.toggleLabel}>Department Head / Manager</Text>
                  <Text style={styles.toggleSub}>Appoints as department manager with approval authority</Text>
                </View>
                {renderToggleSwitch(selectedUser?.isManager || false, () =>
                  handleToggleVerification('isManager', selectedUser?.isManager || false)
                )}
              </View>

              {/* Account Status Deactivation Toggle */}
              <View style={[styles.toggleRow, { marginTop: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E2E8F0' }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.toggleLabel, selectedUser?.status === 'SUSPENDED' && { color: '#EF4444' }]}>
                    Account Status ({selectedUser?.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE'})
                  </Text>
                  <Text style={styles.toggleSub}>
                    {selectedUser?.status === 'SUSPENDED' ? 'Account is temporarily deactivated/suspended' : 'Account is active'}
                  </Text>
                </View>
                {renderToggleSwitch(selectedUser?.status !== 'SUSPENDED', handleToggleAccountStatus)}
              </View>

              {/* Permanently Delete Account Button */}
              <TouchableOpacity
                style={[styles.deleteUserBtn, isToggling && { opacity: 0.6 }]}
                onPress={handleDeleteUserPermanently}
                disabled={isToggling}
              >
                {isToggling ? (
                  <ActivityIndicator size="small" color="#EF4444" />
                ) : (
                  <>
                    <Ionicons name="trash-outline" size={16} color="#EF4444" />
                    <Text style={styles.deleteUserBtnText}>Permanently Delete Account</Text>
                  </>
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
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backBtnCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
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
  manageBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: colors.primarySoft },
  manageBtnText: { fontSize: 11, fontWeight: '700', color: colors.primary },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  roleTagPill: { fontSize: 10, fontWeight: '800', color: colors.primary, backgroundColor: colors.primarySoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%', gap: 14 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  modalUserName: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  modalUserEmail: { fontSize: 12, color: '#64748B' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', gap: 10 },
  toggleLabel: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  toggleSub: { fontSize: 11, color: '#64748B' },
  deleteUserBtn: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 24,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
  },
  deleteUserBtnText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '800',
  },
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 24,
    paddingHorizontal: 16,
    height: 46,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
  },
  roleFilterRow: {
    gap: 8,
    marginVertical: 2,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  userAvatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  userAvatarInitial: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
  },
  userPhoneText: {
    fontSize: 11,
    color: '#64748B',
  },
  emptySub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
  },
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
});
