import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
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
import { AuthUser, getStoredUser } from '../../services/auth';
import { colors, formatKobo } from '../../theme/colors';

type ProviderAssignment = {
  id: string;
  reference: string;
  serviceTitle: string;
  status: string;
  providerResponse: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  preferredDate?: string | null;
  location?: string | null;
  amountKobo?: number | null;
  patientName: string;
  createdAt: string;
  stepName?: string;
  careReport?: any;
};

type AssignmentDetail = {
  id: string;
  reference: string;
  status: string;
  providerResponse: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  service: { title: string; description: string; priceLabel?: string };
  preferredDate?: string | null;
  location?: string | null;
  amountKobo?: number | null;
  customerNote?: string | null;
  adminNote?: string | null;
  client: {
    displayName?: string;
    phoneNumber?: string;
    email?: string;
    onboarding?: any;
  };
  careReport?: any;
};

export function ProviderDashboardSection({ searchQuery = '' }: { searchQuery?: string }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Dashboard state
  const [isAvailable, setIsAvailable] = useState(true);
  const [workingHours, setWorkingHours] = useState('9:00 AM - 5:00 PM WAT');
  const [stats, setStats] = useState({
    pendingAssignmentsCount: 0,
    activeJobsCount: 0,
    completedAssignmentsCount: 0,
    totalEarningsKobo: 0,
  });
  const [assignments, setAssignments] = useState<ProviderAssignment[]>([]);
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'PENDING' | 'ACTIVE' | 'COMPLETED'>('ALL');

  // Job Details & Care Instructions Modal
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [jobDetail, setJobDetail] = useState<AssignmentDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  // Care Report Modal
  const [reportingJobId, setReportingJobId] = useState<string | null>(null);
  const [vitalsSummary, setVitalsSummary] = useState('');
  const [treatmentGiven, setTreatmentGiven] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  // Responding state
  const [respondingJobId, setRespondingJobId] = useState<string | null>(null);

  const fetchProviderDashboard = async () => {
    try {
      const u = await getStoredUser();
      setUser(u);

      const res = await apiRequest<any>('/provider/dashboard').catch(() => null);
      if (res) {
        if (res.availability) {
          setIsAvailable(Boolean(res.availability.isAvailable));
          if (res.availability.workingHours) setWorkingHours(res.availability.workingHours);
        }
        if (res.stats) setStats(res.stats);
        if (Array.isArray(res.assignments)) setAssignments(res.assignments);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchProviderDashboard();
  }, []);

  const handleToggleAvailability = async () => {
    const nextState = !isAvailable;
    setIsAvailable(nextState);
    await apiRequest('/provider/availability', {
      method: 'POST',
      body: JSON.stringify({ isAvailable: nextState, workingHours }),
    }).catch(() => {
      setIsAvailable(!nextState);
    });
  };

  const handleRespondAssignment = async (jobId: string, action: 'ACCEPT' | 'DECLINE') => {
    setRespondingJobId(jobId);
    try {
      const res = await apiRequest<any>(`/provider/assignments/${jobId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });

      Alert.alert(
        action === 'ACCEPT' ? 'Assignment Accepted' : 'Assignment Declined',
        res?.message || (action === 'ACCEPT' ? 'Job accepted. Patient info unlocked.' : 'Assignment declined.'),
      );

      void fetchProviderDashboard();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not process assignment response.');
    } finally {
      setRespondingJobId(null);
    }
  };

  const handleOpenJobDetail = async (jobId: string) => {
    setSelectedJobId(jobId);
    setIsLoadingDetail(true);
    setJobDetail(null);
    try {
      const res = await apiRequest<AssignmentDetail>(`/provider/assignments/${jobId}`);
      setJobDetail(res);
    } catch (err: any) {
      Alert.alert('Privacy Access Notice', err?.message || 'Could not load job details.');
      setSelectedJobId(null);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleSubmitCareReport = async () => {
    if (!reportingJobId || !treatmentGiven.trim() || !clinicalNotes.trim()) {
      Alert.alert('Required Fields', 'Please fill in treatment given and clinical notes before submitting.');
      return;
    }

    setIsSubmittingReport(true);
    try {
      const res = await apiRequest<any>(`/provider/assignments/${reportingJobId}/report`, {
        method: 'POST',
        body: JSON.stringify({
          vitalsSummary: vitalsSummary.trim(),
          treatmentGiven: treatmentGiven.trim(),
          clinicalNotes: clinicalNotes.trim(),
          recommendations: recommendations.trim(),
        }),
      });

      Alert.alert('Report Submitted', res?.message || 'Service report submitted to coordinator.');
      setReportingJobId(null);
      setVitalsSummary('');
      setTreatmentGiven('');
      setClinicalNotes('');
      setRecommendations('');
      void fetchProviderDashboard();
    } catch (err: any) {
      Alert.alert('Submission Error', err?.message || 'Failed to submit service report.');
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const filteredAssignments = assignments.filter((a) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        a.reference.toLowerCase().includes(q) ||
        a.serviceTitle.toLowerCase().includes(q) ||
        a.patientName.toLowerCase().includes(q) ||
        (a.location || '').toLowerCase().includes(q) ||
        a.status.toLowerCase().includes(q) ||
        a.providerResponse.toLowerCase().includes(q);

      if (!matchesSearch) return false;
    }

    if (activeFilter === 'PENDING') return a.providerResponse === 'PENDING';
    if (activeFilter === 'ACTIVE') return a.providerResponse === 'ACCEPTED' && a.status !== 'COMPLETED';
    if (activeFilter === 'COMPLETED') return a.status === 'COMPLETED';
    return true;
  });

  const pendingCount = assignments.filter((a) => a.providerResponse === 'PENDING').length;

  if (user && !user.isHealthcareProvider && user.role !== 'ADMIN' && !user.isExecutive) {
    return (
      <View style={styles.restrictedCardBox}>
        <Ionicons name="shield-outline" size={32} color={colors.primary} />
        <Text style={styles.restrictedTitleText}>Healthcare Provider Approval Required</Text>
        <Text style={styles.restrictedSubText}>
          Healthcare job assignments are restricted strictly to approved GILEO Healthcare Providers. As a Verified Professional, you have access to the Nurses Community & Elevate CPD Hub.
        </Text>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={{ paddingVertical: 20, alignItems: 'center', gap: 6 }}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={{ fontSize: 12, color: '#64748B' }}>Loading Healthcare Provider Portal...</Text>
      </View>
    );
  }

  return (
    <View style={{ gap: 16, marginTop: 4 }}>
      {/* 1. Requested Provider Metric Cards: Pending Response, Active Jobs, Completed, Total Earnings */}
      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Ionicons name="time-outline" size={20} color={colors.primary} />
          <Text style={styles.statNumber}>{stats.pendingAssignmentsCount}</Text>
          <Text style={styles.statLabel}>Pending Response</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="flash-outline" size={20} color="#2563EB" />
          <Text style={styles.statNumber}>{stats.activeJobsCount}</Text>
          <Text style={styles.statLabel}>Active Jobs</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="checkmark-done-circle-outline" size={20} color="#16A34A" />
          <Text style={styles.statNumber}>{stats.completedAssignmentsCount}</Text>
          <Text style={styles.statLabel}>Completed</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="wallet-outline" size={20} color={colors.primary} />
          <Text style={styles.statNumber}>{formatKobo(stats.totalEarningsKobo)}</Text>
          <Text style={styles.statLabel}>Total Earnings</Text>
        </View>
      </View>

      {/* 2. Requested Healthcare Job Assignments Cards Section */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Healthcare Job Assignments</Text>
      </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          <TouchableOpacity
            style={[styles.filterPill, activeFilter === 'ALL' && styles.filterPillActive]}
            onPress={() => setActiveFilter('ALL')}
          >
            <Text style={[styles.filterPillText, activeFilter === 'ALL' && styles.filterPillTextActive]}>
              All ({assignments.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterPill, activeFilter === 'PENDING' && styles.filterPillActive]}
            onPress={() => setActiveFilter('PENDING')}
          >
            <Text style={[styles.filterPillText, activeFilter === 'PENDING' && styles.filterPillTextActive]}>
              Pending ({stats.pendingAssignmentsCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterPill, activeFilter === 'ACTIVE' && styles.filterPillActive]}
            onPress={() => setActiveFilter('ACTIVE')}
          >
            <Text style={[styles.filterPillText, activeFilter === 'ACTIVE' && styles.filterPillTextActive]}>
              Active Jobs ({stats.activeJobsCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterPill, activeFilter === 'COMPLETED' && styles.filterPillActive]}
            onPress={() => setActiveFilter('COMPLETED')}
          >
            <Text style={[styles.filterPillText, activeFilter === 'COMPLETED' && styles.filterPillTextActive]}>
              Completed ({stats.completedAssignmentsCount})
            </Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Assignments List */}
        {filteredAssignments.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="calendar-outline" size={40} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No assignments in this view</Text>
            <Text style={styles.emptySub}>When coordinator assigns a new booking to you, it will appear here.</Text>
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            {filteredAssignments.map((job) => {
              const isPending = job.providerResponse === 'PENDING';
              const isAccepted = job.providerResponse === 'ACCEPTED';
              const isCompleted = job.status === 'COMPLETED';
              const isResponding = respondingJobId === job.id;

              return (
                <View key={job.id} style={styles.jobCard}>
                  <View style={styles.jobCardTop}>
                    <View style={styles.jobRefBadge}>
                      <Text style={styles.jobRefText}>#{job.reference}</Text>
                    </View>

                    <View
                      style={[
                        styles.jobStatusPill,
                        isPending && { backgroundColor: '#FEF3C7' },
                        isAccepted && { backgroundColor: '#DBEAFE' },
                        isCompleted && { backgroundColor: '#DCFCE7' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.jobStatusPillText,
                          isPending && { color: '#D97706' },
                          isAccepted && { color: '#2563EB' },
                          isCompleted && { color: '#16A34A' },
                        ]}
                      >
                        {isPending ? 'PENDING ACCEPTANCE' : isCompleted ? 'COMPLETED' : 'ACCEPTED / IN PROGRESS'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.jobServiceTitle}>{job.serviceTitle}</Text>

                  <View style={styles.jobMetaRow}>
                    <View style={styles.jobMetaItem}>
                      <Ionicons name="person-outline" size={14} color="#64748B" />
                      <Text style={styles.jobMetaText}>{job.patientName}</Text>
                    </View>

                    <View style={styles.jobMetaItem}>
                      <Ionicons name="calendar-outline" size={14} color="#64748B" />
                      <Text style={styles.jobMetaText}>
                        {job.preferredDate ? new Date(job.preferredDate).toLocaleDateString() : 'Scheduled Date'}
                      </Text>
                    </View>
                  </View>

                  {job.location && (
                    <View style={styles.jobMetaItem}>
                      <Ionicons name="location-outline" size={14} color="#64748B" />
                      <Text style={styles.jobMetaText}>{job.location}</Text>
                    </View>
                  )}

                  {Boolean(job.amountKobo) && (
                    <Text style={styles.jobPayoutText}>Payout: {formatKobo(job.amountKobo!)}</Text>
                  )}

                  {/* 6-STEP VISUAL CARE PROGRESS STEPPER */}
                  <View style={styles.stepperContainer}>
                    <Text style={styles.stepperTitle}>Care Assignment Progress ({job.stepName || job.status})</Text>
                    <View style={styles.stepperTrack}>
                      {[
                        { step: 1, label: 'Submitted' },
                        { step: 2, label: 'Assigned' },
                        { step: 3, label: 'Accepted' },
                        { step: 4, label: 'In Progress' },
                        { step: 5, label: 'Report In' },
                        { step: 6, label: 'Completed' },
                      ].map((st) => {
                        const currentStep =
                          job.status === 'COMPLETED'
                            ? 6
                            : job.careReport || job.status === 'UNDER_REVIEW'
                            ? 5
                            : job.status === 'IN_PROGRESS'
                            ? 4
                            : isAccepted
                            ? 3
                            : 2;

                        const isCompletedStep = st.step <= currentStep;
                        const isCurrentStep = st.step === currentStep;

                        return (
                          <View key={st.step} style={styles.stepItemCol}>
                            <View
                              style={[
                                styles.stepDot,
                                isCompletedStep && styles.stepDotPassed,
                                isCurrentStep && styles.stepDotCurrent,
                              ]}
                            >
                              <Text style={[styles.stepDotText, (isCompletedStep || isCurrentStep) && styles.stepDotTextActive]}>
                                {st.step}
                              </Text>
                            </View>
                            <Text
                              style={[styles.stepLabelText, (isCompletedStep || isCurrentStep) && styles.stepLabelTextActive]}
                              numberOfLines={1}
                            >
                              {st.label}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  </View>

                  {/* Actions Bar */}
                  <View style={styles.jobActionsRow}>
                    {isPending ? (
                      <>
                        <TouchableOpacity
                          style={styles.acceptJobBtn}
                          onPress={() => handleRespondAssignment(job.id, 'ACCEPT')}
                          disabled={isResponding}
                        >
                          {isResponding ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <>
                              <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
                              <Text style={styles.acceptJobBtnText}>Accept Assignment</Text>
                            </>
                          )}
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.declineJobBtn}
                          onPress={() => handleRespondAssignment(job.id, 'DECLINE')}
                          disabled={isResponding}
                        >
                          <Ionicons name="close-circle" size={16} color="#EF4444" />
                          <Text style={styles.declineJobBtnText}>Decline</Text>
                        </TouchableOpacity>
                      </>
                    ) : (
                      <>
                        <TouchableOpacity
                          style={styles.viewDetailsBtn}
                          onPress={() => handleOpenJobDetail(job.id)}
                        >
                          <Ionicons name="document-text-outline" size={16} color={colors.primary} />
                          <Text style={styles.viewDetailsBtnText}>View Care Details</Text>
                        </TouchableOpacity>

                        {!isCompleted && (
                          <TouchableOpacity
                            style={styles.submitReportBtn}
                            onPress={() => {
                              setReportingJobId(job.id);
                              setVitalsSummary('');
                              setTreatmentGiven('');
                              setClinicalNotes('');
                              setRecommendations('');
                            }}
                          >
                            <Ionicons name="create-outline" size={16} color="#FFFFFF" />
                            <Text style={styles.submitReportBtnText}>Submit Report</Text>
                          </TouchableOpacity>
                        )}
                      </>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}

      {/* Client Information & Care Instructions Modal */}
      <Modal visible={Boolean(selectedJobId)} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Client & Care Instructions</Text>
              <TouchableOpacity onPress={() => setSelectedJobId(null)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            {isLoadingDetail || !jobDetail ? (
              <View style={{ padding: 30, alignItems: 'center' }}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={{ marginTop: 10, fontSize: 13, color: '#64748B' }}>Fetching patient care details...</Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14 }}>
                {/* Privacy Badge */}
                <View style={styles.privacyBadgeBox}>
                  <Ionicons name="shield-checkmark" size={18} color={colors.primary} />
                  <Text style={styles.privacyBadgeText}>
                    Restricted Patient Info: Accessible exclusively to assigned provider #{jobDetail.reference}.
                  </Text>
                </View>

                {/* Service Overview */}
                <View style={styles.modalSectionBox}>
                  <Text style={styles.modalSectionTitle}>Service Requested</Text>
                  <Text style={styles.modalSectionBold}>{jobDetail.service.title}</Text>
                  <Text style={styles.modalSectionSub}>{jobDetail.service.description}</Text>
                </View>

                {/* Client Contact Info */}
                <View style={styles.modalSectionBox}>
                  <Text style={styles.modalSectionTitle}>Client Information</Text>
                  <View style={{ gap: 6 }}>
                    <Text style={styles.infoRowText}>👤 Name: {jobDetail.client.displayName || 'Client'}</Text>
                    <Text style={styles.infoRowText}>📞 Phone: {jobDetail.client.phoneNumber || 'Provided on booking'}</Text>
                    <Text style={styles.infoRowText}>📍 Address / Location: {jobDetail.location || 'Client residence'}</Text>
                  </View>
                </View>

                {/* Care Onboarding & Notes */}
                {jobDetail.client.onboarding && (
                  <View style={styles.modalSectionBox}>
                    <Text style={styles.modalSectionTitle}>Patient Care Onboarding Notes</Text>
                    <Text style={styles.infoRowText}>Patient: {jobDetail.client.onboarding.patientName}</Text>
                    <Text style={styles.infoRowText}>Condition: {jobDetail.client.onboarding.medicalCondition || 'N/A'}</Text>
                    <Text style={styles.infoRowText}>Instructions: {jobDetail.client.onboarding.careInstructions || 'Standard clinical protocol'}</Text>
                  </View>
                )}

                {/* Submitted Care Report if exists */}
                {jobDetail.careReport && (
                  <View style={[styles.modalSectionBox, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
                    <Text style={[styles.modalSectionTitle, { color: '#16A34A' }]}>Submitted Service Report</Text>
                    <Text style={styles.infoRowText}>Vitals: {jobDetail.careReport.vitalsSummary || 'Recorded'}</Text>
                    <Text style={styles.infoRowText}>Treatment: {jobDetail.careReport.treatmentGiven}</Text>
                    <Text style={styles.infoRowText}>Notes: {jobDetail.careReport.clinicalNotes}</Text>
                  </View>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Service & Care Report Submission Modal */}
      <Modal visible={Boolean(reportingJobId)} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Submit Service & Care Report</Text>
              <TouchableOpacity onPress={() => setReportingJobId(null)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
              <Text style={styles.inputLabel}>Vitals Summary (BP, Pulse, Temp, SpO2)</Text>
              <TextInput
                value={vitalsSummary}
                onChangeText={setVitalsSummary}
                placeholder="e.g. BP: 120/80 mmHg, Pulse: 74 bpm, Temp: 36.6°C"
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Treatment & Care Delivered *</Text>
              <TextInput
                value={treatmentGiven}
                onChangeText={setTreatmentGiven}
                placeholder="e.g. Medication administered, sterile wound dressing changed, mobility exercise"
                placeholderTextColor="#94A3B8"
                style={[styles.modalInput, { height: 60 }]}
                multiline
              />

              <Text style={styles.inputLabel}>Clinical Observations & Notes *</Text>
              <TextInput
                value={clinicalNotes}
                onChangeText={setClinicalNotes}
                placeholder="Detail patient status, response to care, and observations..."
                placeholderTextColor="#94A3B8"
                style={[styles.modalInput, { height: 75 }]}
                multiline
              />

              <Text style={styles.inputLabel}>Recommendations (Optional)</Text>
              <TextInput
                value={recommendations}
                onChangeText={setRecommendations}
                placeholder="Follow-up advice for client or coordinator..."
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              <TouchableOpacity
                style={[styles.submitReportActionBtn, isSubmittingReport && { opacity: 0.7 }]}
                onPress={handleSubmitCareReport}
                disabled={isSubmittingReport}
              >
                {isSubmittingReport ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitReportActionBtnText}>Submit Service Report to Coordinator</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  centerLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  scrollContent: {
    padding: 16,
    gap: 16,
    paddingBottom: 40,
  },
  headerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    gap: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  headerProfileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarInitial: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.primary,
  },
  onlineBadgeDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#22C55E',
    position: 'absolute',
    bottom: 0,
    right: 0,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  providerNameText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  providerBadgeText: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '700',
  },
  availabilityBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  statusDotOnline: {
    backgroundColor: '#22C55E',
  },
  statusDotOffline: {
    backgroundColor: '#94A3B8',
  },
  availabilityTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  workingHoursText: {
    fontSize: 11,
    color: '#64748B',
  },
  availabilityTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
  },
  availabilityTogglePillActive: {
    backgroundColor: colors.primary,
  },
  availabilityPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  availabilityPillTextActive: {
    color: '#FFFFFF',
  },
  pendingAlertBanner: {
    backgroundColor: colors.primary,
    borderRadius: 20,
    padding: 16,
  },
  pendingAlertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pendingAlertTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  pendingAlertSub: {
    color: '#FFFFFF',
    opacity: 0.9,
    fontSize: 12,
    marginTop: 2,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statNumber: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  communityShortcutsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  communityShortcutCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  restrictedCardBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 10,
  },
  restrictedTitleText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  restrictedSubText: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
  shortcutIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  shortcutSub: {
    fontSize: 10,
    color: '#64748B',
  },
  sectionHeaderRow: {
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  filterRow: {
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  emptySub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  jobCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  jobCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  jobRefBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
  },
  jobRefText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
  },
  jobStatusPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  jobStatusPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  jobServiceTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  jobMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  jobMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  jobMetaText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  jobPayoutText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  stepperContainer: {
    gap: 6,
    marginVertical: 4,
  },
  stepperTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
    textTransform: 'uppercase',
  },
  stepperTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    paddingHorizontal: 6,
    paddingVertical: 10,
  },
  stepItemCol: {
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotPassed: {
    backgroundColor: colors.primary,
  },
  stepDotCurrent: {
    backgroundColor: '#2563EB',
  },
  stepDotText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
  },
  stepDotTextActive: {
    color: '#FFFFFF',
  },
  stepLabelText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#94A3B8',
  },
  stepLabelTextActive: {
    color: '#0F172A',
  },
  jobActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  acceptJobBtn: {
    flex: 1,
    backgroundColor: '#16A34A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  acceptJobBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  declineJobBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  declineJobBtnText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '700',
  },
  viewDetailsBtn: {
    flex: 1,
    backgroundColor: colors.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  viewDetailsBtnText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  submitReportBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  submitReportBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
    gap: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  privacyBadgeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primarySoft,
    padding: 10,
    borderRadius: 12,
  },
  privacyBadgeText: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: '700',
    flex: 1,
  },
  modalSectionBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modalSectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  modalSectionBold: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSectionSub: {
    fontSize: 12,
    color: '#475569',
  },
  infoRowText: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '600',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  modalInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0F172A',
  },
  submitReportActionBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  submitReportActionBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
