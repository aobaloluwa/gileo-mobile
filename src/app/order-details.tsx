import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiRequest } from '../services/api';
import { colors, formatKobo } from '../theme/colors';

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

export default function OrderDetailsScreen() {
  const params = useLocalSearchParams<{ id?: string; reference?: string }>();
  const [order, setOrder] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchOrder() {
      try {
        const orders = await apiRequest<any[]>('/shop/orders/mine');
        if (Array.isArray(orders)) {
          const found = orders.find(
            (o) => o.id === params.id || o.reference === params.reference,
          );
          if (found) {
            setOrder(found);
          } else if (orders.length > 0) {
            setOrder(orders[0]);
          }
        }
      } catch {
      } finally {
        setIsLoading(false);
      }
    }
    void fetchOrder();
  }, [params.id, params.reference]);

  const currentStatus = order?.status || 'PAID';
  const activeStepIndex = getStepIndex(currentStatus);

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
        <Text style={styles.headerTitle}>Order Tracking Details</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {isLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading order details...</Text>
          </View>
        ) : !order ? (
          <View style={styles.emptyBox}>
            <Ionicons name="receipt-outline" size={48} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Order not found</Text>
            <Text style={styles.emptySub}>We could not locate this order in your purchase history.</Text>
          </View>
        ) : (
          <View style={{ gap: 16 }}>
            {/* Status Progress Bar / Stepper Card */}
            <View style={styles.card}>
              <View style={styles.statusCardTop}>
                <Text style={styles.cardHeading}>Order Status Progress</Text>
                <View style={styles.statusBadge}>
                  <Text style={styles.statusBadgeText}>{order.status}</Text>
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
                        <Text style={styles.stepSubText}>
                          {idx === 0
                            ? 'Payment confirmed via Paystack'
                            : idx === 1
                            ? 'Preparing items in warehouse'
                            : idx === 2
                            ? 'Quality check & packaging'
                            : idx === 3
                            ? 'Dispatched with Gileo rider'
                            : 'Delivered to recipient'}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Items Summary Card */}
            <View style={styles.card}>
              <Text style={styles.cardHeading}>Purchased Items</Text>
              {Array.isArray(order.items) && order.items.map((item: any, idx: number) => (
                <View key={idx} style={styles.itemRow}>
                  <View style={styles.itemThumb}>
                    <Ionicons name="bag-handle" size={22} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.itemTitle}>{item.titleSnapshot || 'Medical Product'}</Text>
                    <Text style={styles.itemMeta}>Qty: {item.quantity} • Unit: {formatKobo(item.unitPriceKobo)}</Text>
                  </View>
                  <Text style={styles.itemPrice}>{formatKobo(item.unitPriceKobo * item.quantity)}</Text>
                </View>
              ))}
            </View>

            {/* Shipping & Payment Details Card */}
            <View style={styles.card}>
              <Text style={styles.cardHeading}>Summary & Delivery</Text>

              <View style={styles.summaryLine}>
                <Text style={styles.summaryLabel}>Order Reference</Text>
                <Text style={styles.summaryVal}>#{order.reference}</Text>
              </View>

              <View style={styles.summaryLine}>
                <Text style={styles.summaryLabel}>Shipping Address</Text>
                <Text style={styles.summaryVal} numberOfLines={2}>
                  {order.shippingAddress?.address || order.shippingAddress?.name || 'Gileo Medical Dispatch'}
                </Text>
              </View>

              <View style={styles.summaryLine}>
                <Text style={styles.summaryLabel}>Order Date</Text>
                <Text style={styles.summaryVal}>{new Date(order.createdAt).toLocaleString()}</Text>
              </View>

              <View style={[styles.summaryLine, styles.summaryTotalLine]}>
                <Text style={styles.summaryTotalLabel}>Total Paid</Text>
                <Text style={styles.summaryTotalVal}>{formatKobo(order.totalKobo)}</Text>
              </View>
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
    gap: 16,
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
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
  },
  emptyTitle: {
    color: '#0F172A',
    fontSize: 17,
    fontWeight: '800',
  },
  emptySub: {
    color: '#64748B',
    fontSize: 13,
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    gap: 14,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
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
  stepSubText: {
    color: '#64748B',
    fontSize: 12,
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
    width: 44,
    height: 44,
    borderRadius: 14,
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
});
