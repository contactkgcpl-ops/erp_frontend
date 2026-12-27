import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CalendarDays,
  CheckCircle,
  Edit3,
  FolderKanban,
  GitBranch,
  Key,
  Loader2,
  Lock,
  Phone,
  Plus,
  Power,
  Search,
  Shield,
  Trash2,
  UserCog,
  Users,
  X
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { HierarchyTreeView } from '../modules/sessions/HierarchyTreeView';
import {
  HierarchyNode,
  SessionUserRef,
  extractHierarchyRoots,
  getApiError,
  getDisplayName
} from '../modules/sessions/types';
import {
  PermissionMatrixSelector,
  formatPermissionModuleLabel
} from '../components/users-roles/PermissionMatrixSelector';

type UsersRolesSection = 'roles' | 'users' | 'hierarchy';

function extractRolePermissionIds(role: any): string[] {
  if (!role) return [];
  if (Array.isArray(role.permissionIds)) return role.permissionIds.filter(Boolean);
  if (Array.isArray(role.rolePermissions)) {
    return role.rolePermissions.map((rp: any) => rp?.permissionId || rp?.permission?.id).filter(Boolean);
  }
  if (Array.isArray(role.permissions)) {
    return role.permissions
      .map((p: any) => (typeof p === 'string' ? p : p?.id))
      .filter(Boolean);
  }
  return [];
}

function resolveSectionFromPath(pathname: string): UsersRolesSection {
  if (pathname.endsWith('/users')) return 'users';
  if (pathname.endsWith('/hierarchy')) return 'hierarchy';
  return 'roles';
}

