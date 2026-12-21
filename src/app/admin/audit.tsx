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
import { colors } from '../../theme/colors';

export default function SystemAdminAuditScreen() {
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAuditLogs = async () => {
    try {
      const res = await apiRequest<any>('/admin/dashboard').catch(() => null);
      if (res && Array.isArray(res.auditLogs)) {
        setAuditLogs(res.auditLogs);
      }
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void fetchAuditLogs();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchAuditLogs();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.headerBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>System Admin & Audit Logs</Text>
        <View style={{ width: 50 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <Text style={styles.pageSubHeading}>
          Monitor system administration activity, security audit logs & administrative approvals.
        </Text>

        {isLoading ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Fetching system audit logs...</Text>
          </View>
        ) : auditLogs.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="shield-checkmark-outline" size={40} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No audit log entries recorded yet</Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {auditLogs.map((log) => (
              <View key={log.id} style={styles.auditLogCard}>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.auditActionText}>{log.action}</Text>
                  <Text style={styles.auditTimeText}>{new Date(log.createdAt).toLocaleTimeString()}</Text>
                </View>
                <Text style={styles.auditDetailsText}>{log.details}</Text>
                <Text style={styles.auditActorText}>Actor: {log.actorName}</Text>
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
  centerLoading: { paddingVertical: 40, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, color: '#64748B' },
  emptyBox: { paddingVertical: 40, alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  auditLogCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, gap: 4, borderWidth: 1, borderColor: '#E2E8F0' },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  auditActionText: { fontSize: 12, fontWeight: '800', color: colors.primary },
  auditTimeText: { fontSize: 11, color: '#94A3B8' },
  auditDetailsText: { fontSize: 12, color: '#0F172A' },
  auditActorText: { fontSize: 11, color: '#64748B', fontStyle: 'italic' },
});
