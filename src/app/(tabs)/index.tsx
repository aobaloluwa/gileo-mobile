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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiRequest } from '../../services/api';
import { AuthUser, getInMemoryUserSync, getStoredAccessToken, getStoredRefreshToken, getStoredUser, storeAuthSession } from '../../services/auth';
import { getFirstName } from './profile';
import { colors, formatKobo, formatNaira, spacing } from '../../theme/colors';
import { ExecutiveDashboardSection } from '../../components/admin/AdminDashboardView';
import { CustomerHomeSkeleton } from '../../components/customer/CustomerHomeSkeleton';
import { ManagerDashboardSection } from '../../components/manager/ManagerDashboardSection';
import { ProviderDashboardSection } from '../../components/provider/ProviderDashboardView';
import { StaffDashboardSection } from '../../components/staff/StaffDashboardSection';

type LiveProduct = {
  id: string;
  title: string;
  category: string;
  price: string;
  priceKobo: number;
  rating: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  images?: string[];
};

type LiveServiceItem = {
  id: string;
  title: string;
  description: string;
  priceLabel: string;
  badge: string;
  icon: keyof typeof Ionicons.glyphMap;
};

type OrderItem = {
  id: string;
  reference: string;
  status: string;
  totalKobo: number;
  createdAt: string;
};

type ServiceRequestItem = {
  id: string;
  reference: string;
  status: string;
  amountKobo?: number;
  createdAt: string;
  service?: { title: string };
};

function extractProductMedia(p: any): string[] {
  let urls: string[] = [];
  if (Array.isArray(p.images)) {
    urls = p.images.filter((img: any) => typeof img === 'string' && img.trim().length > 0);
  } else if (p.images && typeof p.images === 'object') {
    const obj = p.images as any;
    if (Array.isArray(obj.urls)) {
      urls = obj.urls.filter((img: any) => typeof img === 'string' && img.trim().length > 0);
    }
  } else if (typeof p.images === 'string' && p.images.trim().length > 0) {
    try {
      const parsed = JSON.parse(p.images);
      if (Array.isArray(parsed)) {
        urls = parsed.filter((img: any) => typeof img === 'string' && img.trim().length > 0);
      } else if (parsed && typeof parsed === 'object' && Array.isArray(parsed.urls)) {
        urls = parsed.urls;
      }
    } catch {
      if (p.images.startsWith('http') || p.images.startsWith('data:image/')) {
        urls = [p.images];
      }
    }
  }
  return urls;
}

function extractProductCategory(p: any): string {
  if (p.category) {
    if (typeof p.category === 'string' && p.category.trim().length > 0) {
      return p.category.trim();
    }
    if (typeof p.category === 'object' && typeof p.category.name === 'string' && p.category.name.trim().length > 0) {
      return p.category.name.trim();
    }
  }
  if (typeof p.categoryName === 'string' && p.categoryName.trim().length > 0) {
    return p.categoryName.trim();
  }
  if (p.images && typeof p.images === 'object' && typeof p.images.category === 'string' && p.images.category.trim().length > 0) {
    return p.images.category.trim();
  }
  if (typeof p.images === 'string') {
    try {
      const parsed = JSON.parse(p.images);
      if (parsed && typeof parsed === 'object' && typeof parsed.category === 'string' && parsed.category.trim().length > 0) {
        return parsed.category.trim();
      }
    } catch {}
  }
  if (p.description && typeof p.description === 'string') {
    const match = p.description.match(/\[Category:\s*([^\]]+)\]/i);
    if (match && match[1] && match[1].trim().length > 0) {
      return match[1].trim();
    }
  }
  return 'Gileo Products';
}

