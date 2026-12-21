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

export default function HealthcareManagementScreen() {
  const [requests, setRequests] = useState<any[]>([]);
  const [careReports, setCareReports] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchHealthcareData = async () => {
    try {
      const res = await apiRequest<any>('/admin/dashboard').catch(() => null);
      if (res && res.healthcareManagement) {
        if (Array.isArray(res.healthcareManagement.requests)) setRequests(res.healthcareManagement.requests);
        if (Array.isArray(res.healthcareManagement.careReports)) setCareReports(res.healthcareManagement.careReports);
      }
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void fetchHealthcareData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchHealthcareData();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.headerBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Healthcare & Provider Oversight</Text>
        <View style={{ width: 50 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <Text style={styles.pageSubHeading}>
          Oversee healthcare bookings, monitor healthcare provider assignments, service delivery & clinical reports.
        </Text>

        {isLoading ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Fetching healthcare bookings...</Text>
          </View>
        ) : (
          <View style={{ gap: 16 }}>
            {/* Care Requests */}
            <Text style={styles.sectionTitle}>Healthcare Bookings ({requests.length})</Text>
            {requests.map((req) => (
              <View key={req.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.refText}>#{req.reference}</Text>
                  <View style={styles.statusPill}>
                    <Text style={styles.statusPillText}>{req.status}</Text>
                  </View>
                </View>

                <Text style={styles.cardTitle}>{req.serviceTitle}</Text>
                <Text style={styles.cardSub}>Client: {req.clientName}</Text>
                <Text style={styles.cardSub}>Provider: {req.assignedProviderName}</Text>
                {Boolean(req.amountKobo) && (
                  <Text style={styles.payoutText}>Amount: {formatKobo(req.amountKobo)}</Text>
                )}
              </View>
            ))}

            {/* Care Reports */}
            {careReports.length > 0 && (
              <>
                <Text style={styles.sectionTitle}>Submitted Clinical Care Reports ({careReports.length})</Text>
                {careReports.map((cr) => (
                  <View key={cr.id} style={[styles.card, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
                    <Text style={styles.cardTitle}>Report for #{cr.reference}</Text>
                    <Text style={styles.cardSub}>Submitted by: {cr.providerName}</Text>
                    <Text style={styles.cardSub}>Vitals: {cr.vitalsSummary || 'Recorded'}</Text>
                    <Text style={styles.cardSub}>Treatment: {cr.treatmentGiven}</Text>
                  </View>
                ))}
              </>
            )}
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
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16, gap: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  refText: { fontSize: 12, fontWeight: '800', color: colors.primary },
  statusPill: { backgroundColor: '#F1F5F9', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  statusPillText: { fontSize: 10, fontWeight: '800', color: '#475569' },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  cardSub: { fontSize: 12, color: '#64748B' },
  payoutText: { fontSize: 13, fontWeight: '800', color: colors.primary },
});
