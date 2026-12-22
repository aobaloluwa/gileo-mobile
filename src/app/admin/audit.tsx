import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiRequest } from '../../services/api';
import { colors } from '../../theme/colors';

type AuditLogItem = {
  id: string;
  actorName: string;
  action: string;
  details: string;
  createdAt: string;
};

type PaginatedAuditResponse = {
  logs: AuditLogItem[];
  totalCount: number;
  page: number;
  totalPages: number;
  hasNextPage: boolean;
};

function formatFullDateTime(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;

    const dateStr = d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    const timeStr = d.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });

    return `${dateStr} • ${timeStr}`;
  } catch {
    return isoString;
  }
}

export default function SystemAdminAuditScreen() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Search & Filters State
  const [searchQuery, setSearchQuery] = useState('');
  const [activeDateFilter, setActiveDateFilter] = useState<'ALL' | 'TODAY' | 'WEEK' | 'MONTH'>('ALL');
  const [dateSort, setDateSort] = useState<'desc' | 'asc'>('desc');

  const fetchLogs = useCallback(
    async (targetPage = 1, isRefresh = false) => {
      if (targetPage > 1) {
        setIsLoadingMore(true);
      } else if (!isRefresh) {
        setIsLoading(true);
      }

      try {
        let startDate: string | undefined;
        let endDate: string | undefined;
        const now = new Date();

        if (activeDateFilter === 'TODAY') {
          const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          startDate = start.toISOString();
        } else if (activeDateFilter === 'WEEK') {
          const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          startDate = start.toISOString();
        } else if (activeDateFilter === 'MONTH') {
          const start = new Date(now.getFullYear(), now.getMonth(), 1);
          startDate = start.toISOString();
        }

        const queryParams = new URLSearchParams();
        queryParams.append('page', targetPage.toString());
        queryParams.append('limit', '20');
        if (searchQuery.trim()) queryParams.append('search', searchQuery.trim());
        if (startDate) queryParams.append('startDate', startDate);
        if (endDate) queryParams.append('endDate', endDate);
        queryParams.append('sort', dateSort);

        const res = await apiRequest<any>(`/admin/audit-logs?${queryParams.toString()}`).catch(() => null);

        let newLogs: AuditLogItem[] = [];
        let total = 0;
        let hasMore = false;

        if (res && Array.isArray(res.logs)) {
          newLogs = res.logs;
          total = res.totalCount || res.logs.length;
          hasMore = Boolean(res.hasNextPage);
        } else if (Array.isArray(res)) {
          newLogs = res;
          total = res.length;
          hasMore = false;
        }

        if (targetPage === 1 || isRefresh) {
          setLogs(newLogs);
        } else {
          setLogs((prev) => [...prev, ...newLogs]);
        }

        setPage(targetPage);
        setTotalCount(total);
        setHasNextPage(hasMore);
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
        setRefreshing(false);
      }
    },
    [searchQuery, activeDateFilter, dateSort],
  );

  useEffect(() => {
    void fetchLogs(1);
  }, [fetchLogs]);

  const onRefresh = () => {
    setRefreshing(true);
    void fetchLogs(1, true);
  };

  const handleLoadMore = () => {
    if (!hasNextPage || isLoadingMore || isLoading) return;
    void fetchLogs(page + 1);
  };

  const renderAuditCard = ({ item }: { item: AuditLogItem }) => (
    <View style={styles.auditLogCard}>
      <View style={styles.cardHeaderRow}>
        <View style={styles.actionBadgePill}>
          <Text style={styles.auditActionText}>{item.action}</Text>
        </View>
        <Text style={styles.auditTimeText}>{formatFullDateTime(item.createdAt)}</Text>
      </View>
      <Text style={styles.auditDetailsText}>{item.details}</Text>
      <Text style={styles.auditActorText}>Actor: {item.actorName}</Text>
    </View>
  );

  const renderHeader = () => (
    <View style={{ gap: 12, marginBottom: 12 }}>
      <Text style={styles.pageSubHeading}>
        Monitor system administration activity, security audit logs & administrative approvals in real-time.
      </Text>

      {/* Live Search Input */}
      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={16} color="#64748B" />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search audit logs by action, details, actor..."
          placeholderTextColor="#94A3B8"
          style={styles.searchInput}
        />
        {searchQuery.length > 0 && (
          <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
            <Ionicons name="close-circle" size={16} color="#64748B" />
          </Pressable>
        )}
      </View>

      {/* Date Filter Pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {[
          { key: 'ALL', label: 'All Audit Logs' },
          { key: 'TODAY', label: 'Today' },
          { key: 'WEEK', label: 'Past 7 Days' },
          { key: 'MONTH', label: 'This Month' },
        ].map((filter) => (
          <TouchableOpacity
            key={filter.key}
            style={[styles.chipPill, activeDateFilter === filter.key && styles.chipPillActive]}
            onPress={() => setActiveDateFilter(filter.key as any)}
          >
            <Text style={[styles.chipPillText, activeDateFilter === filter.key && styles.chipPillTextActive]}>
              {filter.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Counter & Date Sort Toggle */}
      <View style={styles.counterSortRow}>
        <Text style={styles.counterText}>
          Total Recorded: {totalCount} log entry(s)
        </Text>

        <TouchableOpacity
          style={styles.sortToggleBtn}
          onPress={() => setDateSort(dateSort === 'desc' ? 'asc' : 'desc')}
        >
          <Ionicons name="swap-vertical" size={14} color={colors.primary} />
          <Text style={styles.sortToggleBtnText}>
            {dateSort === 'desc' ? 'Newest First' : 'Oldest First'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderFooter = () => {
    if (!isLoadingMore) return <View style={{ height: 20 }} />;
    return (
      <View style={styles.loadMoreFooter}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={styles.loadMoreText}>Loading more audit entries...</Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Page Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity style={styles.backBtnCircle} onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="chevron-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>System Admin & Audit Logs</Text>
        <View style={{ width: 40 }} />
      </View>

      {isLoading ? (
        <View style={styles.centerLoading}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Fetching system audit logs...</Text>
        </View>
      ) : (
        <FlatList
          data={logs}
          keyExtractor={(item) => item.id}
          renderItem={renderAuditCard}
          ListHeaderComponent={renderHeader}
          ListFooterComponent={renderFooter}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="shield-checkmark-outline" size={40} color="#CBD5E1" />
              <Text style={styles.emptyTitle}>No matching audit logs</Text>
              <Text style={styles.emptySub}>Try searching with another keyword or changing the date filter.</Text>
            </View>
          }
          contentContainerStyle={styles.flatListContent}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  headerBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  backBtnCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  flatListContent: { padding: 16, paddingBottom: 40 },
  pageSubHeading: { fontSize: 12, color: '#64748B' },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 20, paddingHorizontal: 14, height: 44, gap: 8 },
  searchInput: { flex: 1, fontSize: 12, color: '#0F172A' },
  chipPill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  chipPillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipPillText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  chipPillTextActive: { color: '#FFFFFF' },
  counterSortRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  counterText: { fontSize: 12, fontWeight: '700', color: '#64748B' },
  sortToggleBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primarySoft, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  sortToggleBtnText: { fontSize: 11, fontWeight: '800', color: colors.primary },
  centerLoading: { paddingVertical: 60, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, color: '#64748B' },
  emptyBox: { paddingVertical: 40, alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 20 },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginTop: 8 },
  emptySub: { fontSize: 12, color: '#64748B', textAlign: 'center', marginTop: 2 },
  auditLogCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, gap: 8, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 10 },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  actionBadgePill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    flexShrink: 1,
  },
  auditActionText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  auditTimeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    flexShrink: 1,
    marginTop: 2,
  },
  auditDetailsText: { fontSize: 12, color: '#0F172A', lineHeight: 17 },
  auditActorText: { fontSize: 11, color: '#64748B', fontStyle: 'italic' },
  loadMoreFooter: { paddingVertical: 16, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  loadMoreText: { fontSize: 12, color: '#64748B', fontWeight: '600' },
});
