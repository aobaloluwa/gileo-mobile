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

type StaffTaskItem = {
  id: string;
  title: string;
  description?: string | null;
  department: string;
  priority: string;
  status: string;
  dueDate?: string | null;
  progressPct: number;
  createdAt: string;
  updates: Array<{ id: string; authorName: string; content: string; createdAt: string }>;
};

type StaffApprovalItem = {
  id: string;
  requestType: string;
  title: string;
  details: string;
  amountKobo?: number | null;
  status: string;
  adminNote?: string | null;
  createdAt: string;
};

type StaffProfileData = {
  department: string;
  jobTitle: string;
  supervisorName: string;
  responsibilities: string;
};

export function StaffDashboardSection({ searchQuery = '' }: { searchQuery?: string }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Staff Data
  const [profile, setProfile] = useState<StaffProfileData>({
    department: 'Operations',
    jobTitle: 'Internal Staff Officer',
    supervisorName: 'GILEO Operations Directorate',
    responsibilities: 'Internal operations, departmental reporting & customer service coordination.',
  });

  const [stats, setStats] = useState({
    totalTasksCount: 0,
    pendingTasksCount: 0,
    inProgressTasksCount: 0,
    completedTasksCount: 0,
    pendingApprovalsCount: 0,
  });

  const [tasks, setTasks] = useState<StaffTaskItem[]>([]);
  const [approvalRequests, setApprovalRequests] = useState<StaffApprovalItem[]>([]);
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'PENDING' | 'IN_PROGRESS' | 'COMPLETED'>('ALL');

  // Task Update Modal State
  const [selectedTask, setSelectedTask] = useState<StaffTaskItem | null>(null);
  const [updateContent, setUpdateContent] = useState('');
  const [newProgress, setNewProgress] = useState(50);
  const [isSavingUpdate, setIsSavingUpdate] = useState(false);

  // Submit Approval Request Modal State
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [requestType, setRequestType] = useState('Expense Reimbursement');
  const [requestTitle, setRequestTitle] = useState('');
  const [requestDetails, setRequestDetails] = useState('');
  const [requestAmountKobo, setRequestAmountKobo] = useState('');
  const [isSubmittingApproval, setIsSubmittingApproval] = useState(false);

  const fetchStaffDashboard = async () => {
    try {
      const u = await getStoredUser();
      setUser(u);

      const res = await apiRequest<any>('/staff/dashboard').catch(() => null);
      if (res) {
        if (res.profile) setProfile(res.profile);
        if (res.stats) setStats(res.stats);
        if (Array.isArray(res.tasks)) setTasks(res.tasks);
        if (Array.isArray(res.approvalRequests)) setApprovalRequests(res.approvalRequests);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchStaffDashboard();
  }, []);

  const handleUpdateTaskStatus = async (taskId: string, nextStatus: string, pct?: number) => {
    try {
      await apiRequest(`/staff/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, progressPct: pct ?? (nextStatus === 'COMPLETED' ? 100 : 50) }),
      });
      void fetchStaffDashboard();
    } catch (err: any) {
      Alert.alert('Update Failed', err?.message || 'Could not update task status.');
    }
  };

  const handlePostTaskReport = async () => {
    if (!selectedTask || !updateContent.trim()) {
      Alert.alert('Required', 'Please enter your task update or report content.');
      return;
    }

    setIsSavingUpdate(true);
    try {
      await apiRequest(`/staff/tasks/${selectedTask.id}/updates`, {
        method: 'POST',
        body: JSON.stringify({ content: updateContent.trim() }),
      });

      // Also update progress percentage
      await apiRequest(`/staff/tasks/${selectedTask.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ progressPct: newProgress, status: newProgress >= 100 ? 'COMPLETED' : 'IN_PROGRESS' }),
      }).catch(() => {});

      Alert.alert('Update Submitted', 'Your task update and report have been logged.');
      setSelectedTask(null);
      setUpdateContent('');
      void fetchStaffDashboard();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to log update.');
    } finally {
      setIsSavingUpdate(false);
    }
  };

  const handleSubmitApprovalRequest = async () => {
    if (!requestTitle.trim() || !requestDetails.trim()) {
      Alert.alert('Required Fields', 'Please fill in request title and details.');
      return;
    }

    setIsSubmittingApproval(true);
    try {
      const amountNum = parseFloat(requestAmountKobo) || 0;
      await apiRequest('/staff/approval-requests', {
        method: 'POST',
        body: JSON.stringify({
          requestType,
          title: requestTitle.trim(),
          details: requestDetails.trim(),
          amountKobo: amountNum > 0 ? Math.round(amountNum * 100) : null,
        }),
      });

      Alert.alert('Request Submitted', 'Operational approval request submitted to supervisor/admin.');
      setShowApprovalModal(false);
      setRequestTitle('');
      setRequestDetails('');
      setRequestAmountKobo('');
      void fetchStaffDashboard();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to submit approval request.');
    } finally {
      setIsSubmittingApproval(false);
    }
  };

  // Filter tasks based on searchQuery and activeFilter
  const filteredTasks = tasks.filter((t) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        t.title.toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q) ||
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
        <Text style={{ fontSize: 12, color: '#64748B' }}>Loading Internal Staff Portal...</Text>
      </View>
    );
  }

  return (
    <View style={{ gap: 16, marginTop: 4 }}>
      {/* 1. Internal Staff Department & Job Title Card */}
      <View style={styles.profileCard}>
        <View style={styles.profileHeaderRow}>
          <View style={styles.deptBadgePill}>
            <Ionicons name="briefcase" size={12} color={colors.primary} />
            <Text style={styles.deptBadgeText}>{profile.department} Department</Text>
          </View>

          <View style={styles.staffRolePill}>
            <Text style={styles.staffRolePillText}>GILEO Internal Staff</Text>
          </View>
        </View>

        <Text style={styles.jobTitleText}>{profile.jobTitle}</Text>
        <Text style={styles.supervisorText}>Supervisor: {profile.supervisorName}</Text>
        <Text style={styles.responsibilitiesText}>{profile.responsibilities}</Text>
      </View>

      {/* 2. Key Staff Metrics Stats Grid */}
      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Ionicons name="checkbox-outline" size={20} color={colors.primary} />
          <Text style={styles.statNumber}>{stats.totalTasksCount}</Text>
          <Text style={styles.statLabel}>Assigned Tasks</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="time-outline" size={20} color="#2563EB" />
          <Text style={styles.statNumber}>{stats.inProgressTasksCount}</Text>
          <Text style={styles.statLabel}>In Progress</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="checkmark-done-circle-outline" size={20} color="#16A34A" />
          <Text style={styles.statNumber}>{stats.completedTasksCount}</Text>
          <Text style={styles.statLabel}>Completed</Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="document-text-outline" size={20} color="#D97706" />
          <Text style={styles.statNumber}>{stats.pendingApprovalsCount}</Text>
          <Text style={styles.statLabel}>Pending Requests</Text>
        </View>
      </View>

      {/* 3. Action Bar: Submit Operational Approval Request */}
      <TouchableOpacity
        style={styles.submitApprovalBtn}
        onPress={() => setShowApprovalModal(true)}
        activeOpacity={0.8}
      >
        <Ionicons name="add-circle" size={18} color="#FFFFFF" />
        <Text style={styles.submitApprovalBtnText}>Submit Request for Approval</Text>
      </TouchableOpacity>

      {/* 4. Assigned Tasks & Operational Progress Tracker */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Assigned Operational Tasks</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        <TouchableOpacity
          style={[styles.filterPill, activeFilter === 'ALL' && styles.filterPillActive]}
          onPress={() => setActiveFilter('ALL')}
        >
          <Text style={[styles.filterPillText, activeFilter === 'ALL' && styles.filterPillTextActive]}>
            All ({tasks.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterPill, activeFilter === 'PENDING' && styles.filterPillActive]}
          onPress={() => setActiveFilter('PENDING')}
        >
          <Text style={[styles.filterPillText, activeFilter === 'PENDING' && styles.filterPillTextActive]}>
            Pending ({stats.pendingTasksCount})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterPill, activeFilter === 'IN_PROGRESS' && styles.filterPillActive]}
          onPress={() => setActiveFilter('IN_PROGRESS')}
        >
          <Text style={[styles.filterPillText, activeFilter === 'IN_PROGRESS' && styles.filterPillTextActive]}>
            In Progress ({stats.inProgressTasksCount})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterPill, activeFilter === 'COMPLETED' && styles.filterPillActive]}
          onPress={() => setActiveFilter('COMPLETED')}
        >
          <Text style={[styles.filterPillText, activeFilter === 'COMPLETED' && styles.filterPillTextActive]}>
            Completed ({stats.completedTasksCount})
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {filteredTasks.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="clipboard-outline" size={40} color="#CBD5E1" />
          <Text style={styles.emptyTitle}>No assigned tasks in this view</Text>
          <Text style={styles.emptySub}>Operational tasks assigned to you by supervisors will appear here.</Text>
        </View>
      ) : (
        <View style={{ gap: 14 }}>
          {filteredTasks.map((task) => {
            const isCompleted = task.status === 'COMPLETED';

            return (
              <View key={task.id} style={styles.taskCard}>
                <View style={styles.taskCardTop}>
                  <View style={styles.deptTagPill}>
                    <Text style={styles.deptTagText}>{task.department}</Text>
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

                {/* Progress Bar & Percentage */}
                <View style={styles.progressContainer}>
                  <View style={styles.progressTextRow}>
                    <Text style={styles.progressLabel}>Task Progress</Text>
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

                {/* Due Date & Updates count */}
                <View style={styles.taskMetaRow}>
                  <Ionicons name="calendar-outline" size={14} color="#64748B" />
                  <Text style={styles.taskMetaText}>
                    Due Date: {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'Ongoing'}
                  </Text>
                  <Text style={{ fontSize: 12, color: '#94A3B8' }}>•</Text>
                  <Text style={styles.taskMetaText}>{task.updates.length} Report Updates</Text>
                </View>

                {/* Recent Task Update Feed */}
                {task.updates.length > 0 && (
                  <View style={styles.updatesFeedBox}>
                    <Text style={styles.updatesFeedTitle}>Latest Report Update:</Text>
                    <Text style={styles.updatesFeedText} numberOfLines={2}>
                      "{task.updates[0].content}" — <Text style={{ fontStyle: 'italic' }}>{task.updates[0].authorName}</Text>
                    </Text>
                  </View>
                )}

                {/* Task Action Bar */}
                <View style={styles.taskActionsRow}>
                  <TouchableOpacity
                    style={styles.postUpdateBtn}
                    onPress={() => {
                      setSelectedTask(task);
                      setNewProgress(task.progressPct);
                      setUpdateContent('');
                    }}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="create-outline" size={15} color={colors.primary} />
                    <Text style={styles.postUpdateBtnText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                      Log Progress & Report
                    </Text>
                  </TouchableOpacity>

                  {!isCompleted && (
                    <TouchableOpacity
                      style={styles.markCompleteBtn}
                      onPress={() => handleUpdateTaskStatus(task.id, 'COMPLETED', 100)}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="checkmark-circle-outline" size={15} color="#FFFFFF" />
                      <Text style={styles.markCompleteBtnText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                        Mark Complete
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* 5. My Approval Requests Tracker */}
      {approvalRequests.length > 0 && (
        <View style={{ gap: 10, marginTop: 10 }}>
          <Text style={styles.sectionTitle}>My Operational Approval Requests</Text>
          <View style={{ gap: 10 }}>
            {approvalRequests.map((req) => (
              <View key={req.id} style={styles.approvalCard}>
                <View style={styles.taskCardTop}>
                  <Text style={styles.approvalTypePill}>{req.requestType}</Text>
                  <View
                    style={[
                      styles.priorityPill,
                      req.status === 'APPROVED'
                        ? { backgroundColor: '#DCFCE7' }
                        : req.status === 'REJECTED'
                        ? { backgroundColor: '#FEF2F2' }
                        : { backgroundColor: '#FEF3C7' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.priorityPillText,
                        req.status === 'APPROVED'
                          ? { color: '#16A34A' }
                          : req.status === 'REJECTED'
                          ? { color: '#EF4444' }
                          : { color: '#D97706' },
                      ]}
                    >
                      {req.status}
                    </Text>
                  </View>
                </View>

                <Text style={styles.approvalTitle}>{req.title}</Text>
                <Text style={styles.approvalDetails}>{req.details}</Text>
                {Boolean(req.amountKobo) && (
                  <Text style={styles.approvalAmount}>Amount: {formatKobo(req.amountKobo!)}</Text>
                )}
              </View>
            ))}
          </View>
        </View>
      )}

      {/* MODAL: Log Task Progress & Report */}
      <Modal
        visible={Boolean(selectedTask)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedTask(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <Pressable style={{ flex: 1 }} onPress={() => setSelectedTask(null)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Log Task Progress & Report</Text>
              <TouchableOpacity onPress={() => setSelectedTask(null)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
              <Text style={{ fontSize: 14, fontWeight: '800', color: '#0F172A' }}>{selectedTask?.title}</Text>

              <Text style={styles.inputLabel}>Progress Percentage ({newProgress}%)</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[25, 50, 75, 100].map((pct) => (
                  <TouchableOpacity
                    key={pct}
                    style={[styles.pctChip, newProgress === pct && styles.pctChipActive]}
                    onPress={() => setNewProgress(pct)}
                  >
                    <Text style={[styles.pctChipText, newProgress === pct && styles.pctChipTextActive]}>{pct}%</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Progress Update / Report Notes *</Text>
              <TextInput
                value={updateContent}
                onChangeText={setUpdateContent}
                placeholder="Detail current status, progress made, obstacles or next steps..."
                placeholderTextColor="#94A3B8"
                style={[styles.modalInput, { height: 90 }]}
                multiline
              />

              <TouchableOpacity
                style={[styles.submitActionBtn, isSavingUpdate && { opacity: 0.7 }]}
                onPress={handlePostTaskReport}
                disabled={isSavingUpdate}
              >
                {isSavingUpdate ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitActionBtnText}>Submit Task Report</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL: Submit Approval Request */}
      <Modal
        visible={showApprovalModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowApprovalModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <Pressable style={{ flex: 1 }} onPress={() => setShowApprovalModal(false)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Submit Approval Request</Text>
              <TouchableOpacity onPress={() => setShowApprovalModal(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
              <Text style={styles.inputLabel}>Request Category</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {['Expense Reimbursement', 'Resource Request', 'Leave / Time Off', 'Schedule Change'].map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.pctChip, requestType === cat && styles.pctChipActive]}
                    onPress={() => setRequestType(cat)}
                  >
                    <Text style={[styles.pctChipText, requestType === cat && styles.pctChipTextActive]}>{cat}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Request Title *</Text>
              <TextInput
                value={requestTitle}
                onChangeText={setRequestTitle}
                placeholder="e.g. Travel Expense Reimbursement - Clinical Site Visit"
                placeholderTextColor="#94A3B8"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Details & Justification *</Text>
              <TextInput
                value={requestDetails}
                onChangeText={setRequestDetails}
                placeholder="Provide detailed breakdown and justification for supervisor approval..."
                placeholderTextColor="#94A3B8"
                style={[styles.modalInput, { height: 80 }]}
                multiline
              />

              <Text style={styles.inputLabel}>Amount (₦) (Optional)</Text>
              <TextInput
                value={requestAmountKobo}
                onChangeText={setRequestAmountKobo}
                placeholder="e.g. 15000"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
                style={styles.modalInput}
              />

              <TouchableOpacity
                style={[styles.submitActionBtn, isSubmittingApproval && { opacity: 0.7 }]}
                onPress={handleSubmitApprovalRequest}
                disabled={isSubmittingApproval}
              >
                {isSubmittingApproval ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitActionBtnText}>Submit to Supervisor for Approval</Text>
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
  staffRolePill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  staffRolePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  jobTitleText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  supervisorText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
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
  submitApprovalBtn: {
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
  },
  submitApprovalBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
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
  taskCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  taskMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  taskMetaText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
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
  taskActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  postUpdateBtn: {
    flex: 1.2,
    backgroundColor: colors.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  postUpdateBtnText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 1,
  },
  markCompleteBtn: {
    flex: 1,
    backgroundColor: '#16A34A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  markCompleteBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 1,
  },
  approvalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  approvalTypePill: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  approvalTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  approvalDetails: {
    fontSize: 12,
    color: '#64748B',
  },
  approvalAmount: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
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
  pctChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  pctChipActive: {
    backgroundColor: colors.primary,
  },
  pctChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  pctChipTextActive: {
    color: '#FFFFFF',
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
