import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdminHubView } from '../../components/admin/AdminHubView';
import { CustomerProfileSkeleton } from '../../components/customer/CustomerProfileSkeleton';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from '../../services/api';
import { AuthUser, clearAuthSession, getStoredAccessToken, getStoredRefreshToken, getStoredUser, storeAuthSession } from '../../services/auth';
import { colors, formatKobo } from '../../theme/colors';

type OrderItem = {
  titleSnapshot: string;
  quantity: number;
  unitPriceKobo: number;
};

type Order = {
  id: string;
  reference: string;
  status: string;
  totalKobo: number;
  createdAt: string;
  shippingAddress?: {
    name?: string;
    phone?: string;
    address?: string;
  };
  items: OrderItem[];
};

type ServiceRequestItem = {
  id: string;
  reference: string;
  status: string;
  amountKobo?: number;
  preferredDate?: string;
  location?: string;
  customerNote?: string;
  createdAt: string;
  service?: { title: string; description?: string };
  assignedProvider?: { displayName?: string; phoneNumber?: string };
};

const ORDER_STEPS = [
  { key: 'PAID', label: 'Order Paid' },
  { key: 'PROCESSING', label: 'Processing' },
  { key: 'FULFILMENT', label: 'Fulfilment' },
  { key: 'SHIPPED', label: 'Shipped' },
  { key: 'DELIVERED', label: 'Delivered' },
];

function getStepIndex(status: string): number {
  switch (status) {
    case 'PENDING_PAYMENT':
    case 'PAID':
      return 0;
    case 'PROCESSING':
      return 1;
    case 'FULFILMENT':
      return 2;
    case 'SHIPPED':
      return 3;
    case 'DELIVERED':
      return 4;
    default:
      return 0;
  }
}

const CARE_STEPS = [
  { key: 'SUBMITTED', label: 'Request Submitted' },
  { key: 'ACCEPTED', label: 'Accepted & Priced' },
  { key: 'PAID', label: 'Payment Verified' },
  { key: 'ASSIGNED', label: 'Nurse Assigned' },
  { key: 'COMPLETED', label: 'Care Completed' },
];

