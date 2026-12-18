import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiRequest } from '../services/api';
import { colors, formatKobo } from '../theme/colors';

type Order = {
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

export default function OrdersAndBookingsScreen() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequestItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const [ordersRes, requestsRes] = await Promise.allSettled([
        apiRequest<Order[]>('/shop/orders/mine'),
        apiRequest<ServiceRequestItem[]>('/service-requests/mine'),
      ]);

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
    void loadData();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await loadData();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.headerRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
        >
          <Ionicons name="chevron-back" size={24} color="#0F172A" />
        </Pressable>
        <Text style={styles.headerTitle}>My Orders & Bookings</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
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
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading your orders & bookings...</Text>
          </View>
        ) : (
          <View style={{ gap: 20 }}>
            {/* Marketplace Orders Section */}
            <View style={{ gap: 10 }}>
              <Text style={styles.sectionHeading}>Marketplace Orders ({orders.length})</Text>
              {orders.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Ionicons name="bag-handle-outline" size={36} color="#94A3B8" />
                  <Text style={styles.emptyTitle}>No Orders Placed</Text>
                  <Text style={styles.emptySub}>Your medical equipment and product orders will appear here.</Text>
                </View>
              ) : (
                orders.map((ord) => (
                  <Pressable
                    key={ord.id}
                    onPress={() => router.push({ pathname: '/order-details', params: { id: ord.id } })}
                    style={({ pressed }) => [styles.card, pressed && styles.pressed]}
                  >
                    <View style={styles.cardTopRow}>
                      <Text style={styles.cardRef} numberOfLines={1}>Order #{ord.reference}</Text>
                      <View style={styles.statusPill}>
                        <Text style={styles.statusPillText}>{ord.status}</Text>
                      </View>
                    </View>
                    <Text style={styles.cardAmount}>{formatKobo(ord.totalKobo)}</Text>
                    <Text style={styles.cardDate}>{new Date(ord.createdAt).toLocaleString()}</Text>
                  </Pressable>
                ))
              )}
            </View>

            {/* Care Bookings Section */}
            <View style={{ gap: 10 }}>
              <Text style={styles.sectionHeading}>Care Bookings ({serviceRequests.length})</Text>
              {serviceRequests.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Ionicons name="medical-outline" size={36} color="#94A3B8" />
                  <Text style={styles.emptyTitle}>No Care Bookings</Text>
                  <Text style={styles.emptySub}>Your healthcare and nursing service bookings will appear here.</Text>
                </View>
              ) : (
                serviceRequests.map((req) => (
                  <Pressable
                    key={req.id}
                    onPress={() => router.push({ pathname: '/service-request-details', params: { id: req.id } })}
                    style={({ pressed }) => [styles.card, pressed && styles.pressed]}
                  >
                    <View style={styles.cardTopRow}>
                      <Text style={styles.cardRef} numberOfLines={1}>{req.service?.title || 'Care Booking'}</Text>
                      <View style={styles.statusPill}>
                        <Text style={styles.statusPillText}>{req.status}</Text>
                      </View>
                    </View>
                    <Text style={styles.cardDate}>Ref: #{req.reference} • {new Date(req.createdAt).toLocaleDateString()}</Text>
                  </Pressable>
                ))
              )}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAFAFA',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: '#0F172A',
    fontSize: 17,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 20,
    gap: 20,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  loadingBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: 12,
  },
  loadingText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '500',
  },
  sectionHeading: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '800',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  emptyTitle: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '700',
  },
  emptySub: {
    color: '#64748B',
    fontSize: 12,
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardRef: {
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
  cardAmount: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '800',
  },
  cardDate: {
    color: '#94A3B8',
    fontSize: 11,
  },
});