export const UsersRolesPage: React.FC = () => {
  const { user: currentUser, hasPermission, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const activeTab = resolveSectionFromPath(location.pathname);

  const canCreate = hasPermission('SETTINGS', 'CREATE');
  const canEdit = hasPermission('SETTINGS', 'EDIT');
  const canDelete = hasPermission('SETTINGS', 'DELETE');
  const isSuperAdmin = Boolean(currentUser?.roles?.includes('SUPER_ADMIN'));

  // -------------------------------------------------------------
  // QUERIES
  // -------------------------------------------------------------
  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ['systemUsers'],
    queryFn: async () => (await api.get('/auth/users')).data.data
  });

  const { data: roles = [], isLoading: rolesLoading } = useQuery({
    queryKey: ['systemRoles'],
    queryFn: async () => (await api.get('/auth/roles')).data.data
  });

  const { data: permissionsData } = useQuery({
    queryKey: ['systemPermissions'],
    queryFn: async () => (await api.get('/auth/permissions')).data.data
  });

  const hierarchyQuery = useQuery<HierarchyNode[]>({
    queryKey: ['usersHierarchy'],
    enabled: activeTab === 'hierarchy',
    queryFn: async () => {
      const res = await api.get('/auth/users/hierarchy');
      return extractHierarchyRoots(res.data?.data);
    }
  });

  // -------------------------------------------------------------
  // ROLE CREATE / EDIT STATE
  // -------------------------------------------------------------
  const [roleSearch, setRoleSearch] = useState('');
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<any | null>(null);
  const [roleForm, setRoleForm] = useState({
    name: '',
    code: '',
    description: '',
    permissionIds: [] as string[]
  });

  // -------------------------------------------------------------
  // USER MANAGEMENT STATE
  // -------------------------------------------------------------
  const [userSearch, setUserSearch] = useState('');
  const [userTypeFilter, setUserTypeFilter] = useState<'ALL' | 'STAFF' | 'CLIENT'>('ALL');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [userStatusFilter, setUserStatusFilter] = useState('ALL');

  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [createdCredentialsBanner, setCreatedCredentialsBanner] = useState<{
    email: string;
    temporaryPassword: string;
    companyName: string;
  } | null>(null);
  const [userForm, setUserForm] = useState({
    userType: 'STAFF' as 'STAFF' | 'CLIENT',
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    autoGeneratePassword: false,
    mustChangePassword: false,
    phone: '',
    branchId: null as string | null,
    parentUserId: '',
    roleIds: [] as string[],
    clientCompanyName: '',
    clientAddress: '',
    clientNotes: '',
    clientDriveLink: '',
    createInitialProject: false,
    projectName: '',
    projectCode: '',
    projectStartDate: '',
    projectExpectedEndDate: '',
    projectDescription: ''
  });

  const [resetPassUser, setResetPassUser] = useState<any | null>(null);
  const [newPasswordValue, setNewPasswordValue] = useState('');

  const [assignRolesUser, setAssignRolesUser] = useState<any | null>(null);
  const [quickRoleIds, setQuickRoleIds] = useState<string[]>([]);

  const [assignParentUser, setAssignParentUser] = useState<any | null>(null);
  const [quickParentId, setQuickParentId] = useState('');
  const [quickParentError, setQuickParentError] = useState<string | null>(null);

  const [inspectParentNode, setInspectParentNode] = useState<HierarchyNode | null>(null);
  const inspectedSubUsersQuery = useQuery<SessionUserRef[]>({
    queryKey: ['inspectedSubUsers', inspectParentNode?.id],
    enabled: Boolean(inspectParentNode?.id),
    queryFn: async () => {
      const qs = inspectParentNode?.id ? `?parentUserId=${encodeURIComponent(inspectParentNode.id)}` : '';
      const res = await api.get(`/auth/users/sub-users${qs}`);
      return Array.isArray(res.data?.data) ? res.data.data : [];
    }
  });

  const filteredRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter(
      (r: any) =>
        r.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q)
    );
  }, [roles, roleSearch]);

  const filteredUsers = useMemo(() => {
    return users.filter((u: any) => {
      const matchSearch =
        userSearch.trim() === '' ||
        `${u.firstName} ${u.lastName}`.toLowerCase().includes(userSearch.toLowerCase()) ||
        u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
        (u.phone && u.phone.includes(userSearch)) ||
        (u.clientProfile?.companyName && u.clientProfile.companyName.toLowerCase().includes(userSearch.toLowerCase()));

      const effectiveType = u.userType === 'CLIENT' ? 'CLIENT' : 'STAFF';
      const matchType = userTypeFilter === 'ALL' || effectiveType === userTypeFilter;

      const matchRole =
        userRoleFilter === 'ALL' || (u.roles && u.roles.includes(userRoleFilter));

      const matchStatus =
        userStatusFilter === 'ALL' ||
        (userStatusFilter === 'ACTIVE' && u.isActive) ||
        (userStatusFilter === 'DISABLED' && !u.isActive);

      return matchSearch && matchType && matchRole && matchStatus;
    });
  }, [users, userSearch, userTypeFilter, userRoleFilter, userStatusFilter]);

  const invalidateAllUserRoleQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['systemUsers'] });
    queryClient.invalidateQueries({ queryKey: ['systemRoles'] });
    queryClient.invalidateQueries({ queryKey: ['usersHierarchy'] });
    queryClient.invalidateQueries({ queryKey: ['mySubUsers'] });
    queryClient.invalidateQueries({ queryKey: ['taskSubUsers'] });
    queryClient.invalidateQueries({ queryKey: ['taskAssignees'] });
    queryClient.invalidateQueries({ queryKey: ['clientsList'] });
    queryClient.invalidateQueries({ queryKey: ['projectsList'] });
    refreshProfile().catch(() => {});
  };

  // -------------------------------------------------------------
  // HANDLERS: ROLES & PERMISSIONS
  // -------------------------------------------------------------
  const openCreateRoleModal = () => {
    setEditingRole(null);
    setRoleForm({
      name: '',
      code: '',
      description: '',
      permissionIds: []
    });
    setRoleModalOpen(true);
  };

  const openEditRoleModal = (role: any) => {
    setEditingRole(role);
    setRoleForm({
      name: role.name || '',
      code: role.code || '',
      description: role.description || '',
      permissionIds: extractRolePermissionIds(role)
    });
    setRoleModalOpen(true);
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleForm.name.trim()) {
      alert('Role title is required.');
      return;
    }

    try {
      if (editingRole) {
        await api.put(`/auth/roles/${editingRole.id}`, {
          name: roleForm.name.trim(),
          description: roleForm.description.trim(),
          permissionIds: roleForm.permissionIds
        });
        alert(`Role "${roleForm.name.trim()}" and its permissions updated successfully!`);
      } else {
        if (!roleForm.code.trim()) {
          alert('Role code is required.');
          return;
        }
        await api.post('/auth/roles', {
          name: roleForm.name.trim(),
          code: roleForm.code.trim().toUpperCase(),
          description: roleForm.description.trim() || undefined,
          permissionIds: roleForm.permissionIds
        });
        alert(`Role "${roleForm.name.trim()}" created with ${roleForm.permissionIds.length} permission(s)!`);
      }
      invalidateAllUserRoleQueries();
      setRoleModalOpen(false);
    } catch (err: any) {
      alert(getApiError(err, 'Failed to save role'));
    }
  };

  const handleDeleteRole = async (role: any) => {
    if (role.isSystem) {
      alert('Protected: System default roles cannot be deleted.');
      return;
    }
    if ((role.userCount || 0) > 0) {
      alert(`Cannot delete "${role.name}" because it is assigned to ${role.userCount} user(s).`);
      return;
    }
    if (!confirm(`Are you sure you want to delete role "${role.name}"?`)) return;
    try {
      await api.delete(`/auth/roles/${role.id}`);
      alert('Role deleted successfully.');
      invalidateAllUserRoleQueries();
    } catch (err: any) {
      alert(getApiError(err, 'Failed to delete role'));
    }
  };

  // -------------------------------------------------------------
  // HANDLERS: USERS & ROLE ASSIGNMENT
  // -------------------------------------------------------------
  const openAddUserModal = () => {
    setEditingUser(null);
    setUserForm({
      userType: 'STAFF',
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      autoGeneratePassword: false,
      mustChangePassword: false,
      phone: '',
      branchId: null,
      parentUserId: '',
      roleIds: [],
      clientCompanyName: '',
      clientAddress: '',
      clientNotes: '',
      clientDriveLink: '',
      createInitialProject: false,
      projectName: '',
      projectCode: '',
      projectStartDate: '',
      projectExpectedEndDate: '',
      projectDescription: ''
    });
    setUserModalOpen(true);
  };

  const openEditUserModal = (u: any) => {
    setEditingUser(u);
    setUserForm({
      userType: u.userType === 'CLIENT' ? 'CLIENT' : 'STAFF',
      firstName: u.firstName,
      lastName: u.lastName || '',
      email: u.email,
      password: '',
      autoGeneratePassword: false,
      mustChangePassword: Boolean(u.mustChangePassword),
      phone: u.phone || '',
      branchId: u.branchId ?? null,
      parentUserId: u.parentUserId || u.parentUser?.id || '',
      roleIds: u.roleIds || [],
      clientCompanyName: u.clientProfile?.companyName || '',
      clientAddress: u.clientProfile?.address || '',
      clientNotes: u.clientProfile?.notes || '',
      clientDriveLink: u.clientProfile?.driveLink || '',
      createInitialProject: false,
      projectName: '',
      projectCode: '',
      projectStartDate: '',
      projectExpectedEndDate: '',
      projectDescription: ''
    });
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const isClient = userForm.userType === 'CLIENT';
      if (isClient && !userForm.clientCompanyName.trim()) {
        alert('Client Company / Brand Name is required.');
        return;
      }

      if (editingUser) {
        await api.put(`/auth/users/${editingUser.id}`, {
          userType: userForm.userType,
          firstName: userForm.firstName.trim(),
          lastName: userForm.lastName.trim(),
          email: userForm.email.trim(),
          phone: userForm.phone.trim(),
          ...(isClient
            ? {
                clientCompanyName: userForm.clientCompanyName.trim(),
                clientAddress: userForm.clientAddress.trim(),
                clientNotes: userForm.clientNotes.trim(),
                clientDriveLink: userForm.clientDriveLink.trim(),
                mustChangePassword: userForm.mustChangePassword
              }
            : {
                parentUserId: userForm.parentUserId || null,
                roleIds: userForm.roleIds
              })
        });
        alert(isClient ? 'Client account updated successfully!' : 'User details and roles updated successfully!');
      } else {
        if (!isClient || !userForm.autoGeneratePassword) {
          if (
            !userForm.password ||
            userForm.password.length < 8 ||
            !/[A-Za-z]/.test(userForm.password) ||
            !/[0-9]/.test(userForm.password)
          ) {
            alert('Password must be at least 8 characters and include at least one letter and one number.');
            return;
          }
        }
        const payload: any = {
          userType: userForm.userType,
          email: userForm.email.trim(),
          firstName: userForm.firstName.trim(),
          lastName: userForm.lastName.trim(),
          phone: userForm.phone.trim(),
          ...(isClient
            ? {
                password: userForm.autoGeneratePassword ? undefined : userForm.password,
                autoGeneratePassword: userForm.autoGeneratePassword,
                mustChangePassword: userForm.mustChangePassword,
                clientCompanyName: userForm.clientCompanyName.trim(),
                clientAddress: userForm.clientAddress.trim() || undefined,
                clientNotes: userForm.clientNotes.trim() || undefined,
                clientDriveLink: userForm.clientDriveLink.trim() || undefined,
                ...(userForm.createInitialProject && userForm.projectName.trim()
                  ? {
                      project: {
                        name: userForm.projectName.trim(),
                        code: userForm.projectCode.trim() || undefined,
                        description: userForm.projectDescription.trim() || undefined,
                        startDate: userForm.projectStartDate || undefined,
                        expectedEndDate: userForm.projectExpectedEndDate || undefined
                      }
                    }
                  : {})
              }
            : {
                password: userForm.password,
                branchId: userForm.branchId || null,
                parentUserId: userForm.parentUserId || null,
                roleIds: userForm.roleIds
              })
        };

        const res = await api.post('/auth/users', payload);
        const createdData = res.data?.data;
        if (isClient && createdData?.temporaryPassword) {
          setCreatedCredentialsBanner({
            email: createdData.email || userForm.email.trim(),
            temporaryPassword: createdData.temporaryPassword,
            companyName: userForm.clientCompanyName.trim()
          });
        } else {
          alert(isClient ? 'Client portal user created successfully!' : 'New user created and role(s) assigned successfully!');
        }
      }
      invalidateAllUserRoleQueries();
      setUserModalOpen(false);
    } catch (err: any) {
      alert(getApiError(err, 'Failed to save user'));
    }
  };

  const handleSaveQuickRoles = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignRolesUser) return;
    try {
      await api.patch(`/auth/users/${assignRolesUser.id}/roles`, {
        roleIds: quickRoleIds
      });
      alert(`Roles updated for ${assignRolesUser.firstName} ${assignRolesUser.lastName}!`);
      invalidateAllUserRoleQueries();
      setAssignRolesUser(null);
    } catch (err: any) {
      alert(getApiError(err, 'Failed to update user roles'));
    }
  };

  const handleSaveQuickParent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignParentUser) return;
    setQuickParentError(null);
    try {
      await api.patch(`/auth/users/${assignParentUser.id}/parent`, {
        parentUserId: quickParentId || null
      });
      alert(
        quickParentId
          ? `Parent user updated for ${assignParentUser.firstName} ${assignParentUser.lastName}!`
          : `Parent user removed for ${assignParentUser.firstName} ${assignParentUser.lastName}.`
      );
      invalidateAllUserRoleQueries();
      setAssignParentUser(null);
    } catch (err: any) {
      setQuickParentError(getApiError(err, 'Failed to update parent user'));
    }
  };

  const handleToggleUserStatus = async (u: any) => {
    if (u.id === currentUser?.id) {
      alert('Security Protection: You cannot deactivate your own account.');
      return;
    }
    const actionName = u.isActive ? 'deactivate' : 'activate';
    if (!confirm(`Are you sure you want to ${actionName} user "${u.firstName} ${u.lastName}"?`)) {
      return;
    }
    try {
      await api.patch(`/auth/users/${u.id}/status`);
      invalidateAllUserRoleQueries();
    } catch (err: any) {
      alert(getApiError(err, 'Failed to update user status'));
    }
  };

  const handleSaveResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPassUser) return;
    if (
      newPasswordValue.length < 8 ||
      !/[A-Za-z]/.test(newPasswordValue) ||
      !/[0-9]/.test(newPasswordValue)
    ) {
      alert('New password must be at least 8 characters and include at least one letter and one number.');
      return;
    }
    try {
      await api.post(`/auth/users/${resetPassUser.id}/reset-password`, {
        newPassword: newPasswordValue
      });
      alert(`Password reset successfully for ${resetPassUser.firstName}!`);
      setResetPassUser(null);
    } catch (err: any) {
      alert(getApiError(err, 'Failed to reset password'));
    }
  };

  const handleDeleteUser = async (u: any) => {
    if (u.id === currentUser?.id) {
      alert('Security Protection: You cannot delete your own account.');
      return;
    }
    if (
      !confirm(
        `Delete user "${u.firstName} ${u.lastName}" (${u.email})? If this user has historical activity, their account will be safely deactivated instead.`
      )
    ) {
      return;
    }
    try {
      const res = await api.delete(`/auth/users/${u.id}`);
      alert(res.data?.message || 'User deleted or archived.');
      invalidateAllUserRoleQueries();
    } catch (err: any) {
      alert(getApiError(err, 'Failed to delete user'));
    }
  };

  return (
    <div className="space-y-5">
      {/* SEQUENCED MODULE TABS & PRIMARY ACTION */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200">
        <div className="flex overflow-x-auto space-x-6 text-xs font-semibold">
          <button
            onClick={() => navigate('/users-roles/roles')}
            className={`flex items-center space-x-2 py-3 border-b-2 whitespace-nowrap transition-all ${
              activeTab === 'roles'
                ? 'border-blue-600 text-blue-600 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 inline-flex items-center justify-center text-[10px] font-bold">
              1
            </span>
            <Shield className="w-4 h-4" />
            <span>Roles &amp; Permissions ({roles.length})</span>
          </button>

          <button
            onClick={() => navigate('/users-roles/users')}
            className={`flex items-center space-x-2 py-3 border-b-2 whitespace-nowrap transition-all ${
              activeTab === 'users'
                ? 'border-blue-600 text-blue-600 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 inline-flex items-center justify-center text-[10px] font-bold">
              2
            </span>
            <Users className="w-4 h-4" />
            <span>Users &amp; Role Assignment ({users.length})</span>
          </button>

          <button
            onClick={() => navigate('/users-roles/hierarchy')}
            className={`flex items-center space-x-2 py-3 border-b-2 whitespace-nowrap transition-all ${
              activeTab === 'hierarchy'
                ? 'border-blue-600 text-blue-600 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 inline-flex items-center justify-center text-[10px] font-bold">
              3
            </span>
            <GitBranch className="w-4 h-4" />
            <span>Parent Hierarchy Tree</span>
          </button>
        </div>

        <div className="flex items-center gap-2 pb-2 sm:pb-0">
          {activeTab === 'roles' && canCreate && (
            <button
              onClick={openCreateRoleModal}
              className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Create Role &amp; Permissions</span>
            </button>
          )}

          {activeTab === 'users' && canCreate && (
            <button
              onClick={openAddUserModal}
              className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Create User &amp; Assign Role</span>
            </button>
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* TAB 1: ROLES & PERMISSIONS GRID                                */}
      {/* ============================================================== */}
      {activeTab === 'roles' && (
        <div className="space-y-4">
          <div className="bg-white p-3 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="relative w-full max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Search role by title, code, or description..."
                value={roleSearch}
                onChange={(e) => setRoleSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
              />
            </div>
            <span className="text-[11px] text-slate-500">
              Permissions available:{' '}
              <strong className="text-slate-800">{permissionsData?.all?.length || 0}</strong> across{' '}
              <strong className="text-slate-800">{Object.keys(permissionsData?.grouped || {}).length}</strong> modules
            </span>
          </div>

          <div className="bg-white border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[11px] tracking-wider">
                    <th className="py-2.5 px-3">Role Name &amp; Code</th>
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-3">Permissions Granted</th>
                    <th className="py-2.5 px-3">Assigned Users</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rolesLoading ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600 mb-2" />
                        <span className="text-slate-500 text-xs">Loading roles &amp; permissions...</span>
                      </td>
                    </tr>
                  ) : filteredRoles.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        No roles found. Click &ldquo;Create Role &amp; Permissions&rdquo; to add one.
                      </td>
                    </tr>
                  ) : (
                    filteredRoles.map((r: any) => {
                      const grantedModules = Array.from(
                        new Set((r.rolePermissions || []).map((rp: any) => rp?.permission?.module).filter(Boolean))
                      ) as string[];
                      return (
                        <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900">{r.name}</span>
                              {r.isSystem && (
                                <span className="text-[10px] bg-blue-50 text-blue-700 px-1.5 py-0.5 font-semibold border border-blue-200">
                                  System
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-[10px] text-slate-500">{r.code}</span>
                          </td>

                          <td className="py-2.5 px-3 text-slate-600 max-w-xs">
                            {r.description || <span className="text-slate-300">-</span>}
                          </td>

                          <td className="py-2.5 px-3">
                            {r.code === 'SUPER_ADMIN' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                                <Lock className="w-2.5 h-2.5" /> Full Access (*)
                              </span>
                            ) : (
                              <div className="space-y-1">
                                <span className="font-semibold text-blue-700">
                                  {r.rolePermissions?.length || 0} permission(s)
                                </span>
                                {grantedModules.length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                    {grantedModules.slice(0, 5).map((mod) => (
                                      <span
                                        key={mod}
                                        className="px-1.5 py-0.5 text-[10px] bg-slate-100 text-slate-700 border border-slate-200 font-medium"
                                      >
                                        {formatPermissionModuleLabel(mod)}
                                      </span>
                                    ))}
                                    {grantedModules.length > 5 && (
                                      <span className="text-[10px] text-slate-500">
                                        +{grantedModules.length - 5} more
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="py-2.5 px-3 font-semibold text-slate-800">
                            {r.userCount || 0} user(s)
                          </td>

                          <td className="py-2.5 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {r.code === 'SUPER_ADMIN' ? (
                                <span className="px-2.5 py-1 bg-purple-50 border border-purple-200 text-purple-700 font-semibold text-[11px] inline-flex items-center gap-1">
                                  <Lock className="w-3 h-3" /> Protected
                                </span>
                              ) : (
                                <button
                                  onClick={() => openEditRoleModal(r)}
                                  disabled={!canEdit}
                                  className="px-2.5 py-1 bg-blue-50 border border-blue-200 hover:bg-blue-600 hover:text-white text-blue-700 font-semibold text-[11px] inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                                >
                                  <Shield className="w-3 h-3" />
                                  <span>Edit &amp; Permissions</span>
                                </button>
                              )}

                              {!r.isSystem && canDelete && (
                                <button
                                  onClick={() => handleDeleteRole(r)}
                                  title={
                                    (r.userCount || 0) > 0
                                      ? 'Cannot delete role currently assigned to users'
                                      : 'Delete role'
                                  }
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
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
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: USERS GRID & DIRECT ROLE ASSIGNMENT                     */}
      {/* ============================================================== */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          {createdCredentialsBanner && (
            <div className="bg-emerald-50 border border-emerald-300 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-emerald-900">
                  Client Portal Login Created for {createdCredentialsBanner.companyName}
                </p>
                <p className="text-emerald-800 mt-1 font-mono">
                  Email: <strong>{createdCredentialsBanner.email}</strong> &nbsp;|&nbsp; Temporary Password:{' '}
                  <strong className="bg-white px-2 py-0.5 border border-emerald-300 select-all">
                    {createdCredentialsBanner.temporaryPassword}
                  </strong>
                </p>
                <p className="text-[11px] text-emerald-700 mt-1">
                  Share these credentials with your client. Save them now — the password is shown only once.
                </p>
              </div>
              <button
                onClick={() => setCreatedCredentialsBanner(null)}
                className="px-3 py-1 bg-white border border-emerald-300 text-emerald-800 font-semibold hover:bg-emerald-100"
              >
                Dismiss
              </button>
            </div>
          )}

          <div className="bg-white p-3 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="relative w-full max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Search user, email, phone or client company..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-500 font-medium">Type:</span>
              <select
                value={userTypeFilter}
                onChange={(e) => setUserTypeFilter(e.target.value as 'ALL' | 'STAFF' | 'CLIENT')}
                className="p-1.5 border border-slate-200 bg-white text-xs"
              >
                <option value="ALL">All Types</option>
                <option value="STAFF">Staff Only</option>
                <option value="CLIENT">Clients Only</option>
              </select>

              <span className="text-slate-500 font-medium ml-1">Role:</span>
              <select
                value={userRoleFilter}
                onChange={(e) => setUserRoleFilter(e.target.value)}
                className="p-1.5 border border-slate-200 bg-white text-xs"
              >
                <option value="ALL">All Roles</option>
                {roles.map((r: any) => (
                  <option key={r.id} value={r.name}>
                    {r.name}
                  </option>
                ))}
              </select>

              <span className="text-slate-500 font-medium ml-1">Status:</span>
              <select
                value={userStatusFilter}
                onChange={(e) => setUserStatusFilter(e.target.value)}
                className="p-1.5 border border-slate-200 bg-white text-xs"
              >
                <option value="ALL">All Status</option>
                <option value="ACTIVE">Active Only</option>
                <option value="DISABLED">Disabled Only</option>
              </select>
            </div>
          </div>

          <div className="bg-white border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[11px] tracking-wider">
                    <th className="py-2.5 px-3">User</th>
                    <th className="py-2.5 px-3">Contact</th>
                    <th className="py-2.5 px-3">Assigned Roles (Assign Here)</th>
                    <th className="py-2.5 px-3">Parent User / Team</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Last Login</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {usersLoading ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600 mb-2" />
                        <span className="text-slate-500 text-xs">Loading users...</span>
                      </td>
                    </tr>
                  ) : filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No users found matching the selected filters.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u: any) => (
                      <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-3">
                          <div className="flex items-center space-x-2.5">
                            <div
                              className={`w-7 h-7 font-bold rounded-full flex items-center justify-center text-xs uppercase ${
                                u.userType === 'CLIENT'
                                  ? 'bg-teal-100 text-teal-700'
                                  : 'bg-blue-100 text-blue-700'
                              }`}
                            >
                              {u.firstName?.[0]}
                              {u.lastName?.[0]}
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <p className="font-semibold text-slate-900">
                                  {u.firstName} {u.lastName}
                                </p>
                                <span
                                  className={`px-1.5 py-0.5 text-[9px] font-bold uppercase border ${
                                    u.userType === 'CLIENT'
                                      ? 'bg-teal-50 text-teal-700 border-teal-200'
                                      : 'bg-slate-100 text-slate-600 border-slate-200'
                                  }`}
                                >
                                  {u.userType === 'CLIENT' ? 'Client' : 'Staff'}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500">{u.email}</p>
                              {u.userType === 'CLIENT' && u.clientProfile?.companyName && (
                                <p className="text-[10px] font-semibold text-teal-700 flex items-center gap-1 mt-0.5">
                                  <Building2 className="w-3 h-3" />
                                  <span>{u.clientProfile.companyName}</span>
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-2.5 px-3 text-slate-600">
                          {u.phone ? (
                            <span className="flex items-center space-x-1">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span>{u.phone}</span>
                            </span>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>

                        <td className="py-2.5 px-3">
                          <div className="flex flex-wrap items-center gap-1">
                            {u.roles && u.roles.length > 0 ? (
                              u.roles.map((r: string, idx: number) => (
                                <span
                                  key={idx}
                                  className={`px-2 py-0.5 text-[10px] font-semibold border ${
                                    r === 'Super Administrator'
                                      ? 'bg-purple-50 text-purple-700 border-purple-200'
                                      : 'bg-slate-50 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {r}
                                </span>
                              ))
                            ) : (
                              <span className="text-amber-600 text-[11px] font-medium">No Role Assigned</span>
                            )}
                            {canEdit && u.userType !== 'CLIENT' && (
                              <button
                                onClick={() => {
                                  setAssignRolesUser(u);
                                  setQuickRoleIds(Array.isArray(u.roleIds) ? [...u.roleIds] : []);
                                }}
                                className="px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200"
                              >
                                Assign Role
                              </button>
                            )}
                          </div>
                        </td>

                        <td className="py-2.5 px-3">
                          {u.userType === 'CLIENT' ? (
                            <div className="space-y-1">
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 bg-teal-50 text-teal-700 border border-teal-200">
                                Client Portal ({u.clientProfile?.projectsCount ?? 0} project
                                {u.clientProfile?.projectsCount === 1 ? '' : 's'})
                              </span>
                              {u.clientId && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    onClick={() => navigate(`/projects?clientId=${u.clientId}`)}
                                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-700 hover:underline"
                                  >
                                    <FolderKanban className="w-3 h-3" />
                                    <span>Manage Projects</span>
                                  </button>
                                  {u.clientProfile?.driveLink && (
                                    <a
                                      href={u.clientProfile.driveLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 hover:underline"
                                    >
                                      <span>Drive Linked ↗</span>
                                    </a>
                                  )}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="space-y-1">
                              {u.parentUser ? (
                                <div className="text-[11px]">
                                  <span className="text-slate-400">Reports to: </span>
                                  <span className="font-semibold text-slate-800">
                                    {u.parentUser.firstName} {u.parentUser.lastName}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 bg-slate-100 text-slate-500 border border-slate-200">
                                  Top-level User
                                </span>
                              )}
                              {(u.subUsersCount ?? 0) > 0 && (
                                <div>
                                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200">
                                    <Users className="w-2.5 h-2.5" />
                                    {u.subUsersCount} sub-user{u.subUsersCount === 1 ? '' : 's'}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 px-3">
                          <button
                            disabled={!canEdit}
                            onClick={() => handleToggleUserStatus(u)}
                            className={`inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] font-bold border transition-colors disabled:opacity-60 ${
                              u.isActive
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                                : 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100'
                            }`}
                          >
                            <Power className="w-2.5 h-2.5" />
                            <span>{u.isActive ? 'ACTIVE' : 'DISABLED'}</span>
                          </button>
                        </td>

                        <td className="py-2.5 px-3 text-slate-500 text-[11px]">
                          {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('en-IN') : 'Never'}
                        </td>

                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end space-x-1">
                            {canEdit && (
                              <>
                                <button
                                  onClick={() => openEditUserModal(u)}
                                  title="Edit User & Roles"
                                  className="p-1 text-slate-500 hover:text-blue-600 hover:bg-blue-50 border border-slate-200"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                {u.userType !== 'CLIENT' && (
                                  <>
                                    <button
                                      onClick={() => {
                                        setAssignRolesUser(u);
                                        setQuickRoleIds(Array.isArray(u.roleIds) ? [...u.roleIds] : []);
                                      }}
                                      title="Assign Roles"
                                      className="p-1 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 border border-slate-200"
                                    >
                                      <Shield className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => {
                                        setAssignParentUser(u);
                                        setQuickParentId(u.parentUserId || u.parentUser?.id || '');
                                        setQuickParentError(null);
                                      }}
                                      title="Change Parent User"
                                      className="p-1 text-slate-500 hover:text-teal-600 hover:bg-teal-50 border border-slate-200"
                                    >
                                      <UserCog className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                                {u.userType === 'CLIENT' && u.clientId && (
                                  <button
                                    onClick={() => navigate(`/projects?clientId=${u.clientId}`)}
                                    title="Manage Client Projects"
                                    className="p-1 text-teal-600 hover:bg-teal-50 border border-teal-200"
                                  >
                                    <FolderKanban className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  onClick={() => {
                                    setResetPassUser(u);
                                    setNewPasswordValue('');
                                  }}
                                  title="Reset Password"
                                  className="p-1 text-slate-500 hover:text-amber-600 hover:bg-amber-50 border border-slate-200"
                                >
                                  <Key className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}

                            {canDelete && u.id !== currentUser?.id && (
                              <button
                                onClick={() => handleDeleteUser(u)}
                                title="Delete / Deactivate User"
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 3: HIERARCHY TREE                                          */}
      {/* ============================================================== */}
      {activeTab === 'hierarchy' && (
        <div className="space-y-4">
          <div className="bg-indigo-50 border border-indigo-200 p-3 text-xs text-indigo-800 flex items-start space-x-2">
            <GitBranch className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Organization Parent-User Reporting Hierarchy</p>
              <p className="text-[11px] text-indigo-700 mt-0.5">
                Parent users can automatically view and manage tasks and login/logout sessions for all sub-users nested under them.
              </p>
            </div>
          </div>

          <HierarchyTreeView
            nodes={hierarchyQuery.data || []}
            isLoading={hierarchyQuery.isLoading}
            isError={hierarchyQuery.isError}
            errorMessage={hierarchyQuery.error ? getApiError(hierarchyQuery.error) : undefined}
            currentUserId={currentUser?.id}
            onInspectSubUsers={isSuperAdmin ? (node) => setInspectParentNode(node) : undefined}
            onViewSessions={() => navigate('/sessions')}
          />
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: CREATE / EDIT ROLE WITH INLINE PERMISSION MATRIX        */}
      {/* ============================================================== */}
      {roleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white max-w-4xl w-full max-h-[92vh] flex flex-col p-6 shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-blue-600" />
                <h3 className="font-bold text-sm text-slate-900">
                  {editingRole ? `Edit Role & Permissions: ${editingRole.name}` : 'Create Role & Set Permissions'}
                </h3>
                {editingRole && (
                  <span className="font-mono text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 border border-slate-200">
                    {editingRole.code}
                  </span>
                )}
              </div>
              <button onClick={() => setRoleModalOpen(false)}>
                <X className="w-4 h-4 text-slate-400 hover:text-slate-600" />
              </button>
            </div>

            <form onSubmit={handleSaveRole} className="space-y-4 text-xs overflow-y-auto flex-1 pr-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Role Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sales Manager"
                    value={roleForm.name}
                    onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Role Code *</label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingRole)}
                    placeholder="e.g. SALES_MANAGER"
                    value={roleForm.code}
                    onChange={(e) => setRoleForm({ ...roleForm, code: e.target.value.toUpperCase() })}
                    className="w-full p-2 border border-slate-200 font-mono text-xs focus:outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <input
                  type="text"
                  placeholder="Describe this role's access scope..."
                  value={roleForm.description}
                  onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Select Permissions for This Role
                </label>
                <PermissionMatrixSelector
                  groupedPermissions={permissionsData?.grouped}
                  selectedIds={roleForm.permissionIds}
                  onChange={(nextIds) => setRoleForm((prev) => ({ ...prev, permissionIds: nextIds }))}
                  maxHeightClass="max-h-[340px]"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setRoleModalOpen(false)}
                  className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs inline-flex items-center gap-1.5"
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>{editingRole ? 'Update Role & Permissions' : 'Create Role with Permissions'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: CREATE / EDIT USER (WITH ROLE ASSIGNMENT)               */}
      {/* ============================================================== */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white max-w-xl w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">
                {editingUser
                  ? `Edit User: ${editingUser.firstName} ${editingUser.lastName}`
                  : 'Create User & Assign Role'}
              </h3>
              <button onClick={() => setUserModalOpen(false)}>
                <X className="w-4 h-4 text-slate-400 hover:text-slate-600" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-3 text-xs">
              {isSuperAdmin && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">User Type *</label>
                  <select
                    value={userForm.userType}
                    onChange={(e) =>
                      setUserForm((prev) => ({
                        ...prev,
                        userType: e.target.value as 'STAFF' | 'CLIENT'
                      }))
                    }
                    className="w-full p-2 border border-slate-200 bg-white text-xs font-semibold focus:outline-none focus:border-blue-500"
                  >
                    <option value="STAFF">Staff (Internal Employee)</option>
                    <option value="CLIENT">Client (External Portal User)</option>
                  </select>
                </div>
              )}

              {userForm.userType === 'CLIENT' && (
                <div className="p-3 bg-teal-50/60 border border-teal-200 space-y-3">
                  <div>
                    <label className="block font-semibold text-teal-900 mb-1">
                      Client Company / Brand Name *
                    </label>
                    <input
                      required
                      value={userForm.clientCompanyName}
                      onChange={(e) =>
                        setUserForm({ ...userForm, clientCompanyName: e.target.value })
                      }
                      placeholder="e.g., ABC Pvt Ltd"
                      className="w-full p-2 border border-teal-300 bg-white text-xs focus:outline-none focus:border-teal-600"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-teal-900 mb-1">Address</label>
                      <input
                        value={userForm.clientAddress}
                        onChange={(e) =>
                          setUserForm({ ...userForm, clientAddress: e.target.value })
                        }
                        placeholder="City, State"
                        className="w-full p-2 border border-teal-200 bg-white text-xs focus:outline-none focus:border-teal-600"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-teal-900 mb-1">
                        Internal Notes <span className="font-normal text-teal-700">(Hidden from Client)</span>
                      </label>
                      <input
                        value={userForm.clientNotes}
                        onChange={(e) =>
                          setUserForm({ ...userForm, clientNotes: e.target.value })
                        }
                        placeholder="Private admin notes..."
                        className="w-full p-2 border border-teal-200 bg-white text-xs focus:outline-none focus:border-teal-600"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-teal-900 mb-1">
                      Google Drive Folder Link <span className="font-normal text-teal-700">(Document Locker)</span>
                    </label>
                    <input
                      type="url"
                      value={userForm.clientDriveLink}
                      onChange={(e) =>
                        setUserForm({ ...userForm, clientDriveLink: e.target.value })
                      }
                      placeholder="https://drive.google.com/drive/folders/..."
                      className="w-full p-2 border border-teal-200 bg-white text-xs focus:outline-none focus:border-teal-600"
                    />
                    <p className="text-[10px] text-teal-700 mt-1">
                      Share folder as &ldquo;Anyone with the link → Viewer&rdquo; so all files display in Client&apos;s Document Locker.
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {userForm.userType === 'CLIENT' ? 'Contact First Name *' : 'First Name *'}
                  </label>
                  <input
                    required
                    value={userForm.firstName}
                    onChange={(e) => setUserForm({ ...userForm, firstName: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {userForm.userType === 'CLIENT' ? 'Contact Last Name' : 'Last Name *'}
                  </label>
                  <input
                    required={userForm.userType !== 'CLIENT'}
                    value={userForm.lastName}
                    onChange={(e) => setUserForm({ ...userForm, lastName: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email Address (Login ID) *</label>
                  <input
                    type="email"
                    required
                    value={userForm.email}
                    onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mobile Phone</label>
                  <input
                    type="text"
                    value={userForm.phone}
                    onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                    placeholder="+91..."
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {!editingUser && (
                <div className="space-y-2">
                  {userForm.userType === 'CLIENT' && (
                    <label className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={userForm.autoGeneratePassword}
                        onChange={(e) =>
                          setUserForm({ ...userForm, autoGeneratePassword: e.target.checked })
                        }
                        className="rounded-none border-slate-300 text-blue-600 focus:ring-0"
                      />
                      <span>Auto-generate strong temporary password (shown once after save)</span>
                    </label>
                  )}

                  {!(userForm.userType === 'CLIENT' && userForm.autoGeneratePassword) && (
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Initial Password *</label>
                      <input
                        type="password"
                        required
                        value={userForm.password}
                        onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                        placeholder="Min 8 chars (letters + numbers)"
                        className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  )}
                </div>
              )}

              {userForm.userType === 'CLIENT' && (
                <div className="space-y-2">
                  {!editingUser && (
                    <div className="border border-slate-200 p-3 bg-slate-50 space-y-2">
                      <label className="flex items-center space-x-2 text-xs font-semibold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={userForm.createInitialProject}
                          onChange={(e) =>
                            setUserForm({ ...userForm, createInitialProject: e.target.checked })
                          }
                          className="rounded-none border-slate-300 text-blue-600 focus:ring-0"
                        />
                        <span>Also Create Initial Project Now (Optional)</span>
                      </label>

                      {userForm.createInitialProject && (
                        <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-200">
                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">Project Name *</label>
                            <input
                              required
                              value={userForm.projectName}
                              onChange={(e) =>
                                setUserForm({ ...userForm, projectName: e.target.value })
                              }
                              placeholder="e.g., ERP Implementation"
                              className="w-full p-2 border border-slate-200 bg-white text-xs"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">Project Code</label>
                            <input
                              value={userForm.projectCode}
                              onChange={(e) =>
                                setUserForm({ ...userForm, projectCode: e.target.value })
                              }
                              placeholder="Auto (PRJ-0001)"
                              className="w-full p-2 border border-slate-200 bg-white text-xs"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">Start Date</label>
                            <input
                              type="date"
                              value={userForm.projectStartDate}
                              onChange={(e) =>
                                setUserForm({ ...userForm, projectStartDate: e.target.value })
                              }
                              className="w-full p-2 border border-slate-200 bg-white text-xs"
                            />
                          </div>
                          <div>
                            <label className="block font-semibold text-slate-700 mb-1">Expected End Date</label>
                            <input
                              type="date"
                              value={userForm.projectExpectedEndDate}
                              onChange={(e) =>
                                setUserForm({ ...userForm, projectExpectedEndDate: e.target.value })
                              }
                              className="w-full p-2 border border-slate-200 bg-white text-xs"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="p-2.5 bg-blue-50 border border-blue-200 text-[11px] text-blue-800">
                    Client accounts automatically receive the locked <strong>CLIENT</strong> portal role (view own projects &amp; assign tasks only to Super Admin). All internal ERP modules are blocked.
                  </div>
                </div>
              )}

              {userForm.userType === 'STAFF' && (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Parent User (Reports To) <span className="text-slate-400 font-normal">— Optional</span>
                    </label>
                    <select
                      value={userForm.parentUserId}
                      onChange={(e) => setUserForm({ ...userForm, parentUserId: e.target.value })}
                      className="w-full p-2 border border-slate-200 bg-white text-xs focus:outline-none focus:border-blue-500"
                    >
                      <option value="">None (Top-Level User)</option>
                      {users
                        .filter(
                          (candidate: any) =>
                            candidate.userType !== 'CLIENT' &&
                            (!editingUser || candidate.id !== editingUser.id)
                        )
                        .map((candidate: any) => (
                          <option key={candidate.id} value={candidate.id}>
                            {candidate.firstName} {candidate.lastName} ({candidate.email})
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Assign Roles</label>
                    <div className="grid grid-cols-2 gap-2 border border-slate-200 p-2.5 max-h-40 overflow-y-auto">
                      {roles
                        .filter((r: any) => r.code !== 'CLIENT')
                        .map((r: any) => {
                          const checked = userForm.roleIds.includes(r.id);
                          return (
                            <label
                              key={r.id}
                              className={`flex items-center space-x-2 text-xs cursor-pointer p-1 border ${
                                checked ? 'bg-blue-50 border-blue-200 font-semibold' : 'border-transparent hover:bg-slate-50'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setUserForm((prev) => ({
                                    ...prev,
                                    roleIds: checked
                                      ? prev.roleIds.filter((id) => id !== r.id)
                                      : [...prev.roleIds, r.id]
                                  }))
                                }
                                className="rounded-none border-slate-300 text-blue-600 focus:ring-0"
                              />
                              <span className="text-slate-800 truncate">{r.name}</span>
                            </label>
                          );
                        })}
                    </div>
                  </div>
                </>
              )}

              <div className="pt-3 border-t border-slate-100 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs">
                  {editingUser
                    ? 'Save Changes'
                    : userForm.userType === 'CLIENT'
                      ? 'Create Client Login'
                      : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: QUICK ASSIGN ROLES                                      */}
      {/* ============================================================== */}
      {assignRolesUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">Assign Roles to User</h3>
              <button onClick={() => setAssignRolesUser(null)}>
                <X className="w-4 h-4 text-slate-400 hover:text-slate-600" />
              </button>
            </div>
            <form onSubmit={handleSaveQuickRoles} className="space-y-3 text-xs">
              <p className="text-slate-600">
                Select roles for{' '}
                <strong className="text-slate-900">
                  {assignRolesUser.firstName} {assignRolesUser.lastName}
                </strong>{' '}
                ({assignRolesUser.email}).
              </p>
              <div className="space-y-1.5 max-h-60 overflow-y-auto border border-slate-200 p-2.5">
                {roles.map((r: any) => {
                  const checked = quickRoleIds.includes(r.id);
                  return (
                    <label
                      key={r.id}
                      className={`flex items-start gap-2 p-2 border cursor-pointer ${
                        checked ? 'bg-blue-50/70 border-blue-200' : 'bg-white border-slate-100 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setQuickRoleIds((prev) =>
                            checked ? prev.filter((id) => id !== r.id) : [...prev, r.id]
                          )
                        }
                        className="mt-0.5 rounded-none border-slate-300 text-blue-600 focus:ring-0"
                      />
                      <div>
                        <p className="font-semibold text-slate-900">
                          {r.name}{' '}
                          <span className="font-mono text-[10px] text-slate-400 font-normal">({r.code})</span>
                        </p>
                        {r.description && <p className="text-[10px] text-slate-500">{r.description}</p>}
                      </div>
                    </label>
                  );
                })}
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAssignRolesUser(null)}
                  className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold">
                  Save Roles
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: QUICK ASSIGN PARENT USER                                */}
      {/* ============================================================== */}
      {assignParentUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">Assign / Change Parent User</h3>
              <button onClick={() => setAssignParentUser(null)}>
                <X className="w-4 h-4 text-slate-400 hover:text-slate-600" />
              </button>
            </div>
            <form onSubmit={handleSaveQuickParent} className="space-y-3 text-xs">
              <p className="text-slate-600">
                Choose the reporting parent for{' '}
                <strong className="text-slate-900">
                  {assignParentUser.firstName} {assignParentUser.lastName}
                </strong>
                .
              </p>
              {quickParentError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {quickParentError}
                </div>
              )}
              <select
                value={quickParentId}
                onChange={(e) => setQuickParentId(e.target.value)}
                className="w-full p-2 border border-slate-200 bg-white text-xs focus:outline-none focus:border-blue-500"
              >
                <option value="">None — Top-Level User</option>
                {users
                  .filter((u: any) => u.id !== assignParentUser.id)
                  .map((u: any) => (
                    <option key={u.id} value={u.id}>
                      {u.firstName} {u.lastName} ({u.email})
                    </option>
                  ))}
              </select>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAssignParentUser(null)}
                  className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-bold">
                  Update Parent
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: RESET PASSWORD                                          */}
      {/* ============================================================== */}
      {resetPassUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white max-w-sm w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">Reset Password</h3>
              <button onClick={() => setResetPassUser(null)}>
                <X className="w-4 h-4 text-slate-400 hover:text-slate-600" />
              </button>
            </div>

            <form onSubmit={handleSaveResetPassword} className="space-y-4 text-xs">
              <p className="text-slate-600 text-xs">
                Set a new password for{' '}
                <span className="font-bold text-slate-900">
                  {resetPassUser.firstName} {resetPassUser.lastName}
                </span>
                . Active sessions will be revoked.
              </p>
              <input
                type="password"
                required
                value={newPasswordValue}
                onChange={(e) => setNewPasswordValue(e.target.value)}
                placeholder="Min 8 chars (letters + numbers)"
                className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
              />
              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setResetPassUser(null)}
                  className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs">
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: INSPECT SUB-USERS                                       */}
      {/* ============================================================== */}
      {inspectParentNode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white max-w-lg w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-200">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-slate-900">
                  Sub-Users under {getDisplayName(inspectParentNode)}
                </h3>
                <p className="text-[11px] text-slate-500">{inspectParentNode.email}</p>
              </div>
              <button onClick={() => setInspectParentNode(null)}>
                <X className="w-4 h-4 text-slate-400 hover:text-slate-600" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1 divide-y divide-slate-100 text-xs">
              {inspectedSubUsersQuery.isLoading ? (
                <div className="py-10 text-center">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-2" />
                  <span className="text-slate-500">Loading sub-users...</span>
                </div>
              ) : (inspectedSubUsersQuery.data || []).length === 0 ? (
                <div className="py-8 text-center text-slate-400">No sub-users assigned under this user.</div>
              ) : (
                (inspectedSubUsersQuery.data || []).map((sub) => (
                  <div key={sub.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{getDisplayName(sub)}</p>
                      <p className="text-[11px] text-slate-500 truncate">{sub.email}</p>
                      {sub.parentUser && (
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          Direct parent: {sub.parentUser.firstName} {sub.parentUser.lastName}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setInspectParentNode(null);
                        navigate('/sessions');
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 rounded shrink-0"
                    >
                      <CalendarDays className="w-3 h-3" />
                      <span>Sessions</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
