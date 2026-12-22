import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import { colors, formatKobo } from '../../theme/colors';

type ServiceItem = {
  id: string;
  slug: string;
  title: string;
  description: string;
  audience?: string | null;
  whatIsIncluded?: string | null;
  priceKobo: number;
  priceLabel?: string | null;
  status: string;
};

type ProviderItem = {
  id: string;
  displayName: string;
  email: string;
};

type RequestItem = {
  id: string;
  reference: string;
  serviceTitle: string;
  clientName: string;
  clientPhone?: string | null;
  location?: string | null;
  customerNote?: string | null;
  assignedProviderId?: string | null;
  assignedProviderName: string;
  assignedProviderPhone?: string | null;
  status: string;
  providerResponse: string;
  providerRespondedAt?: string | null;
  amountKobo?: number | null;
  createdAt: string;
  currentStep: number;
  stepName: string;
  onboarding?: {
    id: string;
    patientName: string;
    contactPhone: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
    careNotes?: string | null;
    createdAt: string;
  } | null;
  careReport?: {
    id: string;
    vitalsSummary?: string | null;
    treatmentGiven: string;
    clinicalNotes: string;
    recommendations?: string | null;
    createdAt: string;
  } | null;
};

type CareReportItem = {
  id: string;
  reference: string;
  providerName: string;
  vitalsSummary?: string | null;
  treatmentGiven: string;
  clinicalNotes: string;
  createdAt: string;
};

const WORKFLOW_STEPS = [
  { step: 1, label: 'Submitted' },
  { step: 2, label: 'Assigned' },
  { step: 3, label: 'Accepted' },
  { step: 4, label: 'In Progress' },
  { step: 5, label: 'Report In' },
  { step: 6, label: 'Completed' },
];

