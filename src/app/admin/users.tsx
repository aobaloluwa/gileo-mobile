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

    try {
      await apiRequest('/admin/users/toggle-verification', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId: selectedUser.id,
          [flag]: !currentValue,
        }),
      });

      Alert.alert('Verification Updated', 'User account roles and verification status updated.');
      setSelectedUser(null);
      void fetchUsers();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not update verification status.');
    } finally {
      setIsToggling(false);
    }
  };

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

        {isLoading ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Fetching registered users...</Text>
          </View>
        ) : users.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="people-outline" size={40} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No registered users found</Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {users.map((u) => (
              <View key={u.id} style={styles.userCard}>
                <View style={styles.userCardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.userNameText}>{u.displayName}</Text>
                    <Text style={styles.userEmailText}>{u.email}</Text>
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
                    <Text style={[styles.roleTagPill, { backgroundColor: '#F3E8FF', color: '#9333EA' }]}>Staff</Text>
                  )}
                  {u.isManager && (
                    <Text style={[styles.roleTagPill, { backgroundColor: '#FEF3C7', color: '#D97706' }]}>Manager</Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Role Management Modal */}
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
                <Text style={styles.toggleLabel}>Verified Professional</Text>
                <TouchableOpacity
                  style={[styles.toggleBtn, selectedUser?.isVerifiedProfessional && styles.toggleBtnActive]}
                  onPress={() => handleToggleVerification('isVerifiedProfessional', selectedUser?.isVerifiedProfessional || false)}
                  disabled={isToggling}
                >
                  <Text style={styles.toggleBtnText}>{selectedUser?.isVerifiedProfessional ? 'ENABLED' : 'DISABLED'}</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Healthcare Provider</Text>
                <TouchableOpacity
                  style={[styles.toggleBtn, selectedUser?.isHealthcareProvider && styles.toggleBtnActive]}
                  onPress={() => handleToggleVerification('isHealthcareProvider', selectedUser?.isHealthcareProvider || false)}
                  disabled={isToggling}
                >
                  <Text style={styles.toggleBtnText}>{selectedUser?.isHealthcareProvider ? 'ENABLED' : 'DISABLED'}</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Internal Staff Member</Text>
                <TouchableOpacity
                  style={[styles.toggleBtn, selectedUser?.isStaff && styles.toggleBtnActive]}
                  onPress={() => handleToggleVerification('isStaff', selectedUser?.isStaff || false)}
                  disabled={isToggling}
                >
                  <Text style={styles.toggleBtnText}>{selectedUser?.isStaff ? 'ENABLED' : 'DISABLED'}</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Department Head / Manager</Text>
                <TouchableOpacity
                  style={[styles.toggleBtn, selectedUser?.isManager && styles.toggleBtnActive]}
                  onPress={() => handleToggleVerification('isManager', selectedUser?.isManager || false)}
                  disabled={isToggling}
                >
                  <Text style={styles.toggleBtnText}>{selectedUser?.isManager ? 'ENABLED' : 'DISABLED'}</Text>
                </TouchableOpacity>
              </View>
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
  manageBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: colors.primarySoft },
  manageBtnText: { fontSize: 11, fontWeight: '700', color: colors.primary },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  roleTagPill: { fontSize: 10, fontWeight: '800', color: colors.primary, backgroundColor: colors.primarySoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%', gap: 14 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  modalUserName: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  modalUserEmail: { fontSize: 12, color: '#64748B' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  toggleLabel: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  toggleBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: '#F1F5F9' },
  toggleBtnActive: { backgroundColor: colors.primary },
  toggleBtnText: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
});
