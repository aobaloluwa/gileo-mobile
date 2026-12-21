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
import { AuthUser, getStoredUser } from '../../services/auth';
import { colors, formatKobo } from '../../theme/colors';
import { AdminChartJS } from '../AdminChartJS';

type ExecutiveData = {
  overview: {
    totalUsers: number;
    verifiedPros: number;
    healthcareProviders: number;
    staffCount: number;
    managersCount: number;
    totalRevenueKobo: number;
    estimatedExpensesKobo: number;
    estimatedProfitKobo: number;
    totalOrdersCount: number;
    totalServiceRequestsCount: number;
  };
  users: Array<{
    id: string;
    displayName: string;
    email: string;
    phoneNumber?: string | null;
    role: string;
    isVerifiedProfessional: boolean;
    isHealthcareProvider: boolean;
    isStaff: boolean;
    isManager: boolean;
    department?: string | null;
    jobTitle?: string | null;
    createdAt: string;
  }>;
  healthcareManagement: {
    requests: Array<{
      id: string;
      reference: string;
      serviceTitle: string;
      clientName: string;
      assignedProviderName: string;
      status: string;
      providerResponse: string;
      amountKobo?: number | null;
      createdAt: string;
      hasCareReport: boolean;
    }>;
    careReports: Array<{
      id: string;
      reference: string;
      providerName: string;
      vitalsSummary?: string | null;
      treatmentGiven: string;
      clinicalNotes: string;
      createdAt: string;
    }>;
  };
  marketplace: {
    products: any[];
    orders: any[];
  };
  community: {
    conversationsCount: number;
    elevateModulesCount: number;
    elevateModules: any[];
  };
  auditLogs: Array<{
    id: string;
    actorName: string;
    action: string;
    details: string;
    createdAt: string;
  }>;
};

