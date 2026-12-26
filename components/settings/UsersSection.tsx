import React, { useEffect, useMemo, useState } from 'react';
import { Employee, UserAccount, UserRole, AuditRecord } from '../../types';
import { db } from '../../firebaseConfig';
import { collection, deleteDoc, doc, onSnapshot, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import {
  PERMISSION_CATALOG,
  ROLE_DEFAULT_PERMISSIONS,
  stripUndefined
} from '../../utils/modelFactory';
import { getLocalAuditLogs, logAdminAction } from '../../utils/settingsAudit';
import {
  ConfirmDialog,
  FieldLabel,
  SettingsCard,
  StatusText,
  inputClass,
  primaryBtnClass,
  secondaryBtnClass,
  selectClass
} from './shared';
import {
  Edit2,
  History,
  KeyRound,
  Loader2,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  X
} from 'lucide-react';

interface UsersSectionProps {
  currentUser: UserAccount | null;
  allEmployees: Employee[];
  lang: 'ar' | 'en';
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const ROLE_LABELS: Record<UserRole, { ar: string; en: string }> = {
  Admin: { ar: 'مدير نظام', en: 'Admin' },
  HR: { ar: 'موارد بشرية', en: 'HR Manager' },
  Finance: { ar: 'مدقق مالي', en: 'Finance' },
  Entry: { ar: 'مدخل بيانات', en: 'Viewer / Entry' }
};

const UsersSection: React.FC<UsersSectionProps> = ({
  currentUser,
  allEmployees,
  lang,
  showToast
}) => {
  const isRTL = lang === 'ar';
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'name' | 'role' | 'lastLogin'>('name');

  const [showCreate, setShowCreate] = useState(false);
  const [createMode, setCreateMode] = useState<'employee' | 'manual'>('employee');
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualDept, setManualDept] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('Entry');

  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [permissionsUser, setPermissionsUser] = useState<UserAccount | null>(null);
  const [activityUser, setActivityUser] = useState<UserAccount | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserAccount | null>(null);
  const [busy, setBusy] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  const isOffline = Boolean(currentUser?.isOfflineMode);

  useEffect(() => {
    if (!currentUser || isOffline) {
      setUsers(currentUser ? [currentUser] : []);
      setLoading(false);
      return;
    }
    const unsub = onSnapshot(
      collection(db, 'users'),
      snap => {
        const list = snap.docs.map(d => ({ ...(d.data() as UserAccount), uid: d.id }));
        setUsers(list);
        setLoading(false);
      },
      err => {
        console.warn('Users listener error:', err);
        setLoading(false);
        showToast(isRTL ? 'تعذر تحميل قائمة المستخدمين من السحابة' : 'Failed to load users from cloud', 'error');
      }
    );
    return () => unsub();
  }, [currentUser, isOffline, isRTL, showToast]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = users.filter(u => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      const status = u.status || 'active';
      if (statusFilter !== 'all' && status !== statusFilter) return false;
      if (!q) return true;
      return (
        (u.displayName || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.department || '').toLowerCase().includes(q)
      );
    });

    return list.sort((a, b) => {
      if (sortBy === 'role') return (a.role || '').localeCompare(b.role || '');
      if (sortBy === 'lastLogin') return (b.lastLogin || '').localeCompare(a.lastLogin || '');
      return (a.displayName || '').localeCompare(b.displayName || '');
    });
  }, [users, search, roleFilter, statusFilter, sortBy]);

  const userActivity: AuditRecord[] = useMemo(() => {
    if (!activityUser) return [];
    return getLocalAuditLogs().filter(
      log => log.userId === activityUser.uid || log.targetId === activityUser.uid || log.userName === activityUser.displayName
    );
  }, [activityUser]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isOffline) {
      showToast(isRTL ? 'إنشاء المستخدمين متاح فقط عند الاتصال بالسحابة' : 'Creating users requires cloud connection', 'info');
      return;
    }

    let uid = '';
    let displayName = '';
    let email = '';
    let phone = '';
    let department = '';

    if (createMode === 'employee') {
      const emp = allEmployees.find(x => x.id === selectedEmpId);
      if (!emp) {
        showToast(isRTL ? 'يرجى اختيار موظف من الدليل' : 'Select an employee first', 'error');
        return;
      }
      uid = emp.id;
      displayName = emp.name;
      email = `${emp.id}@qubi.qa`;
      phone = emp.phone || '';
      department = emp.department || '';
    } else {
      if (!manualName.trim() || !manualEmail.trim()) {
        showToast(isRTL ? 'الاسم والبريد الإلكتروني حقول مطلوبة' : 'Name and email are required', 'error');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(manualEmail.trim())) {
        showToast(isRTL ? 'صيغة البريد الإلكتروني غير صحيحة' : 'Invalid email address format', 'error');
        return;
      }
      uid = `usr_${Date.now()}`;
      displayName = manualName.trim();
      email = manualEmail.trim().toLowerCase();
      phone = manualPhone.trim();
      department = manualDept.trim();
    }

    if (users.some(u => u.uid === uid || u.email.toLowerCase() === email.toLowerCase())) {
      showToast(isRTL ? 'هذا المستخدم موجود بالفعل' : 'User already exists', 'info');
      return;
    }

    setBusy(true);
    try {
      const newAccount: UserAccount = stripUndefined({
        uid,
        displayName,
        email,
        phone,
        department,
        role: newRole,
        status: 'active',
        permissions: ROLE_DEFAULT_PERMISSIONS[newRole],
        createdAt: new Date().toISOString(),
        lastLogin: ''
      });
      await setDoc(doc(db, 'users', uid), newAccount);
      await logAdminAction({
        action: 'USER_MANAGEMENT',
        module: 'Users',
        user: currentUser,
        targetId: uid,
        details: `Created user ${displayName} (${email}) with role ${newRole}`
      });
      showToast(isRTL ? `تم إنشاء حساب ${displayName} بنجاح` : `User ${displayName} created`);
      setShowCreate(false);
      setSelectedEmpId('');
      setManualName('');
      setManualEmail('');
      setManualPhone('');
      setManualDept('');
    } catch (err) {
      console.error(err);
      showToast(isRTL ? 'فشل إنشاء المستخدم' : 'Failed to create user', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (!editingUser.displayName.trim()) {
      showToast(isRTL ? 'الاسم مطلوب' : 'Display name is required', 'error');
      return;
    }
    setBusy(true);
    try {
      const payload = stripUndefined({
        displayName: editingUser.displayName.trim(),
        phone: editingUser.phone || '',
        department: editingUser.department || '',
        role: editingUser.role,
        status: editingUser.status || 'active',
        notes: editingUser.notes || ''
      });
      if (!isOffline) {
        await updateDoc(doc(db, 'users', editingUser.uid), payload);
      }
      await logAdminAction({
        action: 'USER_MANAGEMENT',
        module: 'Users',
        user: currentUser,
        targetId: editingUser.uid,
        details: `Updated profile for ${editingUser.displayName} (role: ${editingUser.role}, status: ${payload.status})`
      });
      showToast(isRTL ? 'تم تحديث بيانات المستخدم' : 'User profile updated');
      setEditingUser(null);
    } catch (err) {
      console.error(err);
      showToast(isRTL ? 'فشل تحديث المستخدم' : 'Failed to update user', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleStatus = async (target: UserAccount) => {
    if (target.uid === currentUser?.uid) {
      showToast(isRTL ? 'لا يمكنك تعطيل حسابك الحالي' : 'You cannot deactivate your own account', 'error');
      return;
    }
    const nextStatus: 'active' | 'inactive' = (target.status || 'active') === 'active' ? 'inactive' : 'active';
    try {
      await updateDoc(doc(db, 'users', target.uid), { status: nextStatus });
      await logAdminAction({
        action: 'USER_MANAGEMENT',
        module: 'Users',
        user: currentUser,
        targetId: target.uid,
        details: `${nextStatus === 'active' ? 'Activated' : 'Deactivated'} user ${target.displayName}`,
        severity: nextStatus === 'inactive' ? 'warning' : 'info'
      });
      showToast(
        isRTL
          ? nextStatus === 'active'
            ? `تم تفعيل حساب ${target.displayName}`
            : `تم تعطيل حساب ${target.displayName}`
          : `User ${nextStatus}`
      );
    } catch {
      showToast(isRTL ? 'فشل تغيير حالة الحساب' : 'Failed to change user status', 'error');
    }
  };

  const handleSavePermissions = async () => {
    if (!permissionsUser) return;
    setBusy(true);
    try {
      const perms = permissionsUser.permissions || [];
      await updateDoc(doc(db, 'users', permissionsUser.uid), { permissions: perms });
      await logAdminAction({
        action: 'SECURITY',
        module: 'Permissions',
        user: currentUser,
        targetId: permissionsUser.uid,
        details: `Updated individual permissions for ${permissionsUser.displayName} (${perms.length} granted)`
      });
      showToast(isRTL ? 'تم تحديث الصلاحيات بنجاح' : 'Permissions saved');
      setPermissionsUser(null);
    } catch {
      showToast(isRTL ? 'فشل حفظ الصلاحيات' : 'Failed to save permissions', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.uid === currentUser?.uid) {
      showToast(isRTL ? 'لا يمكنك حذف حسابك الخاص' : 'You cannot delete your own account', 'error');
      setDeleteTarget(null);
      return;
    }
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'users', deleteTarget.uid));
      await logAdminAction({
        action: 'USER_MANAGEMENT',
        module: 'Users',
        user: currentUser,
        targetId: deleteTarget.uid,
        details: `Deleted user account ${deleteTarget.displayName} (${deleteTarget.email})`,
        severity: 'critical'
      });
      showToast(isRTL ? 'تم حذف المستخدم' : 'User deleted');
      setDeleteTarget(null);
    } catch {
      showToast(isRTL ? 'فشل حذف المستخدم' : 'Failed to delete user', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAddAllEmployees = async () => {
    if (isOffline || allEmployees.length === 0) return;
    const missing = allEmployees.filter(emp => !users.some(u => u.uid === emp.id));
    if (missing.length === 0) {
      showToast(isRTL ? 'جميع الموظفين مضافون مسبقاً' : 'All employees already have accounts', 'info');
      return;
    }
    setBulkBusy(true);
    try {
      for (let i = 0; i < missing.length; i += 400) {
        const batch = writeBatch(db);
        missing.slice(i, i + 400).forEach(emp => {
          batch.set(doc(db, 'users', emp.id), stripUndefined({
            uid: emp.id,
            email: `${emp.id}@qubi.qa`,
            displayName: emp.name,
            role: 'Entry' as UserRole,
            status: 'active',
            permissions: ROLE_DEFAULT_PERMISSIONS.Entry,
            department: emp.department || '',
            phone: emp.phone || '',
            createdAt: new Date().toISOString(),
            lastLogin: ''
          }));
        });
        await batch.commit();
      }
      await logAdminAction({
        action: 'USER_MANAGEMENT',
        module: 'Users',
        user: currentUser,
        details: `Bulk-imported ${missing.length} employee accounts as Entry role`
      });
      showToast(isRTL ? `تمت إضافة ${missing.length} مستخدم بنجاح` : `Added ${missing.length} users`);
    } catch {
      showToast(isRTL ? 'فشلت الإضافة الجماعية' : 'Bulk import failed', 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  const permissionGroups = useMemo(() => {
    const map: Record<string, typeof PERMISSION_CATALOG> = {};
    PERMISSION_CATALOG.forEach(p => {
      const key = isRTL ? p.groupAr : p.groupEn;
      if (!map[key]) map[key] = [];
      map[key].push(p);
    });
    return Object.entries(map);
  }, [isRTL]);

  const activeCount = users.filter(u => (u.status || 'active') === 'active').length;

  return (
    <div className="space-y-6">
      <SettingsCard
        title={isRTL ? 'إدارة المستخدمين والأدوار' : 'Users & Role Access Control'}
        description={
          isRTL
            ? `${users.length} حساب مسجل · ${activeCount} نشط`
            : `${users.length} accounts · ${activeCount} active`
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {!isOffline && (
              <button type="button" onClick={handleAddAllEmployees} disabled={bulkBusy} className={secondaryBtnClass}>
                {bulkBusy ? <Loader2 size={14} className="animate-spin" /> : <UserCheck size={14} />}
                <span>{isRTL ? 'استيراد الموظفين' : 'Import Staff'}</span>
              </button>
            )}
            <button type="button" onClick={() => setShowCreate(true)} disabled={isOffline} className={primaryBtnClass}>
              <UserPlus size={14} />
              <span>{isRTL ? 'مستخدم جديد' : 'Add User'}</span>
            </button>
          </div>
        }
      >
        <div className="space-y-5">
          {isOffline && (
            <div className="p-3.5 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/40 text-xs text-amber-800 dark:text-amber-300">
              {isRTL
                ? 'أنت في وضع المعاينة المحلي. إدارة المستخدمين وتعديل الصلاحيات السحابية تتطلب تسجيل الدخول عبر Firebase.'
                : 'You are in local preview mode. Full user CRUD requires an authenticated cloud session.'}
            </div>
          )}

          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={isRTL ? 'بحث بالاسم أو البريد...' : 'Search name or email...'}
                className={`${inputClass} ps-9`}
              />
            </div>
            <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} className={selectClass} aria-label="Filter by role">
              <option value="all">{isRTL ? 'كل الأدوار' : 'All Roles'}</option>
              <option value="Admin">{isRTL ? ROLE_LABELS.Admin.ar : ROLE_LABELS.Admin.en}</option>
              <option value="HR">{isRTL ? ROLE_LABELS.HR.ar : ROLE_LABELS.HR.en}</option>
              <option value="Finance">{isRTL ? ROLE_LABELS.Finance.ar : ROLE_LABELS.Finance.en}</option>
              <option value="Entry">{isRTL ? ROLE_LABELS.Entry.ar : ROLE_LABELS.Entry.en}</option>
            </select>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className={selectClass} aria-label="Filter by status">
              <option value="all">{isRTL ? 'كل الحالات' : 'All Statuses'}</option>
              <option value="active">{isRTL ? 'نشط' : 'Active'}</option>
              <option value="inactive">{isRTL ? 'معطل' : 'Inactive'}</option>
            </select>
            <select value={sortBy} onChange={e => setSortBy(e.target.value as any)} className={selectClass} aria-label="Sort users">
              <option value="name">{isRTL ? 'ترتيب: الاسم' : 'Sort: Name'}</option>
              <option value="role">{isRTL ? 'ترتيب: الدور' : 'Sort: Role'}</option>
              <option value="lastLogin">{isRTL ? 'ترتيب: آخر دخول' : 'Sort: Last Login'}</option>
            </select>
          </div>

          {/* Table */}
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 text-start">{isRTL ? 'المستخدم' : 'User'}</th>
                  <th className="px-4 py-3 text-start">{isRTL ? 'الدور' : 'Role'}</th>
                  <th className="px-4 py-3 text-start">{isRTL ? 'الحالة' : 'Status'}</th>
                  <th className="px-4 py-3 text-start">{isRTL ? 'آخر دخول' : 'Last Login'}</th>
                  <th className="px-4 py-3 text-end">{isRTL ? 'إجراءات' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      <Loader2 size={20} className="animate-spin inline-block me-2" />
                      {isRTL ? 'جاري التحميل...' : 'Loading users...'}
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                      {isRTL ? 'لا يوجد مستخدمون مطابقون لخيارات البحث.' : 'No users match the current filters.'}
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map(u => {
                    const isActive = (u.status || 'active') === 'active';
                    const isSelf = u.uid === currentUser?.uid;
                    return (
                      <tr key={u.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {u.displayName}
                            {isSelf && (
                              <span className="ms-2 text-[11px] font-normal text-indigo-600 dark:text-indigo-400">
                                ({isRTL ? 'أنت' : 'You'})
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                            {u.email}
                            {u.department ? ` · ${u.department}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {isRTL ? ROLE_LABELS[u.role]?.ar || u.role : ROLE_LABELS[u.role]?.en || u.role}
                        </td>
                        <td className="px-4 py-3">
                          <StatusText tone={isActive ? 'success' : 'neutral'}>
                            {isActive ? (isRTL ? 'نشط' : 'Active') : (isRTL ? 'معطل' : 'Inactive')}
                          </StatusText>
                        </td>
                        <td className="px-4 py-3 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {u.lastLogin ? new Date(u.lastLogin).toLocaleDateString(isRTL ? 'ar-QA' : 'en-GB') : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setActivityUser(u)}
                              title={isRTL ? 'سجل النشاط' : 'Activity History'}
                              aria-label="Activity History"
                              className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors"
                            >
                              <History size={15} />
                            </button>
                            <button
                              type="button"
                              disabled={isOffline}
                              onClick={() =>
                                setPermissionsUser({
                                  ...u,
                                  permissions: u.permissions?.length ? [...u.permissions] : [...(ROLE_DEFAULT_PERMISSIONS[u.role] || [])]
                                })
                              }
                              title={isRTL ? 'إدارة الصلاحيات' : 'Manage Permissions'}
                              aria-label="Manage Permissions"
                              className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors disabled:opacity-40"
                            >
                              <KeyRound size={15} />
                            </button>
                            <button
                              type="button"
                              disabled={isOffline}
                              onClick={() => setEditingUser({ ...u })}
                              title={isRTL ? 'تعديل المستخدم' : 'Edit User'}
                              aria-label="Edit User"
                              className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors disabled:opacity-40"
                            >
                              <Edit2 size={15} />
                            </button>
                            <button
                              type="button"
                              disabled={isOffline || isSelf}
                              onClick={() => handleToggleStatus(u)}
                              title={isActive ? (isRTL ? 'تعطيل الحساب' : 'Deactivate') : (isRTL ? 'تفعيل الحساب' : 'Activate')}
                              className="px-2 py-1 text-[11px] font-semibold rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                            >
                              {isActive ? (isRTL ? 'تعطيل' : 'Disable') : (isRTL ? 'تفعيل' : 'Enable')}
                            </button>
                            <button
                              type="button"
                              disabled={isOffline || isSelf}
                              onClick={() => setDeleteTarget(u)}
                              title={isRTL ? 'حذف المستخدم' : 'Delete User'}
                              aria-label="Delete User"
                              className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors disabled:opacity-40"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </SettingsCard>

      {/* Create User Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-[2000] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isRTL ? 'إضافة مستخدم جديد' : 'Create User Account'}
              </h3>
              <button type="button" onClick={() => setShowCreate(false)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="p-6 space-y-5">
              <div className="inline-flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setCreateMode('employee')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold ${createMode === 'employee' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'}`}
                >
                  {isRTL ? 'من دليل الموظفين' : 'From Staff Directory'}
                </button>
                <button
                  type="button"
                  onClick={() => setCreateMode('manual')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold ${createMode === 'manual' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'}`}
                >
                  {isRTL ? 'إدخال يدوي' : 'Manual Entry'}
                </button>
              </div>

              {createMode === 'employee' ? (
                <div>
                  <FieldLabel required>{isRTL ? 'اختر الموظف' : 'Select Employee'}</FieldLabel>
                  <select value={selectedEmpId} onChange={e => setSelectedEmpId(e.target.value)} className={selectClass} required>
                    <option value="">{isRTL ? '-- اختر موظفاً --' : '-- Choose employee --'}</option>
                    {allEmployees.map(emp => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} · {emp.department}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <FieldLabel required>{isRTL ? 'الاسم الكامل' : 'Full Name'}</FieldLabel>
                    <input value={manualName} onChange={e => setManualName(e.target.value)} className={inputClass} required />
                  </div>
                  <div className="sm:col-span-2">
                    <FieldLabel required>{isRTL ? 'البريد الإلكتروني' : 'Email Address'}</FieldLabel>
                    <input type="email" dir="ltr" value={manualEmail} onChange={e => setManualEmail(e.target.value)} className={inputClass} required />
                  </div>
                  <div>
                    <FieldLabel>{isRTL ? 'القسم' : 'Department'}</FieldLabel>
                    <input value={manualDept} onChange={e => setManualDept(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <FieldLabel>{isRTL ? 'الهاتف' : 'Phone'}</FieldLabel>
                    <input dir="ltr" value={manualPhone} onChange={e => setManualPhone(e.target.value)} className={inputClass} />
                  </div>
                </div>
              )}

              <div>
                <FieldLabel required>{isRTL ? 'الدور الوظيفي' : 'Role'}</FieldLabel>
                <select value={newRole} onChange={e => setNewRole(e.target.value as UserRole)} className={selectClass}>
                  <option value="Entry">{isRTL ? ROLE_LABELS.Entry.ar : ROLE_LABELS.Entry.en}</option>
                  <option value="Finance">{isRTL ? ROLE_LABELS.Finance.ar : ROLE_LABELS.Finance.en}</option>
                  <option value="HR">{isRTL ? ROLE_LABELS.HR.ar : ROLE_LABELS.HR.en}</option>
                  <option value="Admin">{isRTL ? ROLE_LABELS.Admin.ar : ROLE_LABELS.Admin.en}</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowCreate(false)} className={secondaryBtnClass}>
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </button>
                <button type="submit" disabled={busy} className={primaryBtnClass}>
                  {busy && <Loader2 size={14} className="animate-spin" />}
                  <span>{isRTL ? 'إنشاء الحساب' : 'Create Account'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-[2000] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isRTL ? 'تعديل ملف المستخدم' : 'Edit User Profile'}
              </h3>
              <button type="button" onClick={() => setEditingUser(null)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              <div>
                <FieldLabel required>{isRTL ? 'الاسم' : 'Display Name'}</FieldLabel>
                <input value={editingUser.displayName} onChange={e => setEditingUser({ ...editingUser, displayName: e.target.value })} className={inputClass} required />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <FieldLabel>{isRTL ? 'الدور' : 'Role'}</FieldLabel>
                  <select value={editingUser.role} onChange={e => setEditingUser({ ...editingUser, role: e.target.value as UserRole })} className={selectClass}>
                    <option value="Entry">{isRTL ? ROLE_LABELS.Entry.ar : ROLE_LABELS.Entry.en}</option>
                    <option value="Finance">{isRTL ? ROLE_LABELS.Finance.ar : ROLE_LABELS.Finance.en}</option>
                    <option value="HR">{isRTL ? ROLE_LABELS.HR.ar : ROLE_LABELS.HR.en}</option>
                    <option value="Admin">{isRTL ? ROLE_LABELS.Admin.ar : ROLE_LABELS.Admin.en}</option>
                  </select>
                </div>
                <div>
                  <FieldLabel>{isRTL ? 'الحالة' : 'Status'}</FieldLabel>
                  <select
                    value={editingUser.status || 'active'}
                    disabled={editingUser.uid === currentUser?.uid}
                    onChange={e => setEditingUser({ ...editingUser, status: e.target.value as 'active' | 'inactive' })}
                    className={selectClass}
                  >
                    <option value="active">{isRTL ? 'نشط' : 'Active'}</option>
                    <option value="inactive">{isRTL ? 'معطل' : 'Inactive'}</option>
                  </select>
                </div>
                <div>
                  <FieldLabel>{isRTL ? 'القسم' : 'Department'}</FieldLabel>
                  <input value={editingUser.department || ''} onChange={e => setEditingUser({ ...editingUser, department: e.target.value })} className={inputClass} />
                </div>
                <div>
                  <FieldLabel>{isRTL ? 'الهاتف' : 'Phone'}</FieldLabel>
                  <input dir="ltr" value={editingUser.phone || ''} onChange={e => setEditingUser({ ...editingUser, phone: e.target.value })} className={inputClass} />
                </div>
              </div>
              <div>
                <FieldLabel>{isRTL ? 'ملاحظات إدارية' : 'Admin Notes'}</FieldLabel>
                <textarea rows={2} value={editingUser.notes || ''} onChange={e => setEditingUser({ ...editingUser, notes: e.target.value })} className={inputClass} />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setEditingUser(null)} className={secondaryBtnClass}>
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </button>
                <button type="submit" disabled={busy} className={primaryBtnClass}>
                  {busy && <Loader2 size={14} className="animate-spin" />}
                  <span>{isRTL ? 'حفظ التغييرات' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Permissions Matrix Modal */}
      {permissionsUser && (
        <div className="fixed inset-0 z-[2000] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {isRTL ? 'الصلاحيات الفردية' : 'Individual Permissions'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {permissionsUser.displayName} · {permissionsUser.role}
                </p>
              </div>
              <button type="button" onClick={() => setPermissionsUser(null)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                <X size={16} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-6">
              {permissionGroups.map(([groupName, perms]) => (
                <div key={groupName} className="space-y-2">
                  <div className="text-xs font-bold text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-1.5">
                    {groupName}
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {perms.map(perm => {
                      const checked = permissionsUser.role === 'Admin' || (permissionsUser.permissions || []).includes(perm.id);
                      return (
                        <label key={perm.id} className="flex items-start gap-3 py-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={permissionsUser.role === 'Admin'}
                            onChange={e => {
                              const current = permissionsUser.permissions || [];
                              const next = e.target.checked
                                ? Array.from(new Set([...current, perm.id]))
                                : current.filter(id => id !== perm.id);
                              setPermissionsUser({ ...permissionsUser, permissions: next });
                            }}
                            className="mt-1 w-4 h-4 rounded accent-indigo-600 cursor-pointer"
                          />
                          <div>
                            <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
                              {isRTL ? perm.labelAr : perm.labelEn}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {isRTL ? perm.descAr : perm.descEn}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                disabled={permissionsUser.role === 'Admin'}
                onClick={() =>
                  setPermissionsUser({
                    ...permissionsUser,
                    permissions: [...(ROLE_DEFAULT_PERMISSIONS[permissionsUser.role] || [])]
                  })
                }
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-40"
              >
                {isRTL ? 'إعادة الصلاحيات الافتراضية للدور' : 'Reset to role defaults'}
              </button>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setPermissionsUser(null)} className={secondaryBtnClass}>
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </button>
                <button type="button" disabled={busy || permissionsUser.role === 'Admin'} onClick={handleSavePermissions} className={primaryBtnClass}>
                  {busy && <Loader2 size={14} className="animate-spin" />}
                  <span>{isRTL ? 'حفظ الصلاحيات' : 'Save Permissions'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* User Activity Drawer */}
      {activityUser && (
        <div className="fixed inset-0 z-[2000] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg max-h-[80vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {isRTL ? 'سجل نشاط المستخدم' : 'User Activity History'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{activityUser.displayName}</p>
              </div>
              <button type="button" onClick={() => setActivityUser(null)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                <X size={16} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {userActivity.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  {isRTL ? 'لا توجد سجلات نشاط مسجلة لهذا المستخدم بعد.' : 'No activity logs recorded for this user yet.'}
                </div>
              ) : (
                userActivity.map(log => (
                  <div key={log.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{log.action} · {log.module}</span>
                      <span className="font-mono tabular-nums">{new Date(log.timestamp).toLocaleString(isRTL ? 'ar-QA' : 'en-GB')}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">{log.details}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={isRTL ? 'تأكيد حذف المستخدم' : 'Confirm User Deletion'}
        description={
          isRTL
            ? `سيتم حذف حساب "${deleteTarget?.displayName}" من قاعدة البيانات بشكل نهائي. لن يتم حذف سجل الموظف.`
            : `This permanently removes "${deleteTarget?.displayName}" from user access. Employee records are unaffected.`
        }
        confirmLabel={isRTL ? 'حذف نهائي' : 'Delete User'}
        cancelLabel={isRTL ? 'إلغاء' : 'Cancel'}
        tone="danger"
        isLoading={busy}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default UsersSection;
