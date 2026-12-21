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

const CARE_STEPS = [
  { key: 'SUBMITTED', label: 'Request Submitted' },
  { key: 'ACCEPTED', label: 'Booking Confirmed' },
  { key: 'ASSIGNED', label: 'Nurse Assigned' },
  { key: 'IN_PROGRESS', label: 'Care Delivery In Progress' },
  { key: 'REPORT_SUBMITTED', label: 'Clinical Care Report' },
  { key: 'COMPLETED', label: 'Care Completed & Closed' },
];

function getCareStepIndex(req: any): number {
  if (!req) return 0;
  const status = req.status || 'SUBMITTED';
  const pResponse = req.providerResponse || 'PENDING';
  const hasReport = Boolean(req.careReport);

  if (status === 'COMPLETED') return 5;
  if (hasReport || status === 'UNDER_REVIEW') return 4;
  if (status === 'IN_PROGRESS' || pResponse === 'ACCEPTED') return 3;
  if (req.assignedProviderId || req.assignedProvider || status === 'ASSIGNED') return 2;
  if (status === 'ACCEPTED' || status === 'AWAITING_PAYMENT' || status === 'PAID') return 1;
  return 0;
}

export default function ServiceRequestDetailsScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const [request, setRequest] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchRequest() {
      try {
        const requests = await apiRequest<any[]>('/service-requests/mine');
        if (Array.isArray(requests)) {
          const found = requests.find((r) => r.id === params.id);
          if (found) {
            setRequest(found);
          } else if (requests.length > 0) {
            setRequest(requests[0]);
          }
        }
      } catch {
      } finally {
        setIsLoading(false);
      }
    }
    void fetchRequest();
  }, [params.id]);

  const activeStepIndex = getCareStepIndex(request);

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
        <Text style={styles.headerTitle}>Care Booking Details</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {isLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading booking details...</Text>
          </View>
        ) : !request ? (
          <View style={styles.emptyBox}>
            <Ionicons name="medical-outline" size={48} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Booking not found</Text>
            <Text style={styles.emptySub}>We could not locate this healthcare service request.</Text>
          </View>
        ) : (
          <View style={{ gap: 16 }}>
            {/* Status Progress Bar / Stepper Card */}
            <View style={styles.card}>
              <View style={styles.statusCardTop}>
                <Text style={styles.cardHeading}>Booking Progress</Text>
                <View style={styles.statusBadge}>
                  <Text style={styles.statusBadgeText}>{request.status}</Text>
                </View>
              </View>

              <View style={styles.stepperContainer}>
                {CARE_STEPS.map((step, idx) => {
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
                        {idx < CARE_STEPS.length - 1 && (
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
                            ? 'Request submitted to GILEO Medicals'
                            : idx === 1
                            ? 'Care booking reviewed & confirmed'
                            : idx === 2
                            ? (request.assignedProvider?.displayName
                              ? `Nurse ${request.assignedProvider.displayName} assigned`
                              : 'Registered nurse assigned to booking')
                            : idx === 3
                            ? (request.providerResponse === 'ACCEPTED'
                              ? 'Nurse accepted assignment & delivering care'
                              : 'Nurse assigned (awaiting care delivery)')
                            : idx === 4
                            ? (request.careReport ? 'Clinical care report submitted by nurse' : 'Awaiting clinical care report')
                            : 'Clinical care session completed & closed'}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Service Details Card */}
            <View style={styles.card}>
              <Text style={styles.cardHeading}>Service Information</Text>

              <View style={styles.serviceTitleRow}>
                <View style={styles.serviceIconBox}>
                  <Ionicons name="medkit" size={24} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.serviceMainTitle}>{request.service?.title || 'Clinical Healthcare Service'}</Text>
                  <Text style={styles.serviceCategoryText}>Professional Home Nursing & Care</Text>
                </View>
              </View>

              {request.service?.description ? (
                <Text style={styles.serviceDescText}>{request.service.description}</Text>
              ) : null}
            </View>

            {/* Assigned Nurse / Provider Card */}
            {(request.assignedProvider || request.assignedProviderId) && (
              <View style={styles.card}>
                <Text style={styles.cardHeading}>Assigned Care Provider</Text>
                <View style={styles.providerRow}>
                  <View style={styles.providerAvatarBox}>
                    <Ionicons name="person" size={20} color="#059669" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.providerName}>{request.assignedProvider?.displayName || 'GILEO Registered Nurse'}</Text>
                    {request.assignedProvider?.phoneNumber && (
                      <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                        📞 {request.assignedProvider.phoneNumber}
                      </Text>
                    )}
                    <Text style={{ fontSize: 11, fontWeight: '700', color: request.providerResponse === 'ACCEPTED' ? '#16A34A' : '#D97706', marginTop: 3 }}>
                      Status: {request.providerResponse === 'ACCEPTED' ? 'ACCEPTED (Delivering Care)' : 'ASSIGNED (Nurse Alerted)'}
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* Booking Summary Card */}
            <View style={styles.card}>
              <Text style={styles.cardHeading}>Booking Summary</Text>

              <View style={styles.summaryLine}>
                <Text style={styles.summaryLabel}>Reference ID</Text>
                <Text style={styles.summaryVal}>#{request.reference}</Text>
              </View>

              <View style={styles.summaryLine}>
                <Text style={styles.summaryLabel}>Preferred Date</Text>
                <Text style={styles.summaryVal}>
                  {request.preferredDate ? new Date(request.preferredDate).toLocaleDateString() : 'As soon as possible'}
                </Text>
              </View>

              <View style={styles.summaryLine}>
                <Text style={styles.summaryLabel}>Location</Text>
                <Text style={styles.summaryVal} numberOfLines={2}>
                  {request.location || 'Client Residence / Home Care'}
                </Text>
              </View>

              {request.customerNote ? (
                <View style={styles.summaryLine}>
                  <Text style={styles.summaryLabel}>Notes</Text>
                  <Text style={styles.summaryVal} numberOfLines={2}>{request.customerNote}</Text>
                </View>
              ) : null}

              <View style={[styles.summaryLine, styles.summaryTotalLine]}>
                <Text style={styles.summaryTotalLabel}>Care Estimate</Text>
                <Text style={styles.summaryTotalVal}>
                  {request.amountKobo ? formatKobo(request.amountKobo) : 'Custom Estimate'}
                </Text>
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
  serviceTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  serviceIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceMainTitle: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
  },
  serviceCategoryText: {
    color: '#64748B',
    fontSize: 12,
  },
  serviceDescText: {
    color: '#475569',
    fontSize: 13,
    lineHeight: 18,
  },
  providerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  providerAvatarBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  providerName: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '700',
  },
  providerRole: {
    color: '#0284C7',
    fontSize: 12,
    fontWeight: '600',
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