export function ExecutiveDashboardSection({ searchQuery = '' }: { searchQuery?: string }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'USERS' | 'STAFF' | 'HEALTHCARE' | 'MARKETPLACE' | 'COMMUNITY' | 'FINANCE' | 'AUDIT'>('OVERVIEW');

  // Executive Data State
  const [execData, setExecData] = useState<ExecutiveData | null>(null);

  // Modals State
  const [showCreateStaffModal, setShowCreateStaffModal] = useState(false);
  const [staffEmail, setStaffEmail] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffDept, setStaffDept] = useState('Operations');
  const [staffJobTitle, setStaffJobTitle] = useState('Operations Officer');
  const [isAppointingManager, setIsAppointingManager] = useState(false);
  const [isSubmittingStaff, setIsSubmittingStaff] = useState(false);

  // Toggle Verification Modal
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [isTogglingVerification, setIsTogglingVerification] = useState(false);

  const fetchExecutiveData = async () => {
    try {
      const u = await getStoredUser();
      setUser(u);

      const res = await apiRequest<ExecutiveData>('/admin/dashboard').catch(() => null);
      if (res) {
        setExecData(res);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchExecutiveData();
  }, []);

  const handleToggleVerification = async (flag: 'isVerifiedProfessional' | 'isHealthcareProvider' | 'isStaff' | 'isManager', currentValue: boolean) => {
    if (!selectedUser) return;
    setIsTogglingVerification(true);

    try {
      await apiRequest('/admin/users/toggle-verification', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId: selectedUser.id,
          [flag]: !currentValue,
        }),
      });

      Alert.alert('Verification Updated', 'User account roles and verification status updated.');
      setSelectedUser(null);
      void fetchExecutiveData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not update verification status.');
    } finally {
      setIsTogglingVerification(false);
    }
  };

  const handleCreateStaffAccount = async () => {
    if (!staffEmail.trim() || !staffName.trim()) {
      Alert.alert('Required Fields', 'Please fill in email and display name.');
      return;
    }

    setIsSubmittingStaff(true);
    try {
      await apiRequest('/admin/staff/create', {
        method: 'POST',
        body: JSON.stringify({
          email: staffEmail.trim(),
          displayName: staffName.trim(),
          department: staffDept.trim(),
          jobTitle: staffJobTitle.trim(),
          isManager: isAppointingManager,
        }),
      });

      Alert.alert('Account Created', `Staff/Manager account created for ${staffEmail}.`);
      setShowCreateStaffModal(false);
      setStaffEmail('');
      setStaffName('');
      void fetchExecutiveData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not create staff account.');
    } finally {
      setIsSubmittingStaff(false);
    }
  };

  if (isLoading || !execData) {
    return (
      <View style={{ paddingVertical: 20, alignItems: 'center', gap: 6 }}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={{ fontSize: 12, color: '#64748B' }}>Loading Executive Master Control Center...</Text>
      </View>
    );
  }

  const { overview, users, healthcareManagement, marketplace, community, auditLogs } = execData;

  return (
    <View style={{ gap: 16, marginTop: 4 }}>
        {/* Master Executive Header */}
        {/* Master Executive Header - Clean Minimalist White Card */}
        <View style={styles.execHeaderCard}>
          <View style={styles.execHeaderTop}>
            <View style={styles.execIconCircle}>
              <Ionicons name="shield-checkmark" size={24} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.execTitle}>Executive Master Control</Text>
              <Text style={styles.execSub}>Founder / CEO / Business Owner Portal</Text>
            </View>
          </View>
        </View>

        {/* Section Tabs Switcher - Clean Vector Icons & Generous Whitespace */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
          {[
            { key: 'OVERVIEW', label: 'Overview', icon: 'pie-chart-outline' },
            { key: 'USERS', label: `Users (${overview.totalUsers})`, icon: 'people-outline' },
            { key: 'STAFF', label: `Staff & Managers (${overview.staffCount + overview.managersCount})`, icon: 'briefcase-outline' },
            { key: 'HEALTHCARE', label: `Healthcare (${overview.totalServiceRequestsCount})`, icon: 'medical-outline' },
            { key: 'MARKETPLACE', label: `Marketplace (${overview.totalOrdersCount})`, icon: 'cart-outline' },
            { key: 'COMMUNITY', label: 'Community & Elevate', icon: 'chatbubbles-outline' },
            { key: 'AUDIT', label: 'Audit Logs', icon: 'shield-checkmark-outline' },
          ].map((tab) => (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabPill, activeTab === tab.key && styles.tabPillActive]}
              onPress={() => setActiveTab(tab.key as any)}
            >
              <Ionicons
                name={tab.icon as any}
                size={14}
                color={activeTab === tab.key ? '#FFFFFF' : '#64748B'}
              />
              <Text style={[styles.tabPillText, activeTab === tab.key && styles.tabPillTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* SECTION A: BUSINESS OVERVIEW (Maintained on Home Page) */}
        <View style={{ gap: 16 }}>
          {/* Revenue & Profit Cards */}
          <View style={styles.financeHeroCard}>
            <Text style={styles.financeHeroLabel}>Total Platform Revenue</Text>
            <Text style={styles.financeHeroAmount}>{formatKobo(overview.totalRevenueKobo)}</Text>
            <View style={styles.financeMetricsRow}>
              <Text style={styles.financeMetricSub}>Expenses: {formatKobo(overview.estimatedExpensesKobo)}</Text>
              <Text style={styles.financeMetricSub}>Profit: {formatKobo(overview.estimatedProfitKobo)}</Text>
            </View>
          </View>

          {/* Platform Metrics Grid */}
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Ionicons name="people" size={20} color={colors.primary} />
              <Text style={styles.statNumber}>{overview.totalUsers}</Text>
              <Text style={styles.statLabel}>Registered Users</Text>
            </View>

            <View style={styles.statCard}>
              <Ionicons name="medical" size={20} color="#2563EB" />
              <Text style={styles.statNumber}>{overview.healthcareProviders}</Text>
              <Text style={styles.statLabel}>Healthcare Providers</Text>
            </View>

            <View style={styles.statCard}>
              <Ionicons name="briefcase" size={20} color="#9333EA" />
              <Text style={styles.statNumber}>{overview.staffCount + overview.managersCount}</Text>
              <Text style={styles.statLabel}>Staff & Managers</Text>
            </View>

            <View style={styles.statCard}>
              <Ionicons name="bag-check" size={20} color="#16A34A" />
              <Text style={styles.statNumber}>{overview.totalOrdersCount + overview.totalServiceRequestsCount}</Text>
              <Text style={styles.statLabel}>Orders & Bookings</Text>
            </View>
          </View>

          {/* Revenue Chart */}
          <View style={styles.chartBox}>
            <Text style={styles.sectionHeading}>Revenue Performance Chart</Text>
            <AdminChartJS
              labels={['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']}
              dataPoints={[120, 190, 300, 500, 750, overview.totalRevenueKobo / 100000]}
            />
          </View>

          {/* CUSTOMER-SERVICES-STYLE EXECUTIVE MANAGEMENT NAVIGATION CARDS (B through H) */}
          <Text style={styles.sectionHeading}>Executive Management & Control</Text>
          <View style={{ gap: 12 }}>
            {/* B. User Management */}
            <TouchableOpacity
              style={styles.pillarCard}
              onPress={() => setActiveTab('USERS')}
              activeOpacity={0.8}
            >
              <View style={styles.pillarIconBox}>
                <Ionicons name="people-outline" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.pillarTitle}>User Management</Text>
                <Text style={styles.pillarSub}>
                  View & manage registered users, verify professionals, healthcare provider apps & roles
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
            </TouchableOpacity>

            {/* C. Staff and Management */}
            <TouchableOpacity
              style={styles.pillarCard}
              onPress={() => setActiveTab('STAFF')}
              activeOpacity={0.8}
            >
              <View style={styles.pillarIconBox}>
                <Ionicons name="briefcase-outline" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.pillarTitle}>Staff & Management Control</Text>
                <Text style={styles.pillarSub}>
                  Create staff accounts, appoint department managers & assign operational responsibilities
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
            </TouchableOpacity>

            {/* D. Healthcare Management */}
            <TouchableOpacity
              style={styles.pillarCard}
              onPress={() => setActiveTab('HEALTHCARE')}
              activeOpacity={0.8}
            >
              <View style={styles.pillarIconBox}>
                <Ionicons name="medical-outline" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.pillarTitle}>Healthcare Management</Text>
                <Text style={styles.pillarSub}>
                  Oversee bookings, monitor providers, service delivery & review clinical care reports
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
            </TouchableOpacity>

            {/* E. Marketplace Management */}
            <TouchableOpacity
              style={styles.pillarCard}
              onPress={() => setActiveTab('MARKETPLACE')}
              activeOpacity={0.8}
            >
              <View style={styles.pillarIconBox}>
                <Ionicons name="cart-outline" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.pillarTitle}>Marketplace Management</Text>
                <Text style={styles.pillarSub}>
                  Manage products, stock levels, orders, pricing & sales revenue
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
            </TouchableOpacity>

            {/* F. Community Management */}
            <TouchableOpacity
              style={styles.pillarCard}
              onPress={() => router.push('/(tabs)/community')}
              activeOpacity={0.8}
            >
              <View style={styles.pillarIconBox}>
                <Ionicons name="chatbubbles-outline" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.pillarTitle}>Community Management</Text>
                <Text style={styles.pillarSub}>
                  Nurses Community, Elevate CPD modules & moderators
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
            </TouchableOpacity>

            {/* G. Finance and Reporting */}
            <TouchableOpacity
              style={styles.pillarCard}
              onPress={() => setActiveTab('FINANCE')}
              activeOpacity={0.8}
            >
              <View style={styles.pillarIconBox}>
                <Ionicons name="cash-outline" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.pillarTitle}>Finance & Reporting</Text>
                <Text style={styles.pillarSub}>
                  View financial records, profit, expenses & transaction approvals
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
            </TouchableOpacity>

            {/* H. System Administration */}
            <TouchableOpacity
              style={styles.pillarCard}
              onPress={() => setActiveTab('AUDIT')}
              activeOpacity={0.8}
            >
              <View style={styles.pillarIconBox}>
                <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.pillarTitle}>System Administration</Text>
                <Text style={styles.pillarSub}>
                  System settings, audit logs & overall platform activity
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
            </TouchableOpacity>
          </View>
        </View>

        {/* DEDICATED FULL SCREEN SEPARATE PAGE MODAL FOR MANAGEMENT SECTIONS (B through H) */}
        <Modal
          visible={activeTab !== 'OVERVIEW'}
          animationType="slide"
          onRequestClose={() => setActiveTab('OVERVIEW')}
        >
          <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
            {/* Top Back Header Bar */}
            <View style={styles.detailHeaderBar}>
              <TouchableOpacity
                style={styles.detailBackBtn}
                onPress={() => setActiveTab('OVERVIEW')}
              >
                <Ionicons name="arrow-back" size={20} color={colors.primary} />
                <Text style={styles.detailBackBtnText}>Back to Overview</Text>
              </TouchableOpacity>

              <Text style={styles.detailHeaderTitle}>
                {activeTab === 'USERS' ? 'User Management' : activeTab === 'STAFF' ? 'Staff & Manager Control' : activeTab === 'HEALTHCARE' ? 'Healthcare Management' : activeTab === 'MARKETPLACE' ? 'Marketplace Control' : activeTab === 'FINANCE' ? 'Finance & Reporting' : 'System Administration'}
              </Text>
            </View>

            <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
              {/* SECTION B: USER MANAGEMENT */}
              {activeTab === 'USERS' && (
                <View style={{ gap: 14 }}>
                  <Text style={styles.sectionHeading}>Registered Users & Verification</Text>
                  {users.map((u) => (
                    <View key={u.id} style={styles.userCard}>
                      <View style={styles.userCardHeader}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.userNameText}>{u.displayName}</Text>
                          <Text style={styles.userEmailText}>{u.email}</Text>
                        </View>
                        <TouchableOpacity
                          style={styles.manageUserBtn}
                          onPress={() => setSelectedUser(u)}
                        >
                          <Ionicons name="settings-outline" size={16} color={colors.primary} />
                          <Text style={styles.manageUserBtnText}>Manage Roles</Text>
                        </TouchableOpacity>
                      </View>

                      {/* Flags Badges */}
                      <View style={styles.badgesRow}>
                        <Text style={styles.roleTagPill}>ROLE: {u.role}</Text>
                        {u.isVerifiedProfessional && <Text style={[styles.roleTagPill, { backgroundColor: '#DBEAFE', color: '#2563EB' }]}>Verified Pro</Text>}
                        {u.isHealthcareProvider && <Text style={[styles.roleTagPill, { backgroundColor: '#DCFCE7', color: '#16A34A' }]}>Healthcare Provider</Text>}
                        {u.isStaff && <Text style={[styles.roleTagPill, { backgroundColor: '#F3E8FF', color: '#9333EA' }]}>Staff</Text>}
                        {u.isManager && <Text style={[styles.roleTagPill, { backgroundColor: '#FEF3C7', color: '#D97706' }]}>Manager</Text>}
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* SECTION C: STAFF & MANAGEMENT */}
              {activeTab === 'STAFF' && (
                <View style={{ gap: 14 }}>
                  <View style={styles.sectionHeaderBetween}>
                    <Text style={styles.sectionHeading}>Staff & Department Heads</Text>
                    <TouchableOpacity
                      style={styles.createStaffBtn}
                      onPress={() => setShowCreateStaffModal(true)}
                    >
                      <Ionicons name="add-circle" size={16} color="#FFFFFF" />
                      <Text style={styles.createStaffBtnText}>+ Create Staff / Manager</Text>
                    </TouchableOpacity>
                  </View>

                  {users.filter((u) => u.isStaff || u.isManager).map((s) => (
                    <View key={s.id} style={styles.userCard}>
                      <View style={styles.userCardHeader}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.userNameText}>{s.displayName}</Text>
                          <Text style={styles.userEmailText}>{s.jobTitle || 'Staff Member'} • {s.department || 'Operations'}</Text>
                        </View>
                        {s.isManager ? (
                          <Text style={[styles.roleTagPill, { backgroundColor: '#FEF3C7', color: '#D97706' }]}>Manager</Text>
                        ) : (
                          <Text style={[styles.roleTagPill, { backgroundColor: '#F3E8FF', color: '#9333EA' }]}>Staff</Text>
                        )}
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* SECTION D: HEALTHCARE MANAGEMENT */}
              {activeTab === 'HEALTHCARE' && (
                <View style={{ gap: 14 }}>
                  <Text style={styles.sectionHeading}>Healthcare Bookings & Care Reports</Text>
                  {healthcareManagement.requests.map((req) => (
                    <View key={req.id} style={styles.userCard}>
                      <View style={styles.userCardHeader}>
                        <Text style={styles.jobRefText}>#{req.reference}</Text>
                        <Text style={styles.statusPillText}>{req.status}</Text>
                      </View>
                      <Text style={styles.userNameText}>{req.serviceTitle}</Text>
                      <Text style={styles.userEmailText}>Client: {req.clientName} • Provider: {req.assignedProviderName}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* SECTION E: MARKETPLACE */}
              {activeTab === 'MARKETPLACE' && (
                <View style={{ gap: 14 }}>
                  <Text style={styles.sectionHeading}>Marketplace Orders & Products</Text>
                  {marketplace.orders.map((ord) => (
                    <View key={ord.id} style={styles.userCard}>
                      <Text style={styles.userNameText}>Order #{ord.reference}</Text>
                      <Text style={styles.userEmailText}>Client: {ord.clientName} • Total: {formatKobo(ord.totalKobo)}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* SECTION G: FINANCE & REPORTING */}
              {activeTab === 'FINANCE' && (
                <View style={{ gap: 14 }}>
                  <Text style={styles.sectionHeading}>Financial Records & Profit Overview</Text>
                  <View style={styles.financeHeroCard}>
                    <Text style={styles.financeHeroLabel}>Total Revenue: {formatKobo(overview.totalRevenueKobo)}</Text>
                    <Text style={styles.financeHeroLabel}>Expenses: {formatKobo(overview.estimatedExpensesKobo)}</Text>
                    <Text style={styles.financeHeroLabel}>Net Profit: {formatKobo(overview.estimatedProfitKobo)}</Text>
                  </View>
                </View>
              )}

              {/* SECTION H: AUDIT LOGS & SETTINGS */}
              {activeTab === 'AUDIT' && (
                <View style={{ gap: 12 }}>
                  <Text style={styles.sectionHeading}>System Audit Logs & Platform Activity</Text>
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
        </Modal>

      {/* MODAL: Manage User Verification & Roles */}
      <Modal visible={Boolean(selectedUser)} transparent animationType="slide" onRequestClose={() => setSelectedUser(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setSelectedUser(null)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Manage User Roles & Verification</Text>
              <TouchableOpacity onPress={() => setSelectedUser(null)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
              <Text style={styles.modalUserName}>{selectedUser?.displayName}</Text>
              <Text style={styles.modalUserEmail}>{selectedUser?.email}</Text>

              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Verified Professional</Text>
                <TouchableOpacity
                  style={[styles.toggleBtn, selectedUser?.isVerifiedProfessional && styles.toggleBtnActive]}
                  onPress={() => handleToggleVerification('isVerifiedProfessional', selectedUser?.isVerifiedProfessional)}
                  disabled={isTogglingVerification}
                >
                  <Text style={styles.toggleBtnText}>{selectedUser?.isVerifiedProfessional ? 'ENABLED' : 'DISABLED'}</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Healthcare Provider</Text>
                <TouchableOpacity
                  style={[styles.toggleBtn, selectedUser?.isHealthcareProvider && styles.toggleBtnActive]}
                  onPress={() => handleToggleVerification('isHealthcareProvider', selectedUser?.isHealthcareProvider)}
                  disabled={isTogglingVerification}
                >
                  <Text style={styles.toggleBtnText}>{selectedUser?.isHealthcareProvider ? 'ENABLED' : 'DISABLED'}</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Internal Staff Member</Text>
                <TouchableOpacity
                  style={[styles.toggleBtn, selectedUser?.isStaff && styles.toggleBtnActive]}
                  onPress={() => handleToggleVerification('isStaff', selectedUser?.isStaff)}
                  disabled={isTogglingVerification}
                >
                  <Text style={styles.toggleBtnText}>{selectedUser?.isStaff ? 'ENABLED' : 'DISABLED'}</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Department Head / Manager</Text>
                <TouchableOpacity
                  style={[styles.toggleBtn, selectedUser?.isManager && styles.toggleBtnActive]}
                  onPress={() => handleToggleVerification('isManager', selectedUser?.isManager)}
                  disabled={isTogglingVerification}
                >
                  <Text style={styles.toggleBtnText}>{selectedUser?.isManager ? 'ENABLED' : 'DISABLED'}</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL: Create Staff Account */}
      <Modal visible={showCreateStaffModal} transparent animationType="slide" onRequestClose={() => setShowCreateStaffModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setShowCreateStaffModal(false)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Staff / Manager Account</Text>
              <TouchableOpacity onPress={() => setShowCreateStaffModal(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
              <Text style={styles.inputLabel}>Staff Email *</Text>
              <TextInput
                value={staffEmail}
                onChangeText={setStaffEmail}
                placeholder="staff@gileomedicals.com"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Full Name *</Text>
              <TextInput
                value={staffName}
                onChangeText={setStaffName}
                placeholder="Full Name"
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Assigned Department</Text>
              <TextInput
                value={staffDept}
                onChangeText={setStaffDept}
                placeholder="Operations, Healthcare Coordination, Finance, HR..."
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Job Title</Text>
              <TextInput
                value={staffJobTitle}
                onChangeText={setStaffJobTitle}
                placeholder="Operations Officer / Clinical Coordinator"
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Appoint as Manager / Department Head</Text>
                <TouchableOpacity
                  style={[styles.toggleBtn, isAppointingManager && styles.toggleBtnActive]}
                  onPress={() => setIsAppointingManager(!isAppointingManager)}
                >
                  <Text style={styles.toggleBtnText}>{isAppointingManager ? 'YES' : 'NO'}</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.submitActionBtn, isSubmittingStaff && { opacity: 0.7 }]}
                onPress={handleCreateStaffAccount}
                disabled={isSubmittingStaff}
              >
                {isSubmittingStaff ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitActionBtnText}>Create / Upgrade Account</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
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
  detailHeaderBar: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 8,
  },
  detailBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailBackBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  detailHeaderTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  execHeaderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  execHeaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  execIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  execTitle: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '800',
  },
  execSub: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  tabRow: {
    gap: 8,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tabPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  tabPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  tabPillTextActive: {
    color: '#FFFFFF',
  },
  financeHeroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  pillarCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  pillarIconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillarTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  pillarSub: {
    fontSize: 11,
    color: '#64748B',
    lineHeight: 16,
    marginTop: 2,
  },
  financeHeroLabel: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '700',
  },
  financeHeroAmount: {
    color: '#0F172A',
    fontSize: 28,
    fontWeight: '800',
  },
  financeMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  financeMetricSub: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700',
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
  chartBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionHeaderBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  userCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  userCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  userNameText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  userEmailText: {
    fontSize: 12,
    color: '#64748B',
  },
  manageUserBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
  },
  manageUserBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  roleTagPill: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primary,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  createStaffBtn: {
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  createStaffBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  jobRefText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  auditLogCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    gap: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  auditActionText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  auditTimeText: {
    fontSize: 11,
    color: '#94A3B8',
  },
  auditDetailsText: {
    fontSize: 12,
    color: '#0F172A',
  },
  auditActorText: {
    fontSize: 11,
    color: '#64748B',
    fontStyle: 'italic',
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
  modalUserName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalUserEmail: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 6,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  toggleLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  toggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  toggleBtnActive: {
    backgroundColor: colors.primary,
  },
  toggleBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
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
  submitActionBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  submitActionBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