const fallbackHighlightedServices: LiveServiceItem[] = [
  {
    id: 's-1',
    title: 'Elderly Care & Post-Hospital Recovery',
    description: 'Dedicated nursing assistance, vitals tracking, mobility support & medication management at home.',
    priceLabel: 'Custom Care Estimate',
    badge: 'SENIOR CARE',
    icon: 'heart-half-outline',
  },
  {
    id: 's-2',
    title: 'On-Set & Production Medical Coverage',
    description: 'Dedicated film set standby nurses, crew safety triage, emergency response & health compliance.',
    priceLabel: 'Custom Production Quote',
    badge: 'MEDIA & FILM',
    icon: 'film-outline',
  },
  {
    id: 's-3',
    title: 'Home-Service Wound Dressing & Nursing',
    description: 'Sterile clinical wound care, suture removal, and post-procedure management at your residence.',
    priceLabel: '₦20,000 / session',
    badge: 'HOME CARE',
    icon: 'medkit-outline',
  },
  {
    id: 's-4',
    title: 'Event Medical Coverage & First Aid Standby',
    description: 'On-site registered nurses, emergency response kit, triage station setup & ambulance dispatch.',
    priceLabel: 'Custom Event Quote',
    badge: 'EVENTS',
    icon: 'calendar-outline',
  },
];

const customerPillars = [
  {
    id: 'services',
    icon: 'heart' as const,
    title: 'Healthcare Services',
    subtitle: 'Home care & nursing booking',
    targetRoute: '/(tabs)/services',
  },
  {
    id: 'marketplace',
    icon: 'bag-handle' as const,
    title: 'Medical Marketplace',
    subtitle: 'Equipment, supplies & scrubs',
    targetRoute: '/(tabs)/marketplace',
  },
];

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }
  return copy;
}

