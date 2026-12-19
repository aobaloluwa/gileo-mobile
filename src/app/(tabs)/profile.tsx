import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { AdminHubView } from '../../components/admin/AdminHubView';
import { CustomerProfileSkeleton } from '../../components/customer/CustomerProfileSkeleton';
import { apiRequest } from '../../services/api';
import { AuthUser, clearAuthSession, getStoredAccessToken, getStoredRefreshToken, getStoredUser, storeAuthSession } from '../../services/auth';
import { colors } from '../../theme/colors';

export function getFirstName(user: AuthUser | null): string {
  if (user?.displayName && user.displayName.trim()) {
    return user.displayName.trim();
  }
  if (user?.email && user.email.includes('@')) {
    const username = user.email.split('@')[0];
    const clean = username.replace(/[^a-zA-Z]/g, '');
    if (clean.length > 2) {
      return clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
    }
  }
  return 'Gileo User';
}

export default function ProfileScreen() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Edit Profile State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Logout Confirm Modal
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // Entrance Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(18)).current;

  const [dbProfile, setDbProfile] = useState<any>(null);

  const loadProfileData = async () => {
    setIsLoading(true);
    let storedUser = await getStoredUser();
    if (storedUser) {
      setUser(storedUser);
      setEditName(storedUser.displayName || '');
    }

    try {
      const profileRes = await apiRequest<any>('/profile/me');
      if (profileRes) {
        setDbProfile(profileRes);
        if (profileRes.role) {
          const profile = profileRes;
          storedUser = {
            id: profile.id || storedUser?.id || '',
            email: profile.email || storedUser?.email || '',
            displayName: profile.displayName || storedUser?.displayName || null,
            role: profile.role,
          };
          setUser(storedUser);
          if (storedUser.displayName) setEditName(storedUser.displayName);
          const access = await getStoredAccessToken();
          const refresh = await getStoredRefreshToken();
          if (access && refresh) {
            void storeAuthSession({ accessToken: access, refreshToken: refresh, user: storedUser });
          }
        }
      }
    } catch {
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    void loadProfileData();
  }, [fadeAnim, slideAnim]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await loadProfileData();
    } finally {
      setRefreshing(false);
    }
  };

  const openEditProfile = async () => {
    try {
      const profile = await apiRequest<any>('/profile/me');
      if (profile) {
        setEditName(profile.displayName || '');
        setEditPhone(profile.phoneNumber || '');
      }
    } catch {
      setEditName(user?.displayName || '');
    }
    setShowEditModal(true);
  };

  const handleSaveProfile = async () => {
    setIsSavingProfile(true);
    try {
      const updated = await apiRequest<any>('/profile/me', {
        method: 'PATCH',
        body: JSON.stringify({ displayName: editName, phoneNumber: editPhone }),
      });
      if (updated) {
        const u = {
          id: updated.id || user?.id || '',
          email: updated.email || user?.email || '',
          displayName: updated.displayName || editName,
          role: updated.role || user?.role || 'CUSTOMER',
        };
        setUser(u);
        const access = await getStoredAccessToken();
        const refresh = await getStoredRefreshToken();
        if (access && refresh) {
          void storeAuthSession({ accessToken: access, refreshToken: refresh, user: u });
        }
      }
      setShowEditModal(false);
    } catch {
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleLogout = async () => {
    await clearAuthSession();
    setShowLogoutModal(false);
    router.replace('/login');
  };

  const handleCallSupport = () => {
    void Linking.openURL('tel:+2348165335594');
  };

  if (user?.role === 'ADMIN') {
    return <AdminHubView />;
  }

  const fullName = getFirstName(user);
  const emailVal = user?.email || 'user@gileomedicals.com';
  const initial = fullName.charAt(0).toUpperCase();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {isLoading ? (
          <CustomerProfileSkeleton />
        ) : (
          <Animated.View
            style={{
              gap: 20,
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            }}
          >
            {/* Header: Centered Title */}
            <View style={styles.headerRow}>
              <Text style={styles.headerTitle}>Profile</Text>
            </View>

            {/* User Bio Card */}
            <View style={styles.bioCard}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarInitial}>{initial}</Text>
              </View>
              <View style={styles.bioTextCol}>
                <Text style={styles.bioName} numberOfLines={1}>{fullName}</Text>
                <Text style={styles.bioEmail} numberOfLines={1}>{emailVal}</Text>

                {/* Live Database Role & Verification Badges */}
                <View style={styles.roleBadgesRow}>
                  <View style={styles.roleBadgePill}>
                    <Ionicons name="shield-checkmark" size={11} color={colors.primary} />
                    <Text style={styles.roleBadgeText}>
                      Role: {dbProfile?.role || user?.role || 'CUSTOMER'}
                    </Text>
                  </View>

                  {Boolean(dbProfile?.isHealthcareProvider) && (
                    <View style={[styles.roleBadgePill, { backgroundColor: '#DCFCE7' }]}>
                      <Ionicons name="medical" size={11} color="#16A34A" />
                      <Text style={[styles.roleBadgeText, { color: '#16A34A' }]}>
                        Healthcare Provider
                      </Text>
                    </View>
                  )}

                  {Boolean(dbProfile?.isVerifiedProfessional) && (
                    <View style={[styles.roleBadgePill, { backgroundColor: '#DBEAFE' }]}>
                      <Ionicons name="checkmark-circle" size={11} color="#2563EB" />
                      <Text style={[styles.roleBadgeText, { color: '#2563EB' }]}>
                        Verified Professional
                      </Text>
                    </View>
                  )}

                  {Boolean(dbProfile?.isManager || dbProfile?.isExecutive) && (
                    <View style={[styles.roleBadgePill, { backgroundColor: '#FEF3C7' }]}>
                      <Ionicons name="ribbon" size={11} color="#D97706" />
                      <Text style={[styles.roleBadgeText, { color: '#D97706' }]}>
                        Department Head / Manager ({dbProfile?.department || 'Operations'})
                      </Text>
                    </View>
                  )}

                  {Boolean(dbProfile?.isStaff || dbProfile?.department) && (
                    <View style={[styles.roleBadgePill, { backgroundColor: '#F3E8FF' }]}>
                      <Ionicons name="briefcase" size={11} color="#9333EA" />
                      <Text style={[styles.roleBadgeText, { color: '#9333EA' }]}>
                        Internal Staff ({dbProfile?.department || 'Operations'})
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </View>

            {/* SECTION: Account */}
            <View style={styles.sectionGroup}>
              <Text style={styles.sectionHeading}>Account</Text>
              <View style={styles.cardGroup}>
                <Pressable
                  style={({ pressed }) => [styles.rowItem, pressed && styles.pressed]}
                  onPress={openEditProfile}
                >
                  <View style={styles.rowLeft}>
                    <Ionicons name="person-outline" size={20} color="#0F172A" />
                    <Text style={styles.rowLabel}>Manage Profile</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                </Pressable>

                <View style={styles.rowDivider} />

                <Pressable
                  style={({ pressed }) => [styles.rowItem, pressed && styles.pressed]}
                  onPress={() => router.push('/notifications')}
                >
                  <View style={styles.rowLeft}>
                    <Ionicons name="notifications-outline" size={20} color="#0F172A" />
                    <Text style={styles.rowLabel}>Notifications</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                </Pressable>

                <View style={styles.rowDivider} />

                <View style={styles.rowItem}>
                  <View style={styles.rowLeft}>
                    <Ionicons name="language-outline" size={20} color="#0F172A" />
                    <Text style={styles.rowLabel}>Language</Text>
                  </View>
                  <View style={styles.rowRightValueContainer}>
                    <Text style={styles.rowValueText}>English</Text>
                    <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                  </View>
                </View>
              </View>
            </View>

            {/* SECTION: Preferences */}
            <View style={styles.sectionGroup}>
              <Text style={styles.sectionHeading}>Preferences</Text>
              <View style={styles.cardGroup}>
                <Pressable
                  style={({ pressed }) => [styles.rowItem, pressed && styles.pressed]}
                  onPress={() => router.push('/orders-and-bookings')}
                >
                  <View style={styles.rowLeft}>
                    <Ionicons name="bag-check-outline" size={20} color={colors.primary} />
                    <Text style={[styles.rowLabel, { fontWeight: '700', color: colors.primary }]}>
                      My Orders & Care Bookings
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                </Pressable>

                <View style={styles.rowDivider} />

                <View style={styles.rowItem}>
                  <View style={styles.rowLeft}>
                    <Ionicons name="sunny-outline" size={20} color="#0F172A" />
                    <Text style={styles.rowLabel}>Theme</Text>
                  </View>
                  <View style={styles.rowRightValueContainer}>
                    <Text style={styles.rowValueText}>Light</Text>
                    <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                  </View>
                </View>

                <View style={styles.rowDivider} />

                <Pressable
                  style={({ pressed }) => [styles.rowItem, pressed && styles.pressed]}
                  onPress={() => router.push('/(tabs)/services')}
                >
                  <View style={styles.rowLeft}>
                    <Ionicons name="calendar-outline" size={20} color="#0F172A" />
                    <Text style={styles.rowLabel}>Appointments</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                </Pressable>
              </View>
            </View>

            {/* SECTION: Support */}
            <View style={styles.sectionGroup}>
              <Text style={styles.sectionHeading}>Support</Text>
              <View style={styles.cardGroup}>
                <Pressable
                  style={({ pressed }) => [styles.rowItem, pressed && styles.pressed]}
                  onPress={handleCallSupport}
                >
                  <View style={styles.rowLeft}>
                    <Ionicons name="help-circle-outline" size={20} color="#0F172A" />
                    <Text style={styles.rowLabel}>Help Center & Support</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                </Pressable>

                <View style={styles.rowDivider} />

                <Pressable
                  style={({ pressed }) => [styles.rowItem, pressed && styles.pressed]}
                  onPress={() => setShowLogoutModal(true)}
                >
                  <View style={styles.rowLeft}>
                    <Ionicons name="log-out-outline" size={20} color="#EF4444" />
                    <Text style={[styles.rowLabel, { color: '#EF4444', fontWeight: '700' }]}>Sign Out</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                </Pressable>
              </View>
            </View>
          </Animated.View>
        )}
      </ScrollView>

      {/* EDIT PROFILE MODAL */}
      <Modal
        visible={showEditModal}
        animationType="slide"
        onRequestClose={() => setShowEditModal(false)}
      >
        <SafeAreaView style={styles.modalSafeArea}>
          <View style={styles.modalHeaderRow}>
            <Pressable onPress={() => setShowEditModal(false)} style={styles.circleBtn}>
              <Ionicons name="close" size={20} color="#0F172A" />
            </Pressable>
            <Text style={styles.modalHeaderTitle}>Manage Profile</Text>
            <View style={{ width: 40 }} />
          </View>

          <View style={styles.editFormContainer}>
            <View style={{ gap: 6 }}>
              <Text style={styles.inputLabel}>Full Name</Text>
              <TextInput
                value={editName}
                onChangeText={setEditName}
                placeholder="Enter full name"
                placeholderTextColor="#94A3B8"
                style={styles.inputField}
              />
            </View>

            <View style={{ gap: 6 }}>
              <Text style={styles.inputLabel}>Phone Number</Text>
              <TextInput
                value={editPhone}
                onChangeText={setEditPhone}
                placeholder="Enter phone number"
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
                style={styles.inputField}
              />
            </View>

            <Pressable
              style={[styles.saveProfileBtn, isSavingProfile && { opacity: 0.7 }]}
              disabled={isSavingProfile}
              onPress={handleSaveProfile}
            >
              <Text style={styles.saveProfileText}>{isSavingProfile ? 'Saving...' : 'Save Changes'}</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </Modal>

      {/* LOGOUT CONFIRMATION MODAL */}
      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLogoutModal(false)}
      >
        <View style={styles.logoutOverlay}>
          <View style={styles.logoutCard}>
            <View style={styles.logoutIconBox}>
              <Ionicons name="log-out-outline" size={32} color="#EF4444" />
            </View>
            <Text style={styles.logoutTitle}>Sign Out</Text>
            <Text style={styles.logoutSub}>Are you sure you want to sign out of your Gileo account?</Text>

            <View style={styles.logoutActions}>
              <Pressable
                style={styles.logoutCancelBtn}
                onPress={() => setShowLogoutModal(false)}
              >
                <Text style={styles.logoutCancelText}>Cancel</Text>
              </Pressable>

              <Pressable
                style={styles.logoutConfirmBtn}
                onPress={handleLogout}
              >
                <Text style={styles.logoutConfirmText}>Sign Out</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F5F6F8',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
    gap: 20,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  headerRow: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  headerTitle: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '800',
  },
  bioCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
  },
  bioTextCol: {
    flex: 1,
    gap: 3,
  },
  bioName: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '800',
  },
  bioEmail: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '500',
  },
  roleBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  roleBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primary,
  },
  sectionGroup: {
    gap: 10,
  },
  sectionHeading: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  cardGroup: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  rowLabel: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '600',
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#F8FAFC',
    marginHorizontal: 18,
  },
  rowRightValueContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowValueText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '500',
  },
  modalSafeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHeaderTitle: {
    color: '#0F172A',
    fontSize: 17,
    fontWeight: '700',
  },
  editFormContainer: {
    padding: 20,
    gap: 16,
  },
  inputLabel: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
  },
  inputField: {
    height: 52,
    borderRadius: 16,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 16,
    color: '#0F172A',
    fontSize: 14,
  },
  saveProfileBtn: {
    height: 52,
    borderRadius: 999,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  saveProfileText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  logoutOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  logoutCard: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  logoutIconBox: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutTitle: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '800',
  },
  logoutSub: {
    color: '#64748B',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  logoutActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
    width: '100%',
  },
  logoutCancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutCancelText: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '700',
  },
  logoutConfirmBtn: {
    flex: 1,
    height: 48,
    borderRadius: 999,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutConfirmText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