export default function HealthcareManagementScreen() {
  const [activeSection, setActiveSection] = useState<'CATALOG' | 'BOOKINGS'>('CATALOG');

  // Healthcare Data
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [providers, setProviders] = useState<ProviderItem[]>([]);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [careReports, setCareReports] = useState<CareReportItem[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal State: Edit/Create Healthcare Service
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [isNewService, setIsNewService] = useState(false);
  const [serviceTitle, setServiceTitle] = useState('');
  const [serviceSlug, setServiceSlug] = useState('');
  const [serviceDesc, setServiceDesc] = useState('');
  const [servicePriceNaira, setServicePriceNaira] = useState('');
  const [serviceAudience, setServiceAudience] = useState('');
  const [serviceIncluded, setServiceIncluded] = useState('');
  const [serviceStatus, setServiceStatus] = useState('PUBLISHED');
  const [isSavingService, setIsSavingService] = useState(false);

  // Modal State: Assign Provider/Nurse
  const [assigningBooking, setAssigningBooking] = useState<RequestItem | null>(null);
  const [nurseSearchQuery, setNurseSearchQuery] = useState('');
  const [selectedProviderId, setSelectedProviderId] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);

  const filteredProviders = providers.filter((p) => {
    if (!nurseSearchQuery.trim()) return true;
    const q = nurseSearchQuery.toLowerCase().trim();
    return p.displayName.toLowerCase().includes(q) || p.email.toLowerCase().includes(q);
  });

  // Modal State: View Care Report & Onboarding
  const [viewingReport, setViewingReport] = useState<CareReportItem | null>(null);
  const [viewingOnboarding, setViewingOnboarding] = useState<any | null>(null);

  // Bookings Search & Filter State
  const [bookingSearchQuery, setBookingSearchQuery] = useState('');
  const [activeBookingFilter, setActiveBookingFilter] = useState<'ALL' | 'SUBMITTED' | 'ASSIGNED' | 'IN_PROGRESS' | 'REPORT_IN' | 'COMPLETED'>('ALL');
  const [bookingDateSort, setBookingDateSort] = useState<'NEWEST' | 'OLDEST'>('NEWEST');

  const fetchHealthcareData = async () => {
    try {
      const res = await apiRequest<any>('/admin/dashboard').catch(() => null);
      if (res && res.healthcareManagement) {
        if (Array.isArray(res.healthcareManagement.services)) setServices(res.healthcareManagement.services);
        if (Array.isArray(res.healthcareManagement.providers)) setProviders(res.healthcareManagement.providers);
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

  const openNewServiceModal = () => {
    setIsNewService(true);
    setEditingService({
      id: '',
      slug: '',
      title: '',
      description: '',
      priceKobo: 2000000,
      status: 'PUBLISHED',
    });
    setServiceTitle('');
    setServiceSlug('');
    setServiceDesc('');
    setServicePriceNaira('20000');
    setServiceAudience('');
    setServiceIncluded('');
    setServiceStatus('PUBLISHED');
  };

  const openEditServiceModal = (srv: ServiceItem) => {
    setIsNewService(false);
    setEditingService(srv);
    setServiceTitle(srv.title);
    setServiceSlug(srv.slug);
    setServiceDesc(srv.description);
    setServicePriceNaira(Math.round(srv.priceKobo / 100).toString());
    setServiceAudience(srv.audience || '');
    setServiceIncluded(srv.whatIsIncluded || '');
    setServiceStatus(srv.status || 'PUBLISHED');
  };

  const handleSaveService = async () => {
    if (!serviceTitle.trim() || !serviceDesc.trim()) {
      Alert.alert('Required Fields', 'Please fill in service title and description.');
      return;
    }

    setIsSavingService(true);
    try {
      const priceNum = parseFloat(servicePriceNaira) || 0;
      const priceKobo = Math.round(priceNum * 100);
      const generatedSlug = serviceSlug.trim() || serviceTitle.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');

      const body = {
        title: serviceTitle.trim(),
        slug: generatedSlug,
        description: serviceDesc.trim(),
        priceKobo,
        priceLabel: `₦${priceNum.toLocaleString()} / session`,
        audience: serviceAudience.trim() || null,
        whatIsIncluded: serviceIncluded.trim() || null,
        status: serviceStatus,
      };

      if (isNewService) {
        await apiRequest('/services', {
          method: 'POST',
          body: JSON.stringify(body),
        });
        Alert.alert('Service Created', 'New healthcare service created and live on customer page!');
      } else {
        await apiRequest(`/services/${editingService?.id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
        Alert.alert('Service Updated', 'Healthcare service updated! Changes reflect live on customer page.');
      }

      setEditingService(null);
      void fetchHealthcareData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not save healthcare service.');
    } finally {
      setIsSavingService(false);
    }
  };

  const handleDeleteService = async (serviceId: string) => {
    Alert.alert('Confirm Delete', 'Are you sure you want to delete this healthcare service from the catalog?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiRequest(`/services/${serviceId}`, { method: 'DELETE' });
            Alert.alert('Deleted', 'Healthcare service removed.');
            void fetchHealthcareData();
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Failed to delete service.');
          }
        },
      },
    ]);
  };

  const [sendingReminderId, setSendingReminderId] = useState<string | null>(null);

  const handleSendReminder = async (requestId: string) => {
    setSendingReminderId(requestId);
    try {
      const res = await apiRequest<any>(`/admin/care-requests/${requestId}/reminder`, {
        method: 'POST',
      });
      Alert.alert('Reminder Sent', res?.message || 'Reminder alert sent to assigned nurse.');
    } catch (err: any) {
      Alert.alert('Reminder Error', err?.message || 'Could not send reminder.');
    } finally {
      setSendingReminderId(null);
    }
  };

  const handleAssignProvider = async () => {
    if (!assigningBooking || !selectedProviderId) {
      Alert.alert('Required', 'Please select a healthcare nurse/provider.');
      return;
    }

    setIsAssigning(true);
    try {
      await apiRequest(`/admin/care-requests/${assigningBooking.id}/assign`, {
        method: 'POST',
        body: JSON.stringify({ providerId: selectedProviderId }),
      });

      Alert.alert('Nurse Assigned', 'Healthcare provider assigned to booking.');
      setAssigningBooking(null);
      void fetchHealthcareData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to assign provider.');
    } finally {
      setIsAssigning(false);
    }
  };

  const handleCloseBooking = async (requestId: string) => {
    try {
      await apiRequest(`/admin/care-requests/${requestId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'COMPLETED' }),
      });

      Alert.alert('Booking Completed', 'Healthcare booking marked completed and closed.');
      void fetchHealthcareData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not close booking.');
    }
  };

  const filteredRequests = requests
    .filter((req) => {
      if (bookingSearchQuery.trim()) {
        const q = bookingSearchQuery.toLowerCase().trim();
        const matchesRef = req.reference.toLowerCase().includes(q);
        const matchesClient = req.clientName.toLowerCase().includes(q);
        const matchesService = req.serviceTitle.toLowerCase().includes(q);
        const matchesNurse = req.assignedProviderName.toLowerCase().includes(q);
        const matchesStatus = req.status.toLowerCase().includes(q);
        if (!matchesRef && !matchesClient && !matchesService && !matchesNurse && !matchesStatus) return false;
      }

      if (activeBookingFilter === 'SUBMITTED') return req.currentStep === 1;
      if (activeBookingFilter === 'ASSIGNED') return req.currentStep === 2;
      if (activeBookingFilter === 'IN_PROGRESS') return req.currentStep === 3 || req.currentStep === 4;
      if (activeBookingFilter === 'REPORT_IN') return req.currentStep === 5;
      if (activeBookingFilter === 'COMPLETED') return req.currentStep === 6;

      return true;
    })
    .sort((a, b) => {
      const timeA = new Date(a.createdAt).getTime();
      const timeB = new Date(b.createdAt).getTime();
      return bookingDateSort === 'NEWEST' ? timeB - timeA : timeA - timeB;
    });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity style={styles.backBtnCircle} onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="chevron-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Healthcare & Provider Oversight</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Section Switcher Pills - 100% Responsive & Premium Design */}
        <View style={styles.sectionPillsRow}>
          <TouchableOpacity
            style={[styles.sectionPillBtn, activeSection === 'CATALOG' && styles.sectionPillBtnActive]}
            onPress={() => setActiveSection('CATALOG')}
            activeOpacity={0.8}
          >
            <Ionicons name="medical" size={17} color={activeSection === 'CATALOG' ? '#FFFFFF' : colors.primary} />
            <Text
              style={[styles.sectionPillText, activeSection === 'CATALOG' && styles.sectionPillTextActive]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              Service Catalog ({services.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.sectionPillBtn, activeSection === 'BOOKINGS' && styles.sectionPillBtnActive]}
            onPress={() => setActiveSection('BOOKINGS')}
            activeOpacity={0.8}
          >
            <Ionicons name="clipboard" size={17} color={activeSection === 'BOOKINGS' ? '#FFFFFF' : colors.primary} />
            <Text
              style={[styles.sectionPillText, activeSection === 'BOOKINGS' && styles.sectionPillTextActive]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              Incoming Orders ({requests.length})
            </Text>
          </TouchableOpacity>
        </View>

        {isLoading ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading healthcare management data...</Text>
          </View>
        ) : activeSection === 'CATALOG' ? (
          /* SECTION 1: HEALTHCARE SERVICE CATALOG MANAGEMENT */
          <View style={{ gap: 14 }}>
            <View style={styles.sectionHeaderBetween}>
              <View>
                <Text style={styles.sectionHeading}>Customer Page Healthcare Services</Text>
                <Text style={styles.pageSubHeading}>Edits made here reflect immediately on the customer booking page.</Text>
              </View>

              <TouchableOpacity style={styles.addServiceBtn} onPress={openNewServiceModal}>
                <Ionicons name="add-circle" size={18} color="#FFFFFF" />
                <Text style={styles.addServiceBtnText}>Add Healthcare Service</Text>
              </TouchableOpacity>
            </View>

            {services.map((srv) => (
              <View key={srv.id} style={styles.serviceCard}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.statusBadge}>
                    <Text style={styles.statusBadgeText}>{srv.status}</Text>
                  </View>
                  <Text style={styles.priceTagText}>{formatKobo(srv.priceKobo)}</Text>
                </View>

                <Text style={styles.serviceTitleText}>{srv.title}</Text>
                <Text style={styles.serviceDescText}>{srv.description}</Text>

                {srv.whatIsIncluded && (
                  <Text style={styles.inclusionsText}>Inclusions: {srv.whatIsIncluded}</Text>
                )}

                {/* Service Card Actions */}
                <View style={styles.serviceActionsRow}>
                  <TouchableOpacity style={styles.editBtn} onPress={() => openEditServiceModal(srv)}>
                    <Ionicons name="create-outline" size={16} color={colors.primary} />
                    <Text style={styles.editBtnText}>Edit Service & Price</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDeleteService(srv.id)}>
                    <Ionicons name="trash-outline" size={16} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        ) : (
          /* SECTION 2: INCOMING HEALTHCARE ORDERS & BOOKINGS (WITH UNCONGESTED SEARCH & FILTERS) */
          <View style={{ gap: 14 }}>
            <Text style={styles.sectionHeading}>Healthcare Assignment Stepper & Booking Oversight</Text>

            {/* Live Booking Search Input */}
            <View style={styles.bookingSearchBox}>
              <Ionicons name="search-outline" size={16} color="#64748B" />
              <TextInput
                value={bookingSearchQuery}
                onChangeText={setBookingSearchQuery}
                placeholder="Search bookings by reference #, client, service, or nurse..."
                placeholderTextColor="#94A3B8"
                style={styles.bookingSearchInput}
              />
              {bookingSearchQuery.length > 0 && (
                <Pressable onPress={() => setBookingSearchQuery('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={16} color="#64748B" />
                </Pressable>
              )}
            </View>

            {/* Booking Workflow Step Filter Pills */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {[
                { key: 'ALL', label: `All Bookings (${requests.length})` },
                { key: 'SUBMITTED', label: `Submitted (${requests.filter((r) => r.currentStep === 1).length})` },
                { key: 'ASSIGNED', label: `Nurse Assigned (${requests.filter((r) => r.currentStep === 2).length})` },
                { key: 'IN_PROGRESS', label: `Care In Progress (${requests.filter((r) => r.currentStep === 3 || r.currentStep === 4).length})` },
                { key: 'REPORT_IN', label: `Report Submitted (${requests.filter((r) => r.currentStep === 5).length})` },
                { key: 'COMPLETED', label: `Completed (${requests.filter((r) => r.currentStep === 6).length})` },
              ].map((filter) => (
                <TouchableOpacity
                  key={filter.key}
                  style={[styles.chipPill, activeBookingFilter === filter.key && styles.chipPillActive]}
                  onPress={() => setActiveBookingFilter(filter.key as any)}
                >
                  <Text style={[styles.chipPillText, activeBookingFilter === filter.key && styles.chipPillTextActive]}>
                    {filter.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Date Sort Toggle Row */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#64748B' }}>
                Showing {filteredRequests.length} booking(s)
              </Text>

              <TouchableOpacity
                style={styles.sortToggleBtn}
                onPress={() => setBookingDateSort(bookingDateSort === 'NEWEST' ? 'OLDEST' : 'NEWEST')}
              >
                <Ionicons name="swap-vertical" size={14} color={colors.primary} />
                <Text style={styles.sortToggleBtnText}>
                  Sort: {bookingDateSort === 'NEWEST' ? 'Newest First' : 'Oldest First'}
                </Text>
              </TouchableOpacity>
            </View>

            {filteredRequests.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="medical-outline" size={40} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>No matching healthcare bookings found</Text>
                <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2, textAlign: 'center' }}>
                  Try searching with another reference # or clearing filters.
                </Text>
              </View>
            ) : (
              filteredRequests.map((req) => (
                <View key={req.id} style={styles.userCard}>
                  {/* Card Header */}
                  <View style={styles.cardHeaderRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.jobRefText}>#{req.reference}</Text>
                      <Text style={styles.userNameText}>{req.serviceTitle}</Text>
                    </View>
                    {Boolean(req.amountKobo) && (
                      <Text style={styles.priceTagText}>{formatKobo(req.amountKobo!)}</Text>
                    )}
                  </View>

                  {/* Client Information */}
                  <View style={styles.clientDetailsBox}>
                    <Text style={styles.clientText}>Client: {req.clientName} {req.clientPhone ? `(${req.clientPhone})` : ''}</Text>
                    <Text style={styles.clientText}>Location: {req.location || 'Client Address'}</Text>
                    {req.customerNote && <Text style={styles.clientNoteText}>Client Note: "{req.customerNote}"</Text>}
                  </View>

                  {/* VISUAL WORKFLOW STEPPER */}
                  <View style={styles.stepperContainer}>
                    <Text style={styles.stepperTitle}>Workflow Progress ({req.stepName})</Text>
                    <View style={styles.stepperTrack}>
                      {WORKFLOW_STEPS.map((st) => {
                        const isCurrent = req.currentStep === st.step;
                        const isPassed = req.currentStep > st.step;
                        return (
                          <View key={st.step} style={styles.stepItemCol}>
                            <View
                              style={[
                                styles.stepDot,
                                isPassed && styles.stepDotPassed,
                                isCurrent && styles.stepDotCurrent,
                              ]}
                            >
                              <Text style={[styles.stepDotText, (isPassed || isCurrent) && styles.stepDotTextActive]}>
                                {st.step}
                              </Text>
                            </View>
                            <Text style={[styles.stepLabelText, (isPassed || isCurrent) && styles.stepLabelTextActive]} numberOfLines={1}>
                              {st.label}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  </View>

                  {/* Provider Status Box */}
                  <View style={styles.providerCardBox}>
                    <Text style={styles.providerBoxTitle}>Assigned Healthcare Provider:</Text>
                    <Text style={styles.providerBoxName}>
                      {req.assignedProviderName} {req.assignedProviderPhone ? `(${req.assignedProviderPhone})` : ''}
                    </Text>
                    <Text style={styles.providerResponseText}>
                      Nurse Response:{' '}
                      <Text
                        style={[
                          styles.responseStatusBadge,
                          req.providerResponse === 'ACCEPTED'
                            ? { color: '#16A34A' }
                            : req.providerResponse === 'DECLINED'
                            ? { color: '#EF4444' }
                            : { color: '#D97706' },
                        ]}
                      >
                        {req.providerResponse === 'ACCEPTED'
                          ? 'ACCEPTED (Client Info Unlocked)'
                          : req.providerResponse === 'DECLINED'
                          ? 'DECLINED (Reassignment Required)'
                          : 'PENDING (Alert Dispatched)'}
                      </Text>
                    </Text>
                  </View>

                  {/* Booking Actions Per Step - Strictly Enforced Rules */}
                  <View style={styles.bookingActionsRow}>
                    {/* 1 & 2. Assign or Reassign Nurse (Locked once accepted by nurse) */}
                    {req.providerResponse === 'ACCEPTED' ? (
                      <View style={styles.lockedNurseBadge}>
                        <Ionicons name="lock-closed" size={14} color="#16A34A" />
                        <Text style={styles.lockedNurseBadgeText}>Nurse Accepted (Assignment Locked)</Text>
                      </View>
                    ) : (
                      <TouchableOpacity
                        style={styles.assignNurseBtn}
                        onPress={() => {
                          setAssigningBooking(req);
                          if (providers.length > 0) setSelectedProviderId(providers[0].id);
                        }}
                      >
                        <Ionicons name="person-add-outline" size={15} color={colors.primary} />
                        <Text style={styles.assignNurseBtnText}>
                          {req.assignedProviderName === 'Unassigned'
                            ? 'Assign Nurse'
                            : req.providerResponse === 'DECLINED'
                            ? 'Reassign Nurse (Declined)'
                            : 'Reassign Nurse'}
                        </Text>
                      </TouchableOpacity>
                    )}

                    {/* Send Reminder to Nurse (Visible when pending response) */}
                    {req.assignedProviderId && req.providerResponse === 'PENDING' && (
                      <TouchableOpacity
                        style={[styles.reminderBtn, sendingReminderId === req.id && { opacity: 0.7 }]}
                        onPress={() => handleSendReminder(req.id)}
                        disabled={sendingReminderId === req.id}
                      >
                        <Ionicons name="notifications-outline" size={15} color="#D97706" />
                        <Text style={styles.reminderBtnText}>
                          {sendingReminderId === req.id ? 'Sending...' : 'Send Reminder Alert'}
                        </Text>
                      </TouchableOpacity>
                    )}

                    {/* View Patient Care Onboarding Details */}
                    {req.onboarding && (
                      <TouchableOpacity
                        style={styles.viewOnboardingBtn}
                        onPress={() => setViewingOnboarding(req.onboarding)}
                      >
                        <Ionicons name="clipboard-outline" size={15} color="#9333EA" />
                        <Text style={styles.viewOnboardingBtnText}>View Care Onboarding</Text>
                      </TouchableOpacity>
                    )}

                    {/* Review Clinical Care Report */}
                    {req.careReport && (
                      <TouchableOpacity
                        style={styles.viewReportBtn}
                        onPress={() => setViewingReport(req.careReport as any)}
                      >
                        <Ionicons name="document-text-outline" size={15} color="#2563EB" />
                        <Text style={styles.viewReportBtnText}>Review Clinical Care Report</Text>
                      </TouchableOpacity>
                    )}

                    {/* Step Authority Indicators for Steps 3 & 4 (Nurse Care Delivery) */}
                    {(req.currentStep === 3 || req.currentStep === 4) && (
                      <View style={styles.stepNoticeBox}>
                        <Ionicons name="medical-outline" size={14} color="#2563EB" />
                        <Text style={styles.stepNoticeText}>
                          Nurse Action In Progress: Nurse is delivering care and will submit the clinical care report.
                        </Text>
                      </View>
                    )}

                    {/* Step Authority Indicator for Step 5 (Report In - Ready for Admin Closure) */}
                    {req.currentStep === 5 && (
                      <View style={[styles.stepNoticeBox, { backgroundColor: '#DCFCE7', borderColor: '#BBF7D0' }]}>
                        <Ionicons name="checkmark-circle-outline" size={14} color="#16A34A" />
                        <Text style={[styles.stepNoticeText, { color: '#16A34A' }]}>
                          Clinical Care Report Submitted! Ready for coordinator review and job closure.
                        </Text>
                      </View>
                    )}

                    {/* Complete & Close Booking (Coordinator Action - Restricted to Step 5) */}
                    {req.status !== 'COMPLETED' && (
                      <TouchableOpacity
                        style={[
                          styles.closeBookingBtn,
                          req.currentStep < 5 && { backgroundColor: '#94A3B8' },
                        ]}
                        onPress={() => {
                          if (req.currentStep < 5) {
                            Alert.alert(
                              'Step Restricted (Awaiting Nurse Action)',
                              'The assigned healthcare nurse must deliver the service and submit their clinical care report first. Once submitted, you can review the report and close the booking.',
                            );
                            return;
                          }
                          handleCloseBooking(req.id);
                        }}
                      >
                        <Ionicons name="checkmark-circle-outline" size={15} color="#FFFFFF" />
                        <Text style={styles.closeBookingBtnText}>Review & Close Booking</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>

      {/* MODAL: Edit or Create Healthcare Service */}
      <Modal visible={Boolean(editingService)} transparent animationType="slide" onRequestClose={() => setEditingService(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setEditingService(null)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{isNewService ? 'Create Healthcare Service' : 'Edit Healthcare Service'}</Text>
              <TouchableOpacity onPress={() => setEditingService(null)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
              <Text style={styles.inputLabel}>Service Title *</Text>
              <TextInput
                value={serviceTitle}
                onChangeText={setServiceTitle}
                placeholder="e.g. Clinical Wound Dressing & Nursing Care"
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Service Slug (URL Identifier)</Text>
              <TextInput
                value={serviceSlug}
                onChangeText={setServiceSlug}
                placeholder="e.g. clinical-wound-dressing"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Indicative Price (₦ Naira) *</Text>
              <TextInput
                value={servicePriceNaira}
                onChangeText={setServicePriceNaira}
                placeholder="e.g. 25000"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Service Description *</Text>
              <TextInput
                value={serviceDesc}
                onChangeText={setServiceDesc}
                placeholder="Detailed clinical service description shown to customers..."
                placeholderTextColor="#94A3B8"
                style={[styles.modalInput, { height: 80 }]}
                multiline
              />

              <Text style={styles.inputLabel}>What Is Included in Service</Text>
              <TextInput
                value={serviceIncluded}
                onChangeText={setServiceIncluded}
                placeholder="e.g. Sterile dressing, registered nurse home visit, vitals check"
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Publish Status</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {['PUBLISHED', 'DRAFT'].map((st) => (
                  <TouchableOpacity
                    key={st}
                    style={[styles.chipPill, serviceStatus === st && styles.chipPillActive]}
                    onPress={() => setServiceStatus(st)}
                  >
                    <Text style={[styles.chipPillText, serviceStatus === st && styles.chipPillTextActive]}>{st}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                style={[styles.submitActionBtn, isSavingService && { opacity: 0.7 }]}
                onPress={handleSaveService}
                disabled={isSavingService}
              >
                {isSavingService ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitActionBtnText}>Save Healthcare Service</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL: Assign Provider/Nurse */}
      <Modal visible={Boolean(assigningBooking)} transparent animationType="slide" onRequestClose={() => setAssigningBooking(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setAssigningBooking(null)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Assign Healthcare Provider / Nurse</Text>
              <TouchableOpacity onPress={() => setAssigningBooking(null)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: '#0F172A' }}>
                Booking #{assigningBooking?.reference} - {assigningBooking?.serviceTitle}
              </Text>

              <Text style={styles.inputLabel}>Select Approved Healthcare Nurse ({providers.length} Available) *</Text>

              {/* Nurse Search Input */}
              <View style={styles.nurseSearchBox}>
                <Ionicons name="search-outline" size={16} color="#64748B" />
                <TextInput
                  value={nurseSearchQuery}
                  onChangeText={setNurseSearchQuery}
                  placeholder="Type to search nurse by name or email..."
                  placeholderTextColor="#94A3B8"
                  style={styles.nurseSearchInput}
                />
                {nurseSearchQuery.length > 0 && (
                  <Pressable onPress={() => setNurseSearchQuery('')} hitSlop={8}>
                    <Ionicons name="close-circle" size={16} color="#64748B" />
                  </Pressable>
                )}
              </View>

              {/* Nurse Selection Radio List */}
              <View style={{ maxHeight: 220, marginTop: 2 }}>
                <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: 220 }}>
                  <View style={{ gap: 8 }}>
                    {filteredProviders.length === 0 ? (
                      <Text style={{ fontSize: 12, color: '#64748B', fontStyle: 'italic', paddingVertical: 12, textAlign: 'center' }}>
                        No approved healthcare nurses found matching "{nurseSearchQuery}".
                      </Text>
                    ) : (
                      filteredProviders.map((p) => {
                        const isSelected = selectedProviderId === p.id;
                        return (
                          <TouchableOpacity
                            key={p.id}
                            style={[styles.providerOptionCard, isSelected && styles.providerOptionCardActive]}
                            onPress={() => setSelectedProviderId(p.id)}
                            activeOpacity={0.7}
                          >
                            <Ionicons
                              name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                              size={20}
                              color={isSelected ? colors.primary : '#CBD5E1'}
                            />
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.providerNameText, isSelected && { color: colors.primary }]}>
                                {p.displayName}
                              </Text>
                              <Text style={styles.providerEmailText}>{p.email}</Text>
                            </View>
                            {isSelected && (
                              <View style={styles.selectedCheckBadge}>
                                <Text style={styles.selectedCheckBadgeText}>SELECTED</Text>
                              </View>
                            )}
                          </TouchableOpacity>
                        );
                      })
                    )}
                  </View>
                </ScrollView>
              </View>

              <TouchableOpacity
                style={[styles.submitActionBtn, isAssigning && { opacity: 0.7 }]}
                onPress={handleAssignProvider}
                disabled={isAssigning}
              >
                {isAssigning ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitActionBtnText}>Confirm Nurse Assignment</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL: View Clinical Care Report */}
      <Modal visible={Boolean(viewingReport)} transparent animationType="slide" onRequestClose={() => setViewingReport(null)}>
        <View style={styles.modalOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setViewingReport(null)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Clinical Care Report (#{viewingReport?.reference})</Text>
              <TouchableOpacity onPress={() => setViewingReport(null)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
              <Text style={styles.inputLabel}>Submitted By: {viewingReport?.providerName}</Text>
              <View style={styles.reportBox}>
                <Text style={styles.reportLabel}>Vitals Summary:</Text>
                <Text style={styles.reportText}>{viewingReport?.vitalsSummary || 'Normal vitals recorded'}</Text>
              </View>
              <View style={styles.reportBox}>
                <Text style={styles.reportLabel}>Treatment Administered:</Text>
                <Text style={styles.reportText}>{viewingReport?.treatmentGiven}</Text>
              </View>
              <View style={styles.reportBox}>
                <Text style={styles.reportLabel}>Clinical Notes & Progress:</Text>
                <Text style={styles.reportText}>{viewingReport?.clinicalNotes}</Text>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* MODAL: View Patient Care Onboarding Information */}
      <Modal visible={Boolean(viewingOnboarding)} transparent animationType="slide" onRequestClose={() => setViewingOnboarding(null)}>
        <View style={styles.modalOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setViewingOnboarding(null)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Patient Care Onboarding Details</Text>
              <TouchableOpacity onPress={() => setViewingOnboarding(null)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
              <View style={styles.reportBox}>
                <Text style={styles.reportLabel}>Patient Full Name:</Text>
                <Text style={styles.reportText}>{viewingOnboarding?.patientName}</Text>
              </View>

              <View style={styles.reportBox}>
                <Text style={styles.reportLabel}>Patient Contact Phone:</Text>
                <Text style={styles.reportText}>{viewingOnboarding?.contactPhone}</Text>
              </View>

              <View style={styles.reportBox}>
                <Text style={styles.reportLabel}>Emergency Contact Person:</Text>
                <Text style={styles.reportText}>
                  {viewingOnboarding?.emergencyContactName} ({viewingOnboarding?.emergencyContactPhone})
                </Text>
              </View>

              {viewingOnboarding?.careNotes && (
                <View style={styles.reportBox}>
                  <Text style={styles.reportLabel}>Clinical Care Notes & Special Health Instructions:</Text>
                  <Text style={styles.reportText}>{viewingOnboarding?.careNotes}</Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  headerBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  backBtnCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 40 },
  pageSubHeading: { fontSize: 12, color: '#64748B', marginBottom: 2 },
  sectionPillsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 6,
  },
  sectionPillBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  sectionPillBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  sectionPillText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#334155',
    flexShrink: 1,
  },
  sectionPillTextActive: {
    color: '#FFFFFF',
  },
  sectionHeading: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  bookingSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
  },
  bookingSearchInput: {
    flex: 1,
    fontSize: 12,
    color: '#0F172A',
  },
  sortToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  sortToggleBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  sectionHeaderBetween: { gap: 8 },
  emptyBox: {
    paddingVertical: 40,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 8,
  },
  addServiceBtn: { backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 13, borderRadius: 24, marginTop: 2 },
  addServiceBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  centerLoading: { paddingVertical: 40, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, color: '#64748B' },
  serviceCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, gap: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusBadge: { backgroundColor: colors.primarySoft, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  statusBadgeText: { fontSize: 11, fontWeight: '800', color: colors.primary },
  priceTagText: { fontSize: 14, fontWeight: '800', color: colors.primary },
  serviceTitleText: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  serviceDescText: { fontSize: 12, color: '#475569', lineHeight: 17 },
  inclusionsText: { fontSize: 11, color: '#64748B', fontStyle: 'italic' },
  serviceActionsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  editBtn: { flex: 1, backgroundColor: colors.primarySoft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 20 },
  editBtnText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  deleteBtn: { backgroundColor: '#FEF2F2', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 20 },
  userCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, gap: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  bookingActionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%', gap: 14 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  inputLabel: { fontSize: 12, fontWeight: '700', color: '#334155' },
  modalInput: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, fontSize: 13, color: '#0F172A' },
  assignNurseBtn: { backgroundColor: colors.primarySoft, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20 },
  assignNurseBtnText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  lockedNurseBadge: {
    backgroundColor: '#DCFCE7',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
  },
  lockedNurseBadgeText: {
    color: '#16A34A',
    fontSize: 12,
    fontWeight: '800',
  },
  reminderBtn: {
    backgroundColor: '#FEF3C7',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
  },
  reminderBtnText: {
    color: '#D97706',
    fontSize: 12,
    fontWeight: '700',
  },
  viewReportBtn: { backgroundColor: '#DBEAFE', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20 },
  viewReportBtnText: { color: '#2563EB', fontSize: 12, fontWeight: '700' },
  closeBookingBtn: { backgroundColor: '#16A34A', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20 },
  closeBookingBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  chipPill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#F1F5F9' },
  chipPillActive: { backgroundColor: colors.primary },
  chipPillText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  chipPillTextActive: { color: '#FFFFFF' },
  submitActionBtn: { backgroundColor: colors.primary, paddingVertical: 14, borderRadius: 24, alignItems: 'center', marginTop: 8 },
  submitActionBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  clientDetailsBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    gap: 2,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  clientText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  clientNoteText: {
    fontSize: 11,
    color: '#64748B',
    fontStyle: 'italic',
    marginTop: 2,
  },
  stepperContainer: {
    gap: 8,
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
  providerCardBox: {
    backgroundColor: '#FFF0F0',
    borderRadius: 12,
    padding: 10,
    gap: 3,
    borderWidth: 1,
    borderColor: '#FFE0E0',
  },
  providerBoxTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  providerBoxName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  providerResponseText: {
    fontSize: 11,
    color: '#475569',
  },
  responseStatusBadge: {
    fontWeight: '800',
  },
  stepNoticeBox: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 12,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepNoticeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
    flex: 1,
  },
  jobRefText: { fontSize: 13, fontWeight: '800', color: colors.primary },
  statusPill: { backgroundColor: '#F1F5F9', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  statusPillText: { fontSize: 10, fontWeight: '800', color: '#475569' },
  userNameText: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  userEmailText: { fontSize: 12, color: '#64748B' },
  payoutText: { fontSize: 13, fontWeight: '800', color: colors.primary },
  providerOptionCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 12 },
  providerOptionCardActive: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  nurseSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    paddingHorizontal: 12,
    height: 40,
    gap: 6,
  },
  nurseSearchInput: {
    flex: 1,
    fontSize: 12,
    color: '#0F172A',
  },
  selectedCheckBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  selectedCheckBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  providerNameText: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  providerEmailText: { fontSize: 12, color: '#64748B' },
  viewOnboardingBtn: {
    backgroundColor: '#F3E8FF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
  },
  viewOnboardingBtnText: {
    color: '#9333EA',
    fontSize: 12,
    fontWeight: '700',
  },
  reportBox: { backgroundColor: '#F8FAFC', borderRadius: 16, padding: 14, gap: 4, borderWidth: 1, borderColor: '#E2E8F0' },
  reportLabel: { fontSize: 12, fontWeight: '800', color: colors.primary },
  reportText: { fontSize: 12, color: '#334155', lineHeight: 17 },
});
