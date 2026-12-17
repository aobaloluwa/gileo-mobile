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
import { colors } from '../theme/colors';

type NotificationItem = {
  id: string;
  title: string;
  body: string;
  icon?: keyof typeof Ionicons.glyphMap;
  iconBg?: string;
  iconColor?: string;
  read: boolean;
  createdAt: string | number;
};

function getDateGroupLabel(dateValue?: string | number | Date): string {
  if (!dateValue) return 'Today';
  const d = new Date(dateValue);
  if (isNaN(d.getTime())) return 'Today';

  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';

  return d.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatNotificationTime(dateValue?: string | number | Date): string {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDetailDate(dateValue?: string | number | Date): string {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  if (isNaN(d.getTime())) return '';
  const dateStr = d.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const timeStr = d.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${dateStr} • ${timeStr}`;
}

export default function NotificationsScreen() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadNotifications = async () => {
    try {
      const res = await apiRequest<NotificationItem[]>('/notifications');
      if (Array.isArray(res)) {
        setNotifications(res);
      }
    } catch {
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadNotifications();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await loadNotifications();
    } finally {
      setRefreshing(false);
    }
  };

  const handleMarkAsRead = async (id: string, currentRead: boolean) => {
    if (currentRead) return;
    try {
      await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
      );
    } catch {}
  };

  // Group notifications by date label ("Today", "Yesterday", etc.)
  const groupedNotifications: { [label: string]: NotificationItem[] } = {};
  notifications.forEach((item) => {
    const label = getDateGroupLabel(item.createdAt);
    if (!groupedNotifications[label]) {
      groupedNotifications[label] = [];
    }
    groupedNotifications[label].push(item);
  });

  const groupKeys = Object.keys(groupedNotifications);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header matching reference mockup: Back arrow, Centered Title, Three dots menu */}
      <View style={styles.headerRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={({ pressed }) => [styles.headerBackButton, pressed && styles.pressed]}
        >
          <Ionicons name="chevron-back" size={24} color="#0F172A" />
        </Pressable>

        <Text style={styles.headerTitle}>Notifications</Text>

        <Pressable
          accessibilityRole="button"
          onPress={() => {}}
          style={({ pressed }) => [styles.headerMenuButton, pressed && styles.pressed]}
        >
          <Ionicons name="ellipsis-vertical" size={20} color="#0F172A" />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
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
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading notifications...</Text>
          </View>
        ) : notifications.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconBox}>
              <Ionicons name="notifications-off-outline" size={36} color="#94A3B8" />
            </View>
            <Text style={styles.emptyTitle}>No notifications yet</Text>
            <Text style={styles.emptySub}>
              Orders, care bookings, tier upgrades, and system updates will appear here automatically with their exact date and time.
            </Text>
          </View>
        ) : (
          groupKeys.map((dateLabel) => (
            <View key={dateLabel} style={styles.sectionGroup}>
              <Text style={styles.sectionDateHeading}>{dateLabel}</Text>

              <View style={styles.sectionCardsList}>
                {groupedNotifications[dateLabel].map((item) => {
                  const timeStr = formatNotificationTime(item.createdAt);
                  const detailDateStr = formatDetailDate(item.createdAt);
                  const isActionable = item.body.toLowerCase().includes('welcome') || item.body.toLowerCase().includes('tour');

                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => handleMarkAsRead(item.id, item.read)}
                      style={({ pressed }) => [
                        styles.notifCard,
                        pressed && styles.pressed,
                      ]}
                    >
                      <View style={styles.notifCardInner}>
                        <View
                          style={[
                            styles.notifIconCircle,
                            { backgroundColor: item.iconBg || '#F5F3FF' },
                          ]}
                        >
                          <Ionicons
                            name={(item.icon as any) || 'calendar-outline'}
                            size={20}
                            color={item.iconColor || '#7C3AED'}
                          />
                        </View>

                        <View style={styles.notifContentCol}>
                          <View style={styles.notifCardTopRow}>
                            <Text style={styles.notifTitle} numberOfLines={1}>
                              {item.title}
                            </Text>
                            <Text style={styles.notifTimeText}>{timeStr}</Text>
                          </View>

                          <Text style={styles.notifBody} numberOfLines={2}>
                            {item.body}
                          </Text>

                          {/* Optional action buttons matching reference bottom card */}
                          {isActionable && (
                            <View style={styles.cardActionsRow}>
                              <Pressable
                                style={styles.actionPrimaryPill}
                                onPress={() => router.push('/(tabs)/services')}
                              >
                                <Text style={styles.actionPrimaryText}>Take a tour</Text>
                              </Pressable>
                              <Pressable
                                style={styles.actionSecondaryPill}
                                onPress={() => handleMarkAsRead(item.id, false)}
                              >
                                <Text style={styles.actionSecondaryText}>No, thanks!</Text>
                              </Pressable>
                            </View>
                          )}
                        </View>

                        {!item.read && !isActionable && (
                          <View style={styles.unreadDotBadge}>
                            <Text style={styles.unreadDotBadgeText}>!</Text>
                          </View>
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  headerBackButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerMenuButton: {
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
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
    gap: 20,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  loadingText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '500',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  emptyIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '700',
  },
  emptySub: {
    color: '#64748B',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  sectionGroup: {
    gap: 10,
  },
  sectionDateHeading: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 2,
  },
  sectionCardsList: {
    gap: 12,
  },
  notifCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  notifCardInner: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  notifIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifContentCol: {
    flex: 1,
    gap: 4,
  },
  notifCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  notifTitle: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
    marginRight: 8,
  },
  notifTimeText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '500',
  },
  notifBody: {
    color: '#64748B',
    fontSize: 12,
    lineHeight: 17,
  },
  unreadDotBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#7C3AED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadDotBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  cardActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  actionPrimaryPill: {
    backgroundColor: '#7C3AED',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  actionPrimaryText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  actionSecondaryPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  actionSecondaryText: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '700',
  },
});
