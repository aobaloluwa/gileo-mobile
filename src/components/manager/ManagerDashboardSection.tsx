import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { apiRequest } from '../../services/api';
import { AuthUser, getStoredUser } from '../../services/auth';
import { colors, formatKobo } from '../../theme/colors';

type DepartmentStaffMember = {
  id: string;
  displayName: string;
  email?: string | null;
  department: string;
  jobTitle: string;
};

type TeamTaskItem = {
  id: string;
  title: string;
  description?: string | null;
  department: string;
  assignedToName: string;
  priority: string;
  status: string;
  dueDate?: string | null;
  progressPct: number;
  createdAt: string;
  updates: Array<{ id: string; authorName: string; content: string; createdAt: string }>;
};

type StaffApprovalItem = {
  id: string;
  staffName: string;
  requestType: string;
  title: string;
  details: string;
  amountKobo?: number | null;
  status: string;
  adminNote?: string | null;
  createdAt: string;
};

type EscalationItem = {
  id: string;
  title: string;
  details: string;
  priority: string;
  status: string;
  createdAt: string;
};

type ManagerProfileData = {
  department: string;
  jobTitle: string;
  responsibilities: string;
};

export function ManagerDashboardSection({ searchQuery = '' }: { searchQuery?: string }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Manager Data
  const [profile, setProfile] = useState<ManagerProfileData>({
    department: 'Operations',
    jobTitle: 'Operations Manager',
    responsibilities: 'Supervision of department activities, staff task assignment, approval oversight & executive reporting.',
  });

  const [stats, setStats] = useState({
    completionRatePct: 100,
    teamTasksCount: 0,
    pendingApprovalsCount: 0,
    escalationsCount: 0,
    teamMembersCount: 0,
  });

  const [departmentStaff, setDepartmentStaff] = useState<DepartmentStaffMember[]>([]);
  const [teamTasks, setTeamTasks] = useState<TeamTaskItem[]>([]);
  const [pendingApprovalRequests, setPendingApprovalRequests] = useState<StaffApprovalItem[]>([]);
  const [escalations, setEscalations] = useState<EscalationItem[]>([]);
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'PENDING' | 'IN_PROGRESS' | 'COMPLETED'>('ALL');

  // Modal State: Assign Task to Staff
  const [showAssignTaskModal, setShowAssignTaskModal] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [taskPriority, setTaskPriority] = useState('MEDIUM');
  const [isSubmittingTask, setIsSubmittingTask] = useState(false);

  // Modal State: Respond Staff Approval Request
  const [respondingApproval, setRespondingApproval] = useState<StaffApprovalItem | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const [isRespondingApproval, setIsRespondingApproval] = useState(false);

  // Modal State: Escalate Issue to Executive
  const [showEscalationModal, setShowEscalationModal] = useState(false);
  const [escalationTitle, setEscalationTitle] = useState('');
  const [escalationDetails, setEscalationDetails] = useState('');
  const [escalationPriority, setEscalationPriority] = useState('HIGH');
  const [isSubmittingEscalation, setIsSubmittingEscalation] = useState(false);

  const fetchManagerDashboard = async () => {
    try {
      const u = await getStoredUser();
      setUser(u);

      const res = await apiRequest<any>('/manager/dashboard').catch(() => null);
      if (res) {
        if (res.profile) setProfile(res.profile);
        if (res.stats) setStats(res.stats);
        if (Array.isArray(res.departmentStaff)) {
          setDepartmentStaff(res.departmentStaff);
          if (res.departmentStaff.length > 0 && !selectedStaffId) {
            setSelectedStaffId(res.departmentStaff[0].id);
          }
        }
        if (Array.isArray(res.teamTasks)) setTeamTasks(res.teamTasks);
        if (Array.isArray(res.pendingApprovalRequests)) setPendingApprovalRequests(res.pendingApprovalRequests);
        if (Array.isArray(res.escalations)) setEscalations(res.escalations);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchManagerDashboard();
  }, []);

  const handleCreateManagerTask = async () => {
    if (!taskTitle.trim() || !selectedStaffId) {
      Alert.alert('Required Fields', 'Please enter task title and select a staff member to assign.');
      return;
    }

    setIsSubmittingTask(true);
    try {
      await apiRequest('/manager/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: taskTitle.trim(),
          description: taskDesc.trim(),
          department: profile.department,
          assignedToId: selectedStaffId,
          priority: taskPriority,
        }),
      });

      Alert.alert('Task Assigned', 'Operational task assigned to staff member successfully.');
      setShowAssignTaskModal(false);
      setTaskTitle('');
      setTaskDesc('');
      void fetchManagerDashboard();
    } catch (err: any) {
      Alert.alert('Task Error', err?.message || 'Could not assign task.');
    } finally {
      setIsSubmittingTask(false);
    }
  };

  const handleRespondApprovalRequest = async (status: 'APPROVED' | 'REJECTED') => {
    if (!respondingApproval) return;
    setIsRespondingApproval(true);

    try {
      await apiRequest(`/manager/approval-requests/${respondingApproval.id}/respond`, {
        method: 'POST',
        body: JSON.stringify({ status, adminNote: adminNote.trim() }),
      });

      Alert.alert(
        status === 'APPROVED' ? 'Request Approved' : 'Request Rejected',
        `Staff approval request has been ${status.toLowerCase()}.`,
      );

      setRespondingApproval(null);
      setAdminNote('');
      void fetchManagerDashboard();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not process request response.');
    } finally {
      setIsRespondingApproval(false);
    }
  };

  const handleCreateEscalation = async () => {
    if (!escalationTitle.trim() || !escalationDetails.trim()) {
      Alert.alert('Required Fields', 'Please enter escalation title and details.');
      return;
    }

    setIsSubmittingEscalation(true);
    try {
      await apiRequest('/manager/escalations', {
        method: 'POST',
        body: JSON.stringify({
          title: escalationTitle.trim(),
          details: escalationDetails.trim(),
          priority: escalationPriority,
        }),
      });

      Alert.alert('Issue Escalated', 'Operational issue escalated to Executive Leadership.');
      setShowEscalationModal(false);
      setEscalationTitle('');
      setEscalationDetails('');
      void fetchManagerDashboard();
    } catch (err: any) {
      Alert.alert('Escalation Error', err?.message || 'Failed to escalate issue.');
    } finally {
      setIsSubmittingEscalation(false);
    }
  };

  const handleGenerateDepartmentReport = () => {
    Alert.alert(
      `${profile.department} Department Report`,
      `Performance Summary Generated:\n• Task Completion Rate: ${stats.completionRatePct}%\n• Total Team Tasks: ${stats.teamTasksCount}\n• Pending Approvals: ${stats.pendingApprovalsCount}\n• Escalations: ${stats.escalationsCount}\n\nReport logged and ready for executive review.`,
    );
  };

  // Filter team tasks based on searchQuery and activeFilter
  const filteredTeamTasks = teamTasks.filter((t) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        t.title.toLowerCase().includes(q) ||
        t.assignedToName.toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        t.status.toLowerCase().includes(q);
      if (!matchesSearch) return false;
    }

    if (activeFilter === 'PENDING') return t.status === 'PENDING';
    if (activeFilter === 'IN_PROGRESS') return t.status === 'IN_PROGRESS';
    if (activeFilter === 'COMPLETED') return t.status === 'COMPLETED';
    return true;
  });

  if (isLoading) {
    return (
      <View style={{ paddingVertical: 20, alignItems: 'center', gap: 6 }}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={{ fontSize: 12, color: '#64748B' }}>Loading Department Management Portal...</Text>
      </View>
    );
  }

  return (
    <View style={{ gap: 16, marginTop: 4 }}>
      {/* 1. Department Manager Profile & Supervision Card */}
      <View style={styles.profileCard}>
        <View style={styles.profileHeaderRow}>
          <View style={styles.deptBadgePill}>
            <Ionicons name="ribbon" size={12} color={colors.primary} />
            <Text style={styles.deptBadgeText}>{profile.department} Department</Text>
          </View>

          <View style={styles.managerRolePill}>
            <Text style={styles.managerRolePillText}>GILEO Department Head</Text>
          </View>
        </View>

        <Text style={styles.jobTitleText}>{profile.jobTitle}</Text>
        <Text style={styles.responsibilitiesText}>{profile.responsibilities}</Text>
      </View>

      {/* 2. Departmental Performance Metrics Grid */}
      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Ionicons name="trending-up-outline" size={20} color="#16A34A" />
          <Text style={styles.statNumber}>{stats.completionRatePct}%</Text>
          <Text style={styles.statLabel}>Completion Rate</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="checkbox-outline" size={20} color={colors.primary} />
          <Text style={styles.statNumber}>{stats.teamTasksCount}</Text>
          <Text style={styles.statLabel}>Department Tasks</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="document-text-outline" size={20} color="#D97706" />
          <Text style={styles.statNumber}>{stats.pendingApprovalsCount}</Text>
          <Text style={styles.statLabel}>Pending Approvals</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="alert-circle-outline" size={20} color="#EF4444" />
          <Text style={styles.statNumber}>{stats.escalationsCount}</Text>
          <Text style={styles.statLabel}>Executive Escalations</Text>
        </View>
      </View>

      {/* 3. Manager Quick Action Bar */}
      <View style={styles.actionsBarRow}>
        <TouchableOpacity
          style={styles.primaryActionBtn}
          onPress={() => setShowAssignTaskModal(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="add-circle" size={16} color="#FFFFFF" />
          <Text style={styles.primaryActionBtnText}>Assign Task to Staff</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.escalateBtn}
          onPress={() => setShowEscalationModal(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="warning" size={16} color="#EF4444" />
          <Text style={styles.escalateBtnText}>Escalate Issue</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.reportBtn}
        onPress={handleGenerateDepartmentReport}
        activeOpacity={0.8}
      >
        <Ionicons name="stats-chart" size={16} color={colors.primary} />
        <Text style={styles.reportBtnText}>Generate Department Performance Report</Text>
      </TouchableOpacity>

      {/* 4. Review & Approve Staff Approval Requests (Supervisory Oversight) */}
      {pendingApprovalRequests.length > 0 && (
        <View style={{ gap: 10 }}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Pending Staff Approval Requests ({pendingApprovalRequests.length})</Text>
          </View>

          <View style={{ gap: 10 }}>
            {pendingApprovalRequests.map((req) => (
              <View key={req.id} style={styles.approvalCard}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.requestTypeBadge}>
                    <Text style={styles.requestTypeBadgeText}>{req.requestType}</Text>
                  </View>
                  <Text style={styles.staffNameText}>From: {req.staffName}</Text>
                </View>

                <Text style={styles.approvalTitle}>{req.title}</Text>
                <Text style={styles.approvalDetails}>{req.details}</Text>
                {Boolean(req.amountKobo) && (
                  <Text style={styles.approvalAmount}>Requested Amount: {formatKobo(req.amountKobo!)}</Text>
                )}

                {/* Approve / Reject Buttons */}
                <View style={styles.approvalActionsRow}>
                  <TouchableOpacity
                    style={styles.approveBtn}
                    onPress={() => {
                      setRespondingApproval(req);
                      setAdminNote('');
                    }}
                  >
                    <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
                    <Text style={styles.approveBtnText}>Review & Approve</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.rejectBtn}
                    onPress={() => {
                      setRespondingApproval(req);
                      setAdminNote('');
                    }}
                  >
                    <Ionicons name="close-circle" size={16} color="#EF4444" />
                    <Text style={styles.rejectBtnText}>Reject</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* 5. Monitor Department Tasks & Review Staff Reports */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Department Team Tasks & Progress</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        <TouchableOpacity
          style={[styles.filterPill, activeFilter === 'ALL' && styles.filterPillActive]}
          onPress={() => setActiveFilter('ALL')}
        >
          <Text style={[styles.filterPillText, activeFilter === 'ALL' && styles.filterPillTextActive]}>
            All ({teamTasks.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterPill, activeFilter === 'PENDING' && styles.filterPillActive]}
          onPress={() => setActiveFilter('PENDING')}
        >
          <Text style={[styles.filterPillText, activeFilter === 'PENDING' && styles.filterPillTextActive]}>
            Pending
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterPill, activeFilter === 'IN_PROGRESS' && styles.filterPillActive]}
          onPress={() => setActiveFilter('IN_PROGRESS')}
        >
          <Text style={[styles.filterPillText, activeFilter === 'IN_PROGRESS' && styles.filterPillTextActive]}>
            In Progress
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterPill, activeFilter === 'COMPLETED' && styles.filterPillActive]}
          onPress={() => setActiveFilter('COMPLETED')}
        >
          <Text style={[styles.filterPillText, activeFilter === 'COMPLETED' && styles.filterPillTextActive]}>
            Completed
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {filteredTeamTasks.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="clipboard-outline" size={40} color="#CBD5E1" />
          <Text style={styles.emptyTitle}>No department tasks in this view</Text>
          <Text style={styles.emptySub}>Operational tasks assigned to staff members will appear here.</Text>
        </View>
      ) : (
        <View style={{ gap: 14 }}>
          {filteredTeamTasks.map((task) => {
            const isCompleted = task.status === 'COMPLETED';

            return (
              <View key={task.id} style={styles.taskCard}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.deptTagPill}>
                    <Text style={styles.deptTagText}>Assigned to: {task.assignedToName}</Text>
                  </View>

                  <View
                    style={[
                      styles.priorityPill,
                      task.priority === 'HIGH' || task.priority === 'URGENT'
                        ? { backgroundColor: '#FEF2F2' }
                        : { backgroundColor: '#F1F5F9' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.priorityPillText,
                        task.priority === 'HIGH' || task.priority === 'URGENT'
                          ? { color: '#EF4444' }
                          : { color: '#475569' },
                      ]}
                    >
                      {task.priority} PRIORITY
                    </Text>
                  </View>
                </View>

                <Text style={styles.taskTitle}>{task.title}</Text>
                {task.description && <Text style={styles.taskDesc}>{task.description}</Text>}

                {/* Progress Bar */}
                <View style={styles.progressContainer}>
                  <View style={styles.progressTextRow}>
                    <Text style={styles.progressLabel}>Completion Progress</Text>
                    <Text style={styles.progressPctText}>{task.progressPct}%</Text>
                  </View>
                  <View style={styles.progressBarTrack}>
                    <View
                      style={[
                        styles.progressBarFill,
                        { width: `${Math.min(100, task.progressPct)}%` },
                        isCompleted && { backgroundColor: '#16A34A' },
                      ]}
                    />
                  </View>
                </View>

                {/* Submitted Staff Report Updates */}
                {task.updates.length > 0 && (
                  <View style={styles.updatesFeedBox}>
                    <Text style={styles.updatesFeedTitle}>Staff Progress Report:</Text>
                    <Text style={styles.updatesFeedText} numberOfLines={2}>
                      "{task.updates[0].content}" — <Text style={{ fontStyle: 'italic' }}>{task.updates[0].authorName}</Text>
                    </Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}

      {/* 6. Departmental Escalations Tracker */}
      {escalations.length > 0 && (
        <View style={{ gap: 10, marginTop: 10 }}>
          <Text style={styles.sectionTitle}>Executive Escalations</Text>
          <View style={{ gap: 10 }}>
            {escalations.map((esc) => (
              <View key={esc.id} style={styles.escalationCard}>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.escalationPriorityText}>{esc.priority} PRIORITY ESCALATION</Text>
                  <View style={styles.escalationStatusPill}>
                    <Text style={styles.escalationStatusText}>{esc.status}</Text>
                  </View>
                </View>
                <Text style={styles.approvalTitle}>{esc.title}</Text>
                <Text style={styles.approvalDetails}>{esc.details}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* MODAL: Assign Task to Staff */}
      <Modal visible={showAssignTaskModal} transparent animationType="slide" onRequestClose={() => setShowAssignTaskModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setShowAssignTaskModal(false)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Assign Task to Staff</Text>
              <TouchableOpacity onPress={() => setShowAssignTaskModal(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
              <Text style={styles.inputLabel}>Task Title *</Text>
              <TextInput
                value={taskTitle}
                onChangeText={setTaskTitle}
                placeholder="e.g. Conduct Departmental Compliance Audit"
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Select Assigned Staff Member *</Text>
              <View style={{ gap: 6 }}>
                {departmentStaff.map((staff) => (
                  <TouchableOpacity
                    key={staff.id}
                    style={[styles.staffSelectOption, selectedStaffId === staff.id && styles.staffSelectOptionActive]}
                    onPress={() => setSelectedStaffId(staff.id)}
                  >
                    <Ionicons
                      name={selectedStaffId === staff.id ? 'checkmark-circle' : 'ellipse-outline'}
                      size={18}
                      color={selectedStaffId === staff.id ? colors.primary : '#94A3B8'}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.staffOptionName}>{staff.displayName}</Text>
                      <Text style={styles.staffOptionSub}>{staff.jobTitle} • {staff.department}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Priority Level</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((pri) => (
                  <TouchableOpacity
                    key={pri}
                    style={[styles.chipPill, taskPriority === pri && styles.chipPillActive]}
                    onPress={() => setTaskPriority(pri)}
                  >
                    <Text style={[styles.chipPillText, taskPriority === pri && styles.chipPillTextActive]}>{pri}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Description & Instructions</Text>
              <TextInput
                value={taskDesc}
                onChangeText={setTaskDesc}
                placeholder="Detailed instructions for the assigned staff officer..."
                placeholderTextColor="#94A3B8"
                style={[styles.modalInput, { height: 75 }]}
                multiline
              />

              <TouchableOpacity
                style={[styles.submitActionBtn, isSubmittingTask && { opacity: 0.7 }]}
                onPress={handleCreateManagerTask}
                disabled={isSubmittingTask}
              >
                {isSubmittingTask ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitActionBtnText}>Assign Task to Staff Member</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL: Respond Staff Approval Request */}
      <Modal visible={Boolean(respondingApproval)} transparent animationType="slide" onRequestClose={() => setRespondingApproval(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setRespondingApproval(null)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Review Staff Approval Request</Text>
              <TouchableOpacity onPress={() => setRespondingApproval(null)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: '#0F172A' }}>{respondingApproval?.title}</Text>
              <Text style={{ fontSize: 12, color: '#64748B' }}>
                Requested by: {respondingApproval?.staffName} ({respondingApproval?.requestType})
              </Text>

              <View style={styles.modalSectionBox}>
                <Text style={styles.inputLabel}>Request Details:</Text>
                <Text style={{ fontSize: 13, color: '#334155', lineHeight: 18 }}>{respondingApproval?.details}</Text>
              </View>

              <Text style={styles.inputLabel}>Manager Decision Note (Optional)</Text>
              <TextInput
                value={adminNote}
                onChangeText={setAdminNote}
                placeholder="Add supervisor notes or approval instructions..."
                placeholderTextColor="#94A3B8"
                style={[styles.modalInput, { height: 70 }]}
                multiline
              />

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                <TouchableOpacity
                  style={[styles.modalApproveBtn, isRespondingApproval && { opacity: 0.7 }]}
                  onPress={() => handleRespondApprovalRequest('APPROVED')}
                  disabled={isRespondingApproval}
                >
                  <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                  <Text style={styles.submitActionBtnText}>Approve Request</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalRejectBtn, isRespondingApproval && { opacity: 0.7 }]}
                  onPress={() => handleRespondApprovalRequest('REJECTED')}
                  disabled={isRespondingApproval}
                >
                  <Ionicons name="close-circle" size={18} color="#EF4444" />
                  <Text style={{ color: '#EF4444', fontSize: 14, fontWeight: '700' }}>Reject</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL: Escalate Issue to Executive */}
      <Modal visible={showEscalationModal} transparent animationType="slide" onRequestClose={() => setShowEscalationModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setShowEscalationModal(false)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Escalate Issue to Executive</Text>
              <TouchableOpacity onPress={() => setShowEscalationModal(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
              <Text style={styles.inputLabel}>Escalation Title *</Text>
              <TextInput
                value={escalationTitle}
                onChangeText={setEscalationTitle}
                placeholder="e.g. Critical Supply Chain Delay - Medical Inventory"
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Priority Level</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {['HIGH', 'URGENT', 'CRITICAL'].map((pri) => (
                  <TouchableOpacity
                    key={pri}
                    style={[styles.chipPill, escalationPriority === pri && styles.chipPillActive]}
                    onPress={() => setEscalationPriority(pri)}
                  >
                    <Text style={[styles.chipPillText, escalationPriority === pri && styles.chipPillTextActive]}>{pri}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Issue Details & Executive Assistance Required *</Text>
              <TextInput
                value={escalationDetails}
                onChangeText={setEscalationDetails}
                placeholder="Explain the operational issue requiring executive intervention..."
                placeholderTextColor="#94A3B8"
                style={[styles.modalInput, { height: 90 }]}
                multiline
              />

              <TouchableOpacity
                style={[styles.submitActionBtn, isSubmittingEscalation && { opacity: 0.7 }]}
                onPress={handleCreateEscalation}
                disabled={isSubmittingEscalation}
              >
                {isSubmittingEscalation ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitActionBtnText}>Escalate to Executive Leadership</Text>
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
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  profileHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  deptBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    maxWidth: '100%',
    flexShrink: 1,
  },
  deptBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
    flexShrink: 1,
  },
  managerRolePill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  managerRolePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  jobTitleText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  responsibilitiesText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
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
  actionsBarRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryActionBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
  },
  primaryActionBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  escalateBtn: {
    backgroundColor: '#FEF2F2',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
  },
  escalateBtnText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '700',
  },
  reportBtn: {
    backgroundColor: colors.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
  },
  reportBtnText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  sectionHeaderRow: {
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  approvalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  requestTypeBadge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
  },
  requestTypeBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  staffNameText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  approvalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  approvalDetails: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
  },
  approvalAmount: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
  },
  approvalActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  approveBtn: {
    flex: 1,
    backgroundColor: '#16A34A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  approveBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  rejectBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rejectBtnText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '700',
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
  taskCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  deptTagPill: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
  },
  deptTagText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  priorityPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  priorityPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  taskTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  taskDesc: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
  },
  progressContainer: {
    gap: 6,
    marginTop: 2,
  },
  progressTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  progressPctText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  progressBarTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F1F5F9',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 4,
  },
  updatesFeedBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    gap: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  updatesFeedTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
  },
  updatesFeedText: {
    fontSize: 11,
    color: '#475569',
  },
  escalationCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  escalationPriorityText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#EF4444',
  },
  escalationStatusPill: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  escalationStatusText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#EF4444',
  },
  staffSelectOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  staffSelectOptionActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  staffOptionName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  staffOptionSub: {
    fontSize: 11,
    color: '#64748B',
  },
  chipPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  chipPillActive: {
    backgroundColor: colors.primary,
  },
  chipPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  chipPillTextActive: {
    color: '#FFFFFF',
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
  modalSectionBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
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
  modalApproveBtn: {
    flex: 1,
    backgroundColor: '#16A34A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: 12,
  },
  modalRejectBtn: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