export default function HomeScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  const [user, setUser] = useState<AuthUser | null>(() => getInMemoryUserSync());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState(false);

  // Live Backend Data States (No Demo Values)
  const [allProducts, setAllProducts] = useState<LiveProduct[]>([]);
  const [randomProducts, setRandomProducts] = useState<LiveProduct[]>([]);
  const [featuredServices, setFeaturedServices] = useState<LiveServiceItem[]>(fallbackHighlightedServices);
  const [myOrders, setMyOrders] = useState<OrderItem[]>([]);
  const [myServiceRequests, setMyServiceRequests] = useState<ServiceRequestItem[]>([]);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(18)).current;

  const loadHomeDashboardData = async () => {
    let u = await getStoredUser();
    if (u) {
      setUser(u);
    }

    try {
      const [profileRes, myOrdersRes, myRequestsRes, prodsRes, servicesRes] = await Promise.allSettled([
        apiRequest<any>('/profile/me'),
        apiRequest<any[]>('/shop/orders/mine'),
        apiRequest<any[]>('/service-requests/mine'),
        apiRequest<any[]>('/shop/products'),
        apiRequest<any[]>('/services'),
      ]);

      if (profileRes.status === 'fulfilled' && profileRes.value) {
        const profile = profileRes.value;
        u = {
          id: profile.id || u?.id || '',
          email: profile.email || u?.email || '',
          displayName: profile.displayName || u?.displayName || null,
          role: profile.role,
          isHealthcareProvider: Boolean(profile.isHealthcareProvider),
          isVerifiedProfessional: Boolean(profile.isVerifiedProfessional),
          isStaff: Boolean(profile.isStaff),
          isManager: Boolean(profile.isManager),
          isExecutive: Boolean(profile.isExecutive),
          department: profile.department,
          jobTitle: profile.jobTitle,
        };
        setUser(u);
        const access = await getStoredAccessToken();
        const refresh = await getStoredRefreshToken();
        if (access && refresh) {
          void storeAuthSession({ accessToken: access, refreshToken: refresh, user: u });
        }
      }

      if (myOrdersRes.status === 'fulfilled' && Array.isArray(myOrdersRes.value)) {
        setMyOrders(myOrdersRes.value);
      }

      if (myRequestsRes.status === 'fulfilled' && Array.isArray(myRequestsRes.value)) {
        setMyServiceRequests(myRequestsRes.value);
      }

      if (prodsRes.status === 'fulfilled' && Array.isArray(prodsRes.value) && prodsRes.value.length > 0) {
        const mapped: LiveProduct[] = prodsRes.value.map((p) => {
          const urls = extractProductMedia(p);
          const category = extractProductCategory(p);
          return {
            id: p.id,
            title: p.title,
            category,
            price: formatKobo(p.priceKobo),
            priceKobo: p.priceKobo,
            rating: '4.9',
            icon: 'bag-handle-outline',
            color: '#0F172A',
            images: urls,
          };
        });
        setAllProducts(mapped);
        setRandomProducts(shuffleArray(mapped).slice(0, 4));
      } else {
        setRandomProducts((prev) => (prev.length > 0 ? shuffleArray(prev).slice(0, 4) : prev));
      }

      if (servicesRes.status === 'fulfilled' && Array.isArray(servicesRes.value) && servicesRes.value.length > 0) {
        const mappedServs: LiveServiceItem[] = servicesRes.value.map((s) => ({
          id: s.id,
          title: s.title,
          description: s.description || 'Professional home nursing and care service.',
          priceLabel: s.priceKobo ? formatKobo(s.priceKobo) : 'Custom Care Estimate',
          badge: s.category || 'HEALTHCARE',
          icon: 'medkit-outline',
        }));
        setFeaturedServices(mappedServs);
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

    void loadHomeDashboardData();
  }, [fadeAnim, slideAnim]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await loadHomeDashboardData();
    } catch {
    } finally {
      setRefreshing(false);
    }
  };

  const handleCallSupport = () => {
    void Linking.openURL('tel:+2348165335594');
  };

  const firstName = getFirstName(user);

  const isSearching = searchQuery.trim().length > 0;
  const q = searchQuery.toLowerCase().trim();

  const searchMatchingProducts = allProducts.filter(
    (p) => p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q),
  );

  const searchMatchingServices = featuredServices.filter(
    (s) => s.title.toLowerCase().includes(q) || s.description.toLowerCase().includes(q) || s.badge.toLowerCase().includes(q),
  );

  const searchMatchingOrders = myOrders.filter(
    (o) => o.reference.toLowerCase().includes(q) || o.status.toLowerCase().includes(q),
  );

  const searchMatchingRequests = myServiceRequests.filter(
    (r) => r.reference.toLowerCase().includes(q) || r.status.toLowerCase().includes(q) || (r.service?.title || '').toLowerCase().includes(q),
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#0F172A"
            colors={['#0F172A']}
          />
        }
      >
        {isLoading ? (
          <CustomerHomeSkeleton />
        ) : (
          <Animated.View
            style={{
              gap: 20,
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            }}
          >
            {/* Header: Avatar + Hello, Name + Subtitle + Support & Notification buttons */}
            <View style={styles.headerRow}>
              <View style={styles.headerLeftContainer}>
                <View style={styles.headerAvatarCircle}>
                  <Text style={styles.headerAvatarInitial}>
                    {firstName.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.headerTextGroup}>
                  <Text style={styles.headerHelloText} numberOfLines={1}>Hello, {firstName}</Text>
                  <Text style={styles.headerSubText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                    {user?.isManager || user?.isExecutive
                      ? 'Department Management Portal'
                      : user?.isStaff
                      ? 'Internal Staff Operations Portal'
                      : Boolean(user?.isHealthcareProvider || user?.isVerifiedProfessional)
                      ? 'Healthcare Provider Portal'
                      : 'What would you like to do today?'}
                  </Text>
                </View>
              </View>

              <View style={styles.headerRightActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={handleCallSupport}
                  style={({ pressed }) => [styles.headerIconButton, pressed && styles.pressed]}
                >
                  <Ionicons name="headset-outline" size={20} color="#0F172A" />
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push('/notifications')}
                  style={({ pressed }) => [styles.headerIconButton, pressed && styles.pressed]}
                >
                  <Ionicons name="notifications-outline" size={20} color="#0F172A" />
                  <View style={styles.notifDot} />
                </Pressable>
              </View>
            </View>

            {/* Global Search Bar Card (Top - Positioned at top under header) */}
            <View style={styles.searchCardWrapper}>
              <Ionicons name="search-outline" size={18} color="#64748B" />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={
                  Boolean(user?.isHealthcareProvider || user?.isVerifiedProfessional)
                    ? 'Search jobs, patients, services, products...'
                    : 'Search services, products, equipment...'
                }
                placeholderTextColor="#94A3B8"
                style={styles.searchInputField}
              />
              {searchQuery.length > 0 && (
                <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color="#64748B" />
                </Pressable>
              )}
            </View>

            {/* UPGRADED HOMEPAGE SECTION FOR GILEO EXECUTIVE, MANAGEMENT, INTERNAL STAFF, OR HEALTHCARE PROVIDER */}
            {Boolean(user?.role === 'ADMIN' || user?.isExecutive) ? (
              <ExecutiveDashboardSection searchQuery={searchQuery} />
            ) : Boolean(user?.isManager) ? (
              <ManagerDashboardSection searchQuery={searchQuery} />
            ) : Boolean(user?.isStaff || user?.department) ? (
              <StaffDashboardSection searchQuery={searchQuery} />
            ) : Boolean(user?.isHealthcareProvider || user?.isVerifiedProfessional) ? (
              <ProviderDashboardSection searchQuery={searchQuery} />
            ) : null}

            {isSearching ? (
              <View style={styles.searchResultsContainer}>
                <Text style={styles.searchResultHeading}>Organized Search Results for "{searchQuery}"</Text>

                {/* Section 1: Marketplace Products */}
                {searchMatchingProducts.length > 0 && (
                  <View style={{ gap: 8 }}>
                    <Text style={styles.searchCategoryHeading}>Medical Products & Supplies ({searchMatchingProducts.length})</Text>
                    {searchMatchingProducts.map((prod) => (
                      <Pressable
                        key={prod.id}
                        style={styles.searchItemCard}
                        onPress={() => router.push({ pathname: '/(tabs)/marketplace', params: { productId: prod.id } })}
                      >
                        <Ionicons name="bag-handle-outline" size={18} color={colors.primary} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.searchItemTitle}>{prod.title}</Text>
                          <Text style={styles.searchItemSub}>{prod.category} • {prod.price}</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                      </Pressable>
                    ))}
                  </View>
                )}

                {/* Section 2: Healthcare Services */}
                {searchMatchingServices.length > 0 && (
                  <View style={{ gap: 8, marginTop: 10 }}>
                    <Text style={styles.searchCategoryHeading}>Healthcare Services ({searchMatchingServices.length})</Text>
                    {searchMatchingServices.map((srv) => (
                      <Pressable
                        key={srv.id}
                        style={styles.searchItemCard}
                        onPress={() => router.push('/(tabs)/services')}
                      >
                        <Ionicons name="medical-outline" size={18} color={colors.primary} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.searchItemTitle}>{srv.title}</Text>
                          <Text style={styles.searchItemSub}>{srv.badge} • {srv.priceLabel}</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                      </Pressable>
                    ))}
                  </View>
                )}

                {/* Section 3: Orders & Bookings */}
                {(searchMatchingOrders.length > 0 || searchMatchingRequests.length > 0) && (
                  <View style={{ gap: 8, marginTop: 10 }}>
                    <Text style={styles.searchCategoryHeading}>My Orders & Care Bookings</Text>
                    {searchMatchingOrders.map((ord) => (
                      <Pressable
                        key={ord.id}
                        style={styles.searchItemCard}
                        onPress={() => router.push('/(tabs)/profile')}
                      >
                        <Ionicons name="receipt-outline" size={18} color={colors.primary} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.searchItemTitle}>Marketplace Order #{ord.reference}</Text>
                          <Text style={styles.searchItemSub}>Status: {ord.status} • {formatKobo(ord.totalKobo)}</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                      </Pressable>
                    ))}
                    {searchMatchingRequests.map((req) => (
                      <Pressable
                        key={req.id}
                        style={styles.searchItemCard}
                        onPress={() => router.push('/(tabs)/services')}
                      >
                        <Ionicons name="heart-outline" size={18} color={colors.primary} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.searchItemTitle}>{req.service?.title || 'Care Booking'}</Text>
                          <Text style={styles.searchItemSub}>Ref: #{req.reference} • Status: {req.status}</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                      </Pressable>
                    ))}
                  </View>
                )}

                {searchMatchingProducts.length === 0 && searchMatchingServices.length === 0 && searchMatchingOrders.length === 0 && searchMatchingRequests.length === 0 && (
                  <Text style={styles.noSearchText}>No matching items found for "{searchQuery}". Try searching for another service or product keyword.</Text>
                )}
              </View>
            ) : (
              <>
                {/* Quick Action Buttons Row (Hidden for Healthcare Providers) */}
                {!Boolean(user?.isHealthcareProvider || user?.isVerifiedProfessional) && (
                  <View style={styles.quickActionsRow}>
                    <Pressable
                      style={styles.quickActionButton}
                      onPress={() => router.push({ pathname: '/(tabs)/services', params: { tab: 'browse' } })}
                    >
                      <View style={styles.actionIconCircle}>
                        <Ionicons name="medical-outline" size={20} color={colors.primary} />
                      </View>
                      <Text style={styles.actionLabel}>Book Care</Text>
                    </Pressable>

                    <Pressable
                      style={styles.quickActionButton}
                      onPress={() => router.push('/(tabs)/marketplace')}
                    >
                      <View style={styles.actionIconCircle}>
                        <Ionicons name="bag-handle-outline" size={20} color={colors.primary} />
                      </View>
                      <Text style={styles.actionLabel}>Shop</Text>
                    </Pressable>

                    <Pressable
                      style={styles.quickActionButton}
                      onPress={() => router.push({ pathname: '/(tabs)/services', params: { tab: 'my_requests' } })}
                    >
                      <View style={styles.actionIconCircle}>
                        <Ionicons name="clipboard-outline" size={20} color={colors.primary} />
                      </View>
                      <Text style={styles.actionLabel}>Requests</Text>
                    </Pressable>

                    {user?.isVerifiedProfessional ? (
                      <Pressable
                        style={styles.quickActionButton}
                        onPress={() => router.push({ pathname: '/(tabs)/community', params: { tab: 'elevate' } })}
                      >
                        <View style={styles.actionIconCircle}>
                          <Ionicons name="school-outline" size={20} color={colors.primary} />
                        </View>
                        <Text style={styles.actionLabel}>Elevate CPD</Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        style={styles.quickActionButton}
                        onPress={() => router.push('/orders-and-bookings')}
                      >
                        <View style={styles.actionIconCircle}>
                          <Ionicons name="receipt-outline" size={20} color={colors.primary} />
                        </View>
                        <Text style={styles.actionLabel}>My Orders</Text>
                      </Pressable>
                    )}
                  </View>
                )}

                {/* REAL BACKEND ORDERS & BOOKINGS TRACKER SECTION */}
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>My Orders & Healthcare Bookings</Text>
                  <Pressable onPress={() => router.push('/orders-and-bookings')}>
                    <Text style={styles.seeAllText}>View All</Text>
                  </Pressable>
                </View>

                <View style={styles.trackerSectionCard}>
                  {myOrders.length === 0 && myServiceRequests.length === 0 ? (
                    <View style={styles.emptyTrackerBox}>
                      <Ionicons name="receipt-outline" size={32} color="#94A3B8" />
                      <Text style={styles.emptyTrackerTitle}>No active orders or bookings</Text>
                      <Text style={styles.emptyTrackerSub}>Your live marketplace orders and healthcare booking tracking will appear here.</Text>
                    </View>
                  ) : (
                    <View style={{ gap: 12 }}>
                      {/* Marketplace Orders from Backend */}
                      {myOrders.slice(0, 2).map((ord) => (
                        <Pressable
                          key={ord.id}
                          style={styles.trackerItemRow}
                          onPress={() => router.push({ pathname: '/order-details', params: { id: ord.id, reference: ord.reference } })}
                        >
                          <View style={styles.trackerIconBox}>
                            <Ionicons name="bag-check-outline" size={18} color={colors.primary} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.trackerItemTitle} numberOfLines={1}>Marketplace Order #{ord.reference}</Text>
                            <Text style={styles.trackerItemSub}>Status: {ord.status} • {new Date(ord.createdAt).toLocaleDateString()}</Text>
                          </View>
                          <Text style={styles.trackerItemAmount}>{formatKobo(ord.totalKobo)}</Text>
                        </Pressable>
                      ))}

                      {/* Healthcare Service Requests from Backend */}
                      {myServiceRequests.slice(0, 2).map((req) => (
                        <Pressable
                          key={req.id}
                          style={styles.trackerItemRow}
                          onPress={() => router.push({ pathname: '/service-request-details', params: { id: req.id, reference: req.reference } })}
                        >
                          <View style={styles.trackerIconBox}>
                            <Ionicons name="medical-outline" size={18} color={colors.primary} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.trackerItemTitle} numberOfLines={1}>{req.service?.title || 'Care Booking'}</Text>
                            <Text style={styles.trackerItemSub}>Status: {req.status} • #{req.reference}</Text>
                          </View>
                          <Text style={styles.trackerItemAmount}>{req.amountKobo ? formatKobo(req.amountKobo) : 'Pending'}</Text>
                        </Pressable>
                      ))}
                    </View>
                  )}
                </View>

                {/* Customer Core Sections */}
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Customer Services</Text>
                </View>

                <View style={styles.pillarsGrid}>
                  {customerPillars.map((item) => (
                    <Pressable
                      key={item.id}
                      onPress={() => router.push(item.targetRoute as any)}
                      style={({ pressed }) => [styles.pillarCard, pressed && styles.pressed]}
                    >
                      <View style={styles.pillarIconBox}>
                        <Ionicons name={item.icon} size={20} color={colors.primary} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.pillarTitle} numberOfLines={1}>{item.title}</Text>
                        <Text style={styles.pillarSub} numberOfLines={1}>{item.subtitle}</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                    </Pressable>
                  ))}
                </View>

                {/* Healthcare Services Highlight Section (Loads live services from backend, deep links to service modal) */}
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Featured Healthcare Services</Text>
                  <Pressable onPress={() => router.push('/(tabs)/services')}>
                    <Text style={styles.seeAllText}>See all</Text>
                  </Pressable>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 14, paddingBottom: 4 }}
                >
                  {featuredServices.map((srv) => (
                    <Pressable
                      key={srv.id}
                      onPress={() => router.push({ pathname: '/(tabs)/services', params: { serviceId: srv.id } })}
                      style={({ pressed }) => [styles.serviceHighlightCard, pressed && styles.pressed]}
                    >
                      <View style={styles.serviceHighlightHeader}>
                        <View style={styles.serviceIconSquare}>
                          <Ionicons name={srv.icon} size={22} color={colors.primary} />
                        </View>
                        <View style={styles.serviceBadgePill}>
                          <Text style={styles.serviceBadgeText}>{srv.badge}</Text>
                        </View>
                      </View>

                      <Text style={styles.serviceHighlightTitle} numberOfLines={1}>
                        {srv.title}
                      </Text>
                      <Text style={styles.serviceHighlightSub} numberOfLines={2}>
                        {srv.description}
                      </Text>

                      <View style={styles.serviceCardFooter}>
                        <Text style={styles.serviceHighlightPrice} numberOfLines={1}>{srv.priceLabel}</Text>
                        <View style={styles.requestServicePill}>
                          <Text style={styles.requestServicePillText}>Request</Text>
                        </View>
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>

                {/* Medical Marketplace Section (2 Per Row Grid, Non-Sliding, Shuffled on Reload) */}
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Gileo Marketplace</Text>
                  <Pressable onPress={() => router.push('/(tabs)/marketplace')}>
                    <Text style={styles.seeAllText}>View All</Text>
                  </Pressable>
                </View>

                <View style={styles.marketplaceGridRow}>
                  {randomProducts.map((prod) => (
                    <Pressable
                      key={prod.id}
                      onPress={() => router.push({ pathname: '/(tabs)/marketplace', params: { productId: prod.id } })}
                      style={({ pressed }) => [styles.marketplaceGridCard, pressed && styles.pressed]}
                    >
                      <View style={styles.marketplaceGridImageContainer}>
                        {prod.images && prod.images.length > 0 ? (
                          <Image source={{ uri: prod.images[0] }} style={styles.marketplaceGridCoverImage} resizeMode="cover" />
                        ) : (
                          <View style={styles.marketplaceGridIconBox}>
                            <Ionicons name={prod.icon} size={26} color={colors.primary} />
                          </View>
                        )}
                        <View style={styles.ratingBadgePill}>
                          <Ionicons name="star" size={10} color="#F59E0B" />
                          <Text style={styles.ratingBadgeText}>{prod.rating}</Text>
                        </View>
                      </View>

                      <View style={{ gap: 3, paddingHorizontal: 2 }}>
                        <Text style={styles.marketplaceCategory} numberOfLines={1}>{prod.category}</Text>
                        <Text style={styles.marketplaceTitle} numberOfLines={1}>{prod.title}</Text>
                        <Text style={styles.marketplacePrice}>{prod.price}</Text>
                      </View>

                      <View style={styles.viewProductPillBtn}>
                        <Text style={styles.viewProductPillText}>View Details</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </>
            )}

            <Text style={styles.footerNoteText}>GILEO MEDICALS GLOBAL LIMITED • 2026</Text>
          </Animated.View>
        )}
      </ScrollView>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
    position: 'relative',
  },
  notifDot: {
    position: 'absolute',
    top: 11,
    right: 11,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#F10505',
  },
  quickActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  quickActionButton: {
    alignItems: 'center',
    gap: 8,
  },
  actionIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  actionLabel: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '600',
  },
  searchCardWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 50,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  searchInputField: {
    flex: 1,
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '500',
  },
  searchResultsContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    gap: 12,
  },
  searchResultHeading: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  searchCategoryHeading: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginTop: 4,
  },
  searchItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  searchItemTitle: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '600',
  },
  searchItemSub: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 2,
  },
  noSearchText: {
    color: '#64748B',
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '700',
  },
  seeAllText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '600',
  },
  trackerSectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  emptyTrackerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 6,
  },
  emptyTrackerTitle: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyTrackerSub: {
    color: '#64748B',
    fontSize: 12,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  trackerItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  trackerIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackerItemTitle: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '600',
  },
  trackerItemSub: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 2,
  },
  trackerItemAmount: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '700',
  },
  pillarsGrid: {
    gap: 10,
  },
  pillarCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    gap: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  pillarIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillarTitle: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '700',
  },
  pillarSub: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  serviceHighlightCard: {
    width: 260,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  serviceHighlightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  serviceIconSquare: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceBadgePill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  serviceBadgeText: {
    color: '#475569',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  serviceHighlightTitle: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '700',
  },
  serviceHighlightSub: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 18,
  },
  serviceCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  serviceHighlightPrice: {
    color: '#0F172A',
    fontSize: 11,
    fontWeight: '700',
    flex: 1,
    marginRight: 8,
  },
  requestServicePill: {
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  requestServicePillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  marketplaceGridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  marketplaceGridCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 10,
    gap: 8,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 4,
  },
  marketplaceGridImageContainer: {
    width: '100%',
    height: 120,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    overflow: 'hidden',
    position: 'relative',
  },
  marketplaceGridCoverImage: {
    width: '100%',
    height: '100%',
  },
  marketplaceGridIconBox: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  ratingBadgePill: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255,255,255,0.92)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 8,
  },
  ratingBadgeText: {
    color: '#0F172A',
    fontSize: 10,
    fontWeight: '700',
  },
  marketplaceCategory: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
  },
  marketplaceTitle: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '700',
  },
  marketplacePrice: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  viewProductPillBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  viewProductPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  footerNoteText: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginTop: 10,
    marginBottom: 20,
  },
});
