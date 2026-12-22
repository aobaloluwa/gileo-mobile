import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';

export default function OrderSuccessScreen() {
  const params = useLocalSearchParams<{
    orderId?: string;
    requestId?: string;
    reference?: string;
    total?: string;
    items?: string;
    address?: string;
  }>();

  const reference = params.reference || 'GILEO-ORD-88291';
  const total = params.total || '₦0.00';
  const shippingAddressText = params.address || 'Gileo Dispatch Delivery';

  let parsedItems: any[] = [];
  try {
    if (params.items) {
      parsedItems = JSON.parse(params.items);
    }
  } catch {}

  const estimatedDelivery = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toLocaleString(undefined, {
    month: 'numeric',
    day: 'numeric',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Top Header & Delivery Scooter Hero */}
        <View style={styles.heroSection}>
          <View style={styles.scooterIconBox}>
            <Ionicons name="bicycle" size={42} color={colors.primary} />
          </View>
          <Text style={styles.heroTitle}>Order Status</Text>
          <Text style={styles.heroSub}>Your package is on the way</Text>
        </View>

        {/* Purchased Items Card */}
        {parsedItems.length > 0 && (
          <View style={styles.card}>
            {parsedItems.map((item, idx) => (
              <View key={item.id || idx} style={styles.itemRow}>
                <View style={styles.itemThumbBox}>
                  {item.image ? (
                    <Image source={{ uri: item.image }} style={styles.itemPic} />
                  ) : item.icon ? (
                    <Ionicons name={item.icon} size={28} color="#0F172A" />
                  ) : (
                    <Ionicons name="bag-handle" size={28} color="#0F172A" />
                  )}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.itemTitle} numberOfLines={1}>{item.title || 'Medical Supply'}</Text>
                  <Text style={styles.itemSubtitle}>Color : {item.color || 'Standard'} • Size: {item.size || 'Standard'}</Text>
                </View>
                <Text style={styles.itemPrice}>{item.price || total}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Order Summary Card */}
        <View style={styles.card}>
          <Text style={styles.summaryHeading}>Order Summary</Text>

          <View style={styles.summaryLine}>
            <Text style={styles.summaryLabel}>Order ID</Text>
            <Text style={styles.summaryVal}>{reference}</Text>
          </View>

          <View style={styles.summaryLine}>
            <Text style={styles.summaryLabel}>Shipping Address</Text>
            <Text style={styles.summaryVal} numberOfLines={2}>{shippingAddressText}</Text>
          </View>

          <View style={styles.summaryLine}>
            <Text style={styles.summaryLabel}>Tracking ID</Text>
            <Text style={styles.summaryVal}>{reference}</Text>
          </View>

          <View style={styles.summaryLine}>
            <Text style={styles.summaryLabel}>Estimated Delivery Date</Text>
            <Text style={styles.summaryVal}>{estimatedDelivery}</Text>
          </View>
        </View>

        {/* Bottom CTA Button & Status text */}
        <View style={styles.bottomActionContainer}>
          <Pressable
            style={styles.trackOrderBtn}
            onPress={() => {
              if (params.requestId) {
                router.replace({
                  pathname: '/service-request-details',
                  params: { id: params.requestId, reference: reference },
                });
              } else {
                router.replace({
                  pathname: '/order-details',
                  params: { id: params.orderId, reference: reference },
                });
              }
            }}
          >
            <Text style={styles.trackOrderText}>
              {params.requestId ? 'Track Care Booking' : 'Track order'}
            </Text>
          </Pressable>

          <Text style={styles.transitStatusText}>Your order is confirmed and in transit</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAFAFA',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 40,
    gap: 16,
  },
  heroSection: {
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    marginBottom: 8,
  },
  scooterIconBox: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
    borderWidth: 1,
    borderColor: '#FFE4E6',
  },
  heroTitle: {
    color: '#0F172A',
    fontSize: 22,
    fontWeight: '800',
  },
  heroSub: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '500',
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
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  itemThumbBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  itemPic: {
    width: '100%',
    height: '100%',
    borderRadius: 16,
  },
  itemTitle: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '700',
  },
  itemSubtitle: {
    color: '#94A3B8',
    fontSize: 12,
  },
  itemPrice: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
  },
  summaryHeading: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 4,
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
  bottomActionContainer: {
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
  },
  trackOrderBtn: {
    width: '100%',
    height: 54,
    borderRadius: 999,
    backgroundColor: colors.primary, // Updated to brand primary color
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 4,
  },
  trackOrderText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  transitStatusText: {
    color: '#0F172A', // Changed to dark text color
    fontSize: 13,
    fontWeight: '700',
  },
});
