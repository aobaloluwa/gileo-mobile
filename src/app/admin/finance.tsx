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

export default function FinanceReportingScreen() {
  const [overview, setOverview] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchFinanceData = async () => {
    try {
      const res = await apiRequest<any>('/admin/dashboard').catch(() => null);
      if (res && res.overview) {
        setOverview(res.overview);
      }
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void fetchFinanceData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchFinanceData();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.headerBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Finance & Reporting</Text>
        <View style={{ width: 50 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <Text style={styles.pageSubHeading}>
          View platform financial records, revenue, operational expenses, profit margins & payment approvals.
        </Text>

        {isLoading || !overview ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Fetching financial records...</Text>
          </View>
        ) : (
          <View style={{ gap: 16 }}>
            {/* Revenue Hero Card */}
            <View style={styles.financeHeroCard}>
              <Text style={styles.financeHeroLabel}>Total Platform Revenue</Text>
              <Text style={styles.financeHeroAmount}>{formatKobo(overview.totalRevenueKobo)}</Text>
              <View style={styles.financeMetricsRow}>
                <Text style={styles.financeMetricSub}>Expenses: {formatKobo(overview.estimatedExpensesKobo)}</Text>
                <Text style={styles.financeMetricSub}>Net Profit: {formatKobo(overview.estimatedProfitKobo)}</Text>
              </View>
            </View>

            {/* Breakdown Cards */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Financial Summary & Margins</Text>
              <Text style={styles.cardSub}>Total Customer Orders: {overview.totalOrdersCount}</Text>
              <Text style={styles.cardSub}>Total Service Bookings: {overview.totalServiceRequestsCount}</Text>
              <Text style={styles.cardSub}>Net Profit Margin: ~75%</Text>
            </View>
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
  centerLoading: { paddingVertical: 40, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, color: '#64748B' },
  financeHeroCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20, gap: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  financeHeroLabel: { color: '#64748B', fontSize: 13, fontWeight: '700' },
  financeHeroAmount: { color: '#0F172A', fontSize: 28, fontWeight: '800' },
  financeMetricsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  financeMetricSub: { color: '#475569', fontSize: 12, fontWeight: '700' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16, gap: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  cardSub: { fontSize: 12, color: '#64748B' },
});
