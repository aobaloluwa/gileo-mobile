import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiRequest } from '../services/api';
import {
  AuthUser,
  getInMemoryUserSync,
  getStoredAccessToken,
  getStoredRefreshToken,
  getStoredUser,
  storeAuthSession,
} from '../services/auth';
import { colors } from '../theme/colors';

export default function EditProfileScreen() {
  const [user, setUser] = useState<AuthUser | null>(() => getInMemoryUserSync());

  // Form Fields
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || '');
  const [email, setEmail] = useState(user?.email || '');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    async function loadUserData() {
      const stored = await getStoredUser();
      if (stored) {
        setUser(stored);
        if (stored.displayName) setDisplayName(stored.displayName);
        if (stored.phoneNumber) setPhoneNumber(stored.phoneNumber);
        if (stored.email) setEmail(stored.email);
      }

      try {
        const liveProfile = await apiRequest<any>('/profile/me');
        if (liveProfile) {
          const fullUser: AuthUser = {
            ...stored,
            id: liveProfile.id || stored?.id || '',
            email: liveProfile.email || stored?.email || '',
            displayName: liveProfile.displayName || stored?.displayName || null,
            phoneNumber: liveProfile.phoneNumber || stored?.phoneNumber || null,
            role: liveProfile.role || stored?.role,
            isHealthcareProvider: Boolean(liveProfile.isHealthcareProvider),
            isVerifiedProfessional: Boolean(liveProfile.isVerifiedProfessional),
            isStaff: Boolean(liveProfile.isStaff),
            isManager: Boolean(liveProfile.isManager),
            isExecutive: Boolean(liveProfile.isExecutive),
            department: liveProfile.department,
            jobTitle: liveProfile.jobTitle,
          };

          setUser(fullUser);
          setDisplayName(fullUser.displayName || '');
          setPhoneNumber(fullUser.phoneNumber || '');
          setEmail(fullUser.email || '');

          const access = await getStoredAccessToken();
          const refresh = await getStoredRefreshToken();
          if (access && refresh) {
            void storeAuthSession({ accessToken: access, refreshToken: refresh, user: fullUser });
          }
        }
      } catch {}
    }
    void loadUserData();
  }, []);

  const handleSaveProfile = async () => {
    if (!displayName.trim()) {
      Alert.alert('Required Field', 'Please enter your display name.');
      return;
    }

    setIsSaving(true);

    try {
      const updated = await apiRequest<any>('/profile/me', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName: displayName.trim(),
          phoneNumber: phoneNumber.trim() || undefined,
        }),
      });

      if (updated) {
        const updatedUser: AuthUser = {
          ...user,
          id: updated.id || user?.id || '',
          email: updated.email || user?.email || '',
          displayName: updated.displayName || displayName.trim(),
          phoneNumber: updated.phoneNumber || phoneNumber.trim() || null,
          role: updated.role || user?.role,
        };

        setUser(updatedUser);
        const access = await getStoredAccessToken();
        const refresh = await getStoredRefreshToken();
        if (access && refresh) {
          await storeAuthSession({
            accessToken: access,
            refreshToken: refresh,
            user: updatedUser,
          });
        }
      }

      Alert.alert('Profile Updated', 'Your profile details have been updated successfully.');
      router.back();
    } catch (err: any) {
      Alert.alert('Update Error', err?.message || 'Failed to update profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const initial = (displayName.trim() || email.split('@')[0] || 'U')
    .charAt(0)
    .toUpperCase();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Page Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity style={styles.backBtnCircle} onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="chevron-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Manage Profile</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Avatar & User Header Card */}
          <View style={styles.avatarCard}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarInitial}>{initial}</Text>
            </View>

            <Text style={styles.userDisplayNameText}>
              {displayName || user?.displayName || email.split('@')[0] || 'User Account'}
            </Text>

            {Boolean(email || user?.email) && (
              <Text style={styles.userEmailSubText}>{email || user?.email}</Text>
            )}

            <View style={styles.roleBadgePillBox}>
              <Text style={styles.userRoleBadgeText}>
                {user?.role === 'ADMIN' || user?.isExecutive
                  ? 'Master Administrator'
                  : user?.isManager
                  ? `Manager • ${user.department || 'Operations'}`
                  : user?.isStaff
                  ? `Staff • ${user.department || 'Operations'}`
                  : user?.isHealthcareProvider
                  ? 'Approved Healthcare Nurse'
                  : user?.isVerifiedProfessional
                  ? 'Verified Professional Nurse'
                  : 'Standard Client'}
              </Text>
            </View>
          </View>

          {/* Form Card */}
          <View style={styles.formCard}>
            <Text style={styles.formCardTitle}>Personal Information</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Full Name *</Text>
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Enter your full name"
                placeholderTextColor="#94A3B8"
                style={styles.textInput}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Phone Number</Text>
              <TextInput
                value={phoneNumber}
                onChangeText={setPhoneNumber}
                placeholder="e.g. +234 816 533 5594"
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
                style={styles.textInput}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Email Address (Account ID)</Text>
              <TextInput
                value={email}
                editable={false}
                placeholderTextColor="#94A3B8"
                style={[styles.textInput, styles.disabledInput]}
              />
            </View>

            {user?.department && (
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Assigned Department</Text>
                <TextInput
                  value={user.department}
                  editable={false}
                  style={[styles.textInput, styles.disabledInput]}
                />
              </View>
            )}

            {user?.jobTitle && (
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Official Job Title</Text>
                <TextInput
                  value={user.jobTitle}
                  editable={false}
                  style={[styles.textInput, styles.disabledInput]}
                />
              </View>
            )}

            {/* Save Action Button */}
            <TouchableOpacity
              style={[styles.saveBtn, isSaving && { opacity: 0.7 }]}
              onPress={handleSaveProfile}
              disabled={isSaving}
              activeOpacity={0.8}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.saveBtnText}>Save Profile Changes</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  headerBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  backBtnCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 40 },
  avatarCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20, alignItems: 'center', gap: 6, borderWidth: 1, borderColor: '#E2E8F0' },
  avatarCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  avatarInitial: { fontSize: 28, fontWeight: '800', color: colors.primary },
  userDisplayNameText: { fontSize: 18, fontWeight: '800', color: '#0F172A', textAlign: 'center' },
  userEmailSubText: { fontSize: 12, color: '#64748B', textAlign: 'center' },
  roleBadgePillBox: { marginTop: 4 },
  userRoleBadgeText: { fontSize: 11, fontWeight: '800', color: colors.primary, backgroundColor: colors.primarySoft, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  formCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20, gap: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  formCardTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  inputGroup: { gap: 6 },
  inputLabel: { fontSize: 12, fontWeight: '700', color: '#334155' },
  textInput: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, fontSize: 13, color: '#0F172A' },
  disabledInput: { backgroundColor: '#F1F5F9', color: '#64748B' },
  saveBtn: { backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: 24, marginTop: 8 },
  saveBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
