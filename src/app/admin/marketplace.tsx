import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiRequest } from '../../services/api';
import { colors, formatKobo } from '../../theme/colors';

export default function MarketplaceManagementScreen() {
  const [orders, setOrders] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchMarketplaceData = async () => {
    try {
      const res = await apiRequest<any>('/admin/dashboard').catch(() => null);
      if (res && res.marketplace) {
        if (Array.isArray(res.marketplace.orders)) setOrders(res.marketplace.orders);
        if (Array.isArray(res.marketplace.products)) setProducts(res.marketplace.products);
      }
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void fetchMarketplaceData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchMarketplaceData();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.headerBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Marketplace & Inventory</Text>
        <View style={{ width: 50 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <Text style={styles.pageSubHeading}>
          Manage medical products, inventory stock levels, customer orders & marketplace revenue.
        </Text>

        {isLoading ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Fetching marketplace data...</Text>
          </View>
        ) : (
          <View style={{ gap: 16 }}>
            {/* Orders */}
            <Text style={styles.sectionTitle}>Recent Marketplace Orders ({orders.length})</Text>
            {orders.map((ord) => (
              <View key={ord.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.refText}>Order #{ord.reference}</Text>
                  <Text style={styles.statusText}>{ord.status}</Text>
                </View>
                <Text style={styles.cardSub}>Client: {ord.clientName}</Text>
                <Text style={styles.priceText}>Total: {formatKobo(ord.totalKobo)}</Text>
              </View>
            ))}

            {/* Products */}
            <Text style={styles.sectionTitle}>Product Catalog ({products.length})</Text>
            {products.map((p) => (
              <View key={p.id} style={styles.card}>
                <Text style={styles.cardTitle}>{p.title}</Text>
                <Text style={styles.cardSub}>Category: {p.category || 'Supplies'} • Price: {formatKobo(p.priceKobo)}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  headerBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  backBtnText: { fontSize: 13, fontWeight: '700', color: colors.primary },
  headerTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 40 },
  pageSubHeading: { fontSize: 12, color: '#64748B', marginBottom: 4 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A', marginTop: 4 },
  centerLoading: { paddingVertical: 40, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, color: '#64748B' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16, gap: 6, borderWidth: 1, borderColor: '#E2E8F0' },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  refText: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  statusText: { fontSize: 11, fontWeight: '800', color: colors.primary },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  cardSub: { fontSize: 12, color: '#64748B' },
  priceText: { fontSize: 13, fontWeight: '800', color: colors.primary },
});