function getCareStepIndex(status: string): number {
  switch (status) {
    case 'SUBMITTED':
    case 'UNDER_REVIEW':
    case 'DECLINED':
    case 'CANCELLED':
      return 0;
    case 'ACCEPTED':
    case 'AWAITING_PAYMENT':
      return 1;
    case 'PAID':
    case 'ONBOARDING_REQUIRED':
      return 2;
    case 'ASSIGNED':
    case 'IN_PROGRESS':
      return 3;
    case 'COMPLETED':
      return 4;
    default:
      return 0;
  }
}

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
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequestItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Tracking Modal State (Orders & Services)
  const [showTrackingModal, setShowTrackingModal] = useState(false);
  const [selectedModalOrder, setSelectedModalOrder] = useState<Order | null>(null);
  const [selectedModalServiceReq, setSelectedModalServiceReq] = useState<ServiceRequestItem | null>(null);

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

  const loadProfileData = async () => {
    setIsLoading(true);
    let storedUser = await getStoredUser();
    if (storedUser) {
      setUser(storedUser);
      setEditName(storedUser.displayName || '');
    }

    try {
      const [profileRes, ordersRes, requestsRes] = await Promise.allSettled([
        apiRequest<any>('/profile/me'),
        apiRequest<Order[]>('/shop/orders/mine'),
        apiRequest<ServiceRequestItem[]>('/service-requests/mine'),
      ]);

      if (profileRes.status === 'fulfilled' && profileRes.value?.role) {
        const profile = profileRes.value;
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

      if (ordersRes.status === 'fulfilled' && Array.isArray(ordersRes.value)) {
        setOrders(ordersRes.value);
      }

      if (requestsRes.status === 'fulfilled' && Array.isArray(requestsRes.value)) {
        setServiceRequests(requestsRes.value);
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
                  onPress={() => setShowTrackingModal(true)}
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

      {/* ORDERS & CARE BOOKINGS TRACKER MODAL */}
      <Modal
        visible={showTrackingModal}
        animationType="slide"
        onRequestClose={() => setShowTrackingModal(false)}
      >
        <SafeAreaView style={styles.modalSafeArea}>
          <View style={styles.modalHeaderRow}>
            <Pressable onPress={() => setShowTrackingModal(false)} style={styles.circleBtn}>
              <Ionicons name="close" size={20} color="#0F172A" />
            </Pressable>
            <Text style={styles.modalHeaderTitle}>My Orders & Bookings</Text>
            <View style={{ width: 40 }} />
          </View>

          <ScrollView contentContainerStyle={styles.modalScrollContent}>
            <Text style={styles.trackingSectionTitle}>Marketplace Orders ({orders.length})</Text>
            {orders.length === 0 ? (
              <View style={styles.emptyTrackerBox}>
                <Ionicons name="bag-handle-outline" size={32} color="#94A3B8" />
                <Text style={styles.emptyTrackerText}>No marketplace orders placed yet.</Text>
              </View>
            ) : (
              orders.map((ord) => (
                <Pressable
                  key={ord.id}
                  onPress={() => setSelectedModalOrder(ord)}
                  style={({ pressed }) => [styles.trackerCard, pressed && styles.pressed]}
                >
                  <View style={styles.trackerTopRow}>
                    <Text style={styles.trackerRef} numberOfLines={1}>Order #{ord.reference}</Text>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusPillText}>{ord.status}</Text>
                    </View>
                  </View>
                  <Text style={styles.trackerAmount}>{formatKobo(ord.totalKobo)}</Text>
                  <Text style={styles.trackerDate}>{new Date(ord.createdAt).toLocaleString()}</Text>
                </Pressable>
              ))
            )}

            <Text style={[styles.trackingSectionTitle, { marginTop: 16 }]}>Care Bookings ({serviceRequests.length})</Text>
            {serviceRequests.length === 0 ? (
              <View style={styles.emptyTrackerBox}>
                <Ionicons name="medical-outline" size={32} color="#94A3B8" />
                <Text style={styles.emptyTrackerText}>No healthcare service bookings yet.</Text>
              </View>
            ) : (
              serviceRequests.map((req) => (
                <Pressable
                  key={req.id}
                  onPress={() => setSelectedModalServiceReq(req)}
                  style={({ pressed }) => [styles.trackerCard, pressed && styles.pressed]}
                >
                  <View style={styles.trackerTopRow}>
                    <Text style={styles.trackerRef} numberOfLines={1}>{req.service?.title || 'Care Booking'}</Text>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusPillText}>{req.status}</Text>
                    </View>
                  </View>
                  <Text style={styles.trackerDate}>Ref: #{req.reference} • {new Date(req.createdAt).toLocaleDateString()}</Text>
                </Pressable>
              ))
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* STACKED ORDER DETAILS MODAL (Opens on top of tracking modal) */}
      <Modal
        visible={Boolean(selectedModalOrder)}
        animationType="slide"
        onRequestClose={() => setSelectedModalOrder(null)}
      >
        <SafeAreaView style={styles.modalSafeArea}>
          <View style={styles.modalHeaderRow}>
            <Pressable onPress={() => setSelectedModalOrder(null)} style={styles.circleBtn}>
              <Ionicons name="close" size={20} color="#0F172A" />
            </Pressable>
            <Text style={styles.modalHeaderTitle}>Order Tracking Details</Text>
            <View style={{ width: 40 }} />
          </View>

          <ScrollView contentContainerStyle={styles.modalScrollContent} showsVerticalScrollIndicator={false}>
            {selectedModalOrder && (() => {
              const activeStepIndex = getStepIndex(selectedModalOrder.status);
              return (
                <View style={{ gap: 16 }}>
                  {/* Stepper Card */}
                  <View style={styles.detailCard}>
                    <View style={styles.statusCardTop}>
                      <Text style={styles.cardHeading}>Order Status Progress</Text>
                      <View style={styles.statusBadge}>
                        <Text style={styles.statusBadgeText}>{selectedModalOrder.status}</Text>
                      </View>
                    </View>

                    <View style={styles.stepperContainer}>
                      {ORDER_STEPS.map((step, idx) => {
                        const isCompleted = idx <= activeStepIndex;
                        const isCurrent = idx === activeStepIndex;
                        return (
                          <View key={step.key} style={styles.stepRow}>
                            <View style={styles.stepIndicatorCol}>
                              <View
                                style={[
                                  styles.stepNodeCircle,
                                  isCompleted && styles.stepNodeCircleCompleted,
                                  isCurrent && styles.stepNodeCircleCurrent,
                                ]}
                              >
                                {isCompleted ? (
                                  <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                                ) : (
                                  <View style={styles.stepNodeInnerDot} />
                                )}
                              </View>
                              {idx < ORDER_STEPS.length - 1 && (
                                <View
                                  style={[
                                    styles.stepConnectorLine,
                                    idx < activeStepIndex && styles.stepConnectorLineCompleted,
                                  ]}
                                />
                              )}
                            </View>

                            <View style={styles.stepTextCol}>
                              <Text
                                style={[
                                  styles.stepLabelText,
                                  isCompleted && styles.stepLabelTextCompleted,
                                  isCurrent && styles.stepLabelTextCurrent,
                                ]}
                              >
                                {step.label}
                              </Text>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  </View>

                  {/* Items Card */}
                  <View style={styles.detailCard}>
                    <Text style={styles.cardHeading}>Purchased Items</Text>
                    {Array.isArray(selectedModalOrder.items) && selectedModalOrder.items.map((item, i) => (
                      <View key={i} style={styles.itemRow}>
                        <View style={styles.itemThumb}>
                          <Ionicons name="bag-handle" size={20} color={colors.primary} />
                        </View>
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={styles.itemTitle}>{item.titleSnapshot}</Text>
                          <Text style={styles.itemMeta}>Qty: {item.quantity} • Unit: {formatKobo(item.unitPriceKobo)}</Text>
                        </View>
                        <Text style={styles.itemPrice}>{formatKobo(item.unitPriceKobo * item.quantity)}</Text>
                      </View>
                    ))}
                  </View>

                  {/* Summary Card */}
                  <View style={styles.detailCard}>
                    <Text style={styles.cardHeading}>Summary & Delivery</Text>
                    <View style={styles.summaryLine}>
                      <Text style={styles.summaryLabel}>Order Reference</Text>
                      <Text style={styles.summaryVal}>#{selectedModalOrder.reference}</Text>
                    </View>
                    <View style={styles.summaryLine}>
                      <Text style={styles.summaryLabel}>Order Date</Text>
                      <Text style={styles.summaryVal}>{new Date(selectedModalOrder.createdAt).toLocaleString()}</Text>
                    </View>
                    <View style={[styles.summaryLine, styles.summaryTotalLine]}>
                      <Text style={styles.summaryTotalLabel}>Total Paid</Text>
                      <Text style={styles.summaryTotalVal}>{formatKobo(selectedModalOrder.totalKobo)}</Text>
                    </View>
                  </View>
                </View>
              );
            })()}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* STACKED CARE BOOKING DETAILS MODAL (Opens on top of tracking modal) */}
      <Modal
        visible={Boolean(selectedModalServiceReq)}
        animationType="slide"
        onRequestClose={() => setSelectedModalServiceReq(null)}
      >
        <SafeAreaView style={styles.modalSafeArea}>
          <View style={styles.modalHeaderRow}>
            <Pressable onPress={() => setSelectedModalServiceReq(null)} style={styles.circleBtn}>
              <Ionicons name="close" size={20} color="#0F172A" />
            </Pressable>
            <Text style={styles.modalHeaderTitle}>Care Booking Details</Text>
            <View style={{ width: 40 }} />
          </View>

          <ScrollView contentContainerStyle={styles.modalScrollContent} showsVerticalScrollIndicator={false}>
            {selectedModalServiceReq && (() => {
              const activeStepIndex = getCareStepIndex(selectedModalServiceReq.status);
              return (
                <View style={{ gap: 16 }}>
                  {/* Stepper Card */}
                  <View style={styles.detailCard}>
                    <View style={styles.statusCardTop}>
                      <Text style={styles.cardHeading}>Booking Progress</Text>
                      <View style={styles.statusBadge}>
                        <Text style={styles.statusBadgeText}>{selectedModalServiceReq.status}</Text>
                      </View>
                    </View>

                    <View style={styles.stepperContainer}>
                      {CARE_STEPS.map((step, idx) => {
                        const isCompleted = idx <= activeStepIndex;
                        const isCurrent = idx === activeStepIndex;
                        return (
                          <View key={step.key} style={styles.stepRow}>
                            <View style={styles.stepIndicatorCol}>
                              <View
                                style={[
                                  styles.stepNodeCircle,
                                  isCompleted && styles.stepNodeCircleCompleted,
                                  isCurrent && styles.stepNodeCircleCurrent,
                                ]}
                              >
                                {isCompleted ? (
                                  <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                                ) : (
                                  <View style={styles.stepNodeInnerDot} />
                                )}
                              </View>
                              {idx < CARE_STEPS.length - 1 && (
                                <View
                                  style={[
                                    styles.stepConnectorLine,
                                    idx < activeStepIndex && styles.stepConnectorLineCompleted,
                                  ]}
                                />
                              )}
                            </View>

                            <View style={styles.stepTextCol}>
                              <Text
                                style={[
                                  styles.stepLabelText,
                                  isCompleted && styles.stepLabelTextCompleted,
                                  isCurrent && styles.stepLabelTextCurrent,
                                ]}
                              >
                                {step.label}
                              </Text>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  </View>

                  {/* Service Info Card */}
                  <View style={styles.detailCard}>
                    <Text style={styles.cardHeading}>Service Information</Text>
                    <View style={styles.serviceTitleRow}>
                      <View style={styles.serviceIconBox}>
                        <Ionicons name="medkit" size={22} color={colors.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.serviceMainTitle}>{selectedModalServiceReq.service?.title || 'Clinical Care Service'}</Text>
                        <Text style={styles.serviceCategoryText}>Professional Home Nursing</Text>
                      </View>
                    </View>
                  </View>

                  {/* Summary Card */}
                  <View style={styles.detailCard}>
                    <Text style={styles.cardHeading}>Booking Summary</Text>
                    <View style={styles.summaryLine}>
                      <Text style={styles.summaryLabel}>Reference ID</Text>
                      <Text style={styles.summaryVal}>#{selectedModalServiceReq.reference}</Text>
                    </View>
                    <View style={styles.summaryLine}>
                      <Text style={styles.summaryLabel}>Location</Text>
                      <Text style={styles.summaryVal} numberOfLines={2}>{selectedModalServiceReq.location || 'Client Residence'}</Text>
                    </View>
                    <View style={[styles.summaryLine, styles.summaryTotalLine]}>
                      <Text style={styles.summaryTotalLabel}>Care Estimate</Text>
                      <Text style={styles.summaryTotalVal}>{selectedModalServiceReq.amountKobo ? formatKobo(selectedModalServiceReq.amountKobo) : 'Custom Estimate'}</Text>
                    </View>
                  </View>
                </View>
              );
            })()}
          </ScrollView>
        </SafeAreaView>
      </Modal>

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
  modalScrollContent: {
    padding: 20,
    gap: 12,
  },
  trackingSectionTitle: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 4,
  },
  emptyTrackerBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyTrackerText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '500',
  },
  trackerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  trackerTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  trackerRef: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  statusPill: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    flexShrink: 0,
  },
  statusPillText: {
    color: '#1D4ED8',
    fontSize: 10,
    fontWeight: '800',
  },
  trackerAmount: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '800',
  },
  trackerDate: {
    color: '#94A3B8',
    fontSize: 11,
  },
  detailCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 14,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  statusCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardHeading: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '800',
  },
  statusBadge: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusBadgeText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
  },
  stepperContainer: {
    paddingLeft: 4,
    gap: 0,
  },
  stepRow: {
    flexDirection: 'row',
    gap: 14,
  },
  stepIndicatorCol: {
    alignItems: 'center',
  },
  stepNodeCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  stepNodeCircleCompleted: {
    backgroundColor: '#10B981',
  },
  stepNodeCircleCurrent: {
    backgroundColor: colors.primary,
  },
  stepNodeInnerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#94A3B8',
  },
  stepConnectorLine: {
    width: 2,
    height: 38,
    backgroundColor: '#E2E8F0',
    marginVertical: -2,
  },
  stepConnectorLineCompleted: {
    backgroundColor: '#10B981',
  },
  stepTextCol: {
    flex: 1,
    paddingBottom: 20,
    gap: 2,
  },
  stepLabelText: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '600',
  },
  stepLabelTextCompleted: {
    color: '#0F172A',
    fontWeight: '700',
  },
  stepLabelTextCurrent: {
    color: colors.primary,
    fontWeight: '800',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  itemThumb: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '700',
  },
  itemMeta: {
    color: '#64748B',
    fontSize: 11,
  },
  itemPrice: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '800',
  },
  serviceTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  serviceIconBox: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceMainTitle: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
  },
  serviceCategoryText: {
    color: '#64748B',
    fontSize: 12,
  },
  summaryLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  summaryLabel: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '500',
  },
  summaryVal: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '700',
    maxWidth: '55%',
    textAlign: 'right',
  },
  summaryTotalLine: {
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  summaryTotalLabel: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
  },
  summaryTotalVal: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '800',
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
