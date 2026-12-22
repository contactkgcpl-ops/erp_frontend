import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  Shield,
  Building2,
  Plus,
  Search,
  Filter,
  CheckCircle,
  Loader2,
  X,
  Edit3,
  Key,
  Trash2,
  Power,
  CheckSquare,
  Square,
  Lock,
  CreditCard,
  FileText,
  AlertTriangle,
  RefreshCw,
  Phone,
  Mail,
  MapPin,
  Upload,
  GitBranch,
  UserCog,
  CalendarDays
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { readAndOptimizeLogoFile } from '../utils/imageUpload';
import { HierarchyTreeView } from '../modules/sessions/HierarchyTreeView';
import {
  HierarchyNode,
  SessionUserRef,
  extractHierarchyRoots,
  getApiError,
  getDisplayName
} from '../modules/sessions/types';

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

export const SettingsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'users' | 'roles' | 'hierarchy' | 'company'>('users');
  const { user: currentUser, hasPermission } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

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

  const { data: companyProfile, isLoading: companyLoading } = useQuery({
    queryKey: ['systemCompany'],
    queryFn: async () => (await api.get('/auth/company')).data.data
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
  // USER MANAGEMENT STATE
  // -------------------------------------------------------------
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [userStatusFilter, setUserStatusFilter] = useState('ALL');

  // Modals
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [resetPassModalOpen, setResetPassModalOpen] = useState(false);
  const [resetPassUser, setResetPassUser] = useState<any | null>(null);
  const [newPasswordValue, setNewPasswordValue] = useState('');

  // Quick Assign Roles modal (PATCH /auth/users/:id/roles)
  const [assignRolesUser, setAssignRolesUser] = useState<any | null>(null);
  const [quickRoleIds, setQuickRoleIds] = useState<string[]>([]);

  // Quick Change Parent User modal (PATCH /auth/users/:id/parent)
  const [assignParentUser, setAssignParentUser] = useState<any | null>(null);
  const [quickParentId, setQuickParentId] = useState<string>('');
  const [quickParentError, setQuickParentError] = useState<string | null>(null);

  // Inspect Sub-Users modal (GET /auth/users/sub-users?parentUserId=<uuid>)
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

  // Form State: Add/Edit User
  const [userForm, setUserForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
    branchId: null as string | null,
    parentUserId: '',
    roleIds: [] as string[]
  });

  // -------------------------------------------------------------
  // ROLE & PERMISSIONS STATE
  // -------------------------------------------------------------
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [newRoleForm, setNewRoleForm] = useState({
    name: '',
    code: '',
    description: '',
    permissionIds: [] as string[]
  });

  const [permMatrixRole, setPermMatrixRole] = useState<any | null>(null);
  const [editRoleName, setEditRoleName] = useState('');
  const [editRoleDescription, setEditRoleDescription] = useState('');
  const [selectedPermIds, setSelectedPermIds] = useState<string[]>([]);

  // -------------------------------------------------------------
  // COMPANY FORM STATE
  // -------------------------------------------------------------
  const [companyForm, setCompanyForm] = useState({
    name: '',
    taxNumber: '',
    panNumber: '',
    email: '',
    phone: '',
    website: '',
    logoUrl: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    country: 'India',
    currency: 'INR'
  });

  // Pre-fill company form when loaded
  React.useEffect(() => {
    if (companyProfile) {
      setCompanyForm({
        name: companyProfile.name || '',
        taxNumber: companyProfile.taxNumber || '',
        panNumber: companyProfile.panNumber || '',
        email: companyProfile.email || '',
        phone: companyProfile.phone || '',
        website: companyProfile.website || '',
        logoUrl: companyProfile.logoUrl || '',
        address: companyProfile.address || '',
        city: companyProfile.city || '',
        state: companyProfile.state || '',
        pincode: companyProfile.pincode || '',
        country: companyProfile.country || 'India',
        currency: companyProfile.currency || 'INR'
      });
    }
  }, [companyProfile]);

  // -------------------------------------------------------------
  // FILTERED USERS
  // -------------------------------------------------------------
  const filteredUsers = useMemo(() => {
    return users.filter((u: any) => {
      const matchSearch =
        userSearch.trim() === '' ||
        `${u.firstName} ${u.lastName}`.toLowerCase().includes(userSearch.toLowerCase()) ||
        u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
        (u.phone && u.phone.includes(userSearch));

      const matchRole =
        userRoleFilter === 'ALL' || (u.roles && u.roles.includes(userRoleFilter));

      const matchStatus =
        userStatusFilter === 'ALL' ||
        (userStatusFilter === 'ACTIVE' && u.isActive) ||
        (userStatusFilter === 'DISABLED' && !u.isActive);

      return matchSearch && matchRole && matchStatus;
    });
  }, [users, userSearch, userRoleFilter, userStatusFilter]);

  // -------------------------------------------------------------
  // HANDLERS: USER CRUD
  // -------------------------------------------------------------
  const openAddUserModal = () => {
    setEditingUser(null);
    setUserForm({
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      phone: '',
      branchId: null,
      parentUserId: '',
      roleIds: roles[0] ? [roles[0].id] : []
    });
    setUserModalOpen(true);
  };

  const openEditUserModal = (u: any) => {
    setEditingUser(u);
    setUserForm({
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      password: '',
      phone: u.phone || '',
      branchId: u.branchId ?? null,
      parentUserId: u.parentUserId || u.parentUser?.id || '',
      roleIds: u.roleIds || []
    });
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingUser) {
        // Update user (PUT /api/v1/auth/users/:id)
        await api.put(`/auth/users/${editingUser.id}`, {
          firstName: userForm.firstName.trim(),
          lastName: userForm.lastName.trim(),
          phone: userForm.phone.trim(),
          parentUserId: userForm.parentUserId || null,
          roleIds: userForm.roleIds
        });
        alert('User details updated successfully!');
      } else {
        // Create user (POST /api/v1/auth/users)
        if (!userForm.password || userForm.password.length < 8 || !/[A-Za-z]/.test(userForm.password) || !/[0-9]/.test(userForm.password)) {
          alert('Password must be at least 8 characters and include at least one letter and one number.');
          return;
        }
        await api.post('/auth/users', {
          email: userForm.email.trim(),
          password: userForm.password,
          firstName: userForm.firstName.trim(),
          lastName: userForm.lastName.trim(),
          phone: userForm.phone.trim(),
          branchId: userForm.branchId || null,
          parentUserId: userForm.parentUserId || null,
          roleIds: userForm.roleIds
        });
        alert('New user created successfully!');
      }
      queryClient.invalidateQueries({ queryKey: ['systemUsers'] });
      queryClient.invalidateQueries({ queryKey: ['usersHierarchy'] });
      queryClient.invalidateQueries({ queryKey: ['mySubUsers'] });
      queryClient.invalidateQueries({ queryKey: ['taskSubUsers'] });
      queryClient.invalidateQueries({ queryKey: ['taskAssignees'] });
      setUserModalOpen(false);
    } catch (err: any) {
      alert(getApiError(err, 'Operation failed'));
    }
  };

  const openQuickAssignRoles = (u: any) => {
    setAssignRolesUser(u);
    setQuickRoleIds(Array.isArray(u.roleIds) ? [...u.roleIds] : []);
  };

  const handleSaveQuickRoles = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignRolesUser) return;
    try {
      await api.patch(`/auth/users/${assignRolesUser.id}/roles`, {
        roleIds: quickRoleIds
      });
      alert(`Roles updated for ${assignRolesUser.firstName} ${assignRolesUser.lastName}!`);
      queryClient.invalidateQueries({ queryKey: ['systemUsers'] });
      queryClient.invalidateQueries({ queryKey: ['usersHierarchy'] });
      setAssignRolesUser(null);
    } catch (err: any) {
      alert(getApiError(err, 'Failed to update user roles'));
    }
  };

  const openQuickAssignParent = (u: any) => {
    setAssignParentUser(u);
    setQuickParentId(u.parentUserId || u.parentUser?.id || '');
    setQuickParentError(null);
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
      queryClient.invalidateQueries({ queryKey: ['systemUsers'] });
      queryClient.invalidateQueries({ queryKey: ['usersHierarchy'] });
      queryClient.invalidateQueries({ queryKey: ['mySubUsers'] });
      queryClient.invalidateQueries({ queryKey: ['taskSubUsers'] });
      queryClient.invalidateQueries({ queryKey: ['taskAssignees'] });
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
      queryClient.invalidateQueries({ queryKey: ['systemUsers'] });
      queryClient.invalidateQueries({ queryKey: ['usersHierarchy'] });
      queryClient.invalidateQueries({ queryKey: ['mySubUsers'] });
      queryClient.invalidateQueries({ queryKey: ['taskAssignees'] });
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update user status');
    }
  };

  const handleOpenResetPass = (u: any) => {
    setResetPassUser(u);
    setNewPasswordValue('');
    setResetPassModalOpen(true);
  };

  const handleSaveResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPassUser) return;
    if (newPasswordValue.length < 8 || !/[A-Za-z]/.test(newPasswordValue) || !/[0-9]/.test(newPasswordValue)) {
      alert('New password must be at least 8 characters and include at least one letter and one number.');
      return;
    }
    try {
      await api.post(`/auth/users/${resetPassUser.id}/reset-password`, {
        newPassword: newPasswordValue
      });
      alert(`Password reset successfully for ${resetPassUser.firstName}!`);
      setResetPassModalOpen(false);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to reset password');
    }
  };

  const handleDeleteUser = async (u: any) => {
    if (u.id === currentUser?.id) {
      alert('Security Protection: You cannot delete your own account.');
      return;
    }
    if (!confirm(`Delete user "${u.firstName} ${u.lastName}" (${u.email})? If this user has created orders or records, their account will be safely archived instead.`)) {
      return;
    }
    try {
      const res = await api.delete(`/auth/users/${u.id}`);
      alert(res.data.message || 'User deleted or archived.');
      queryClient.invalidateQueries({ queryKey: ['systemUsers'] });
      queryClient.invalidateQueries({ queryKey: ['usersHierarchy'] });
      queryClient.invalidateQueries({ queryKey: ['mySubUsers'] });
      queryClient.invalidateQueries({ queryKey: ['taskAssignees'] });
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete user');
    }
  };

  // -------------------------------------------------------------
  // HANDLERS: ROLES & PERMISSIONS
  // -------------------------------------------------------------
  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/auth/roles', {
        name: newRoleForm.name.trim(),
        code: newRoleForm.code.trim().toUpperCase(),
        description: newRoleForm.description.trim() || undefined,
        permissionIds: newRoleForm.permissionIds
      });
      alert('Role created successfully!');
      queryClient.invalidateQueries({ queryKey: ['systemRoles'] });
      setRoleModalOpen(false);
      setNewRoleForm({ name: '', code: '', description: '', permissionIds: [] });
    } catch (err: any) {
      alert(getApiError(err, 'Failed to create role'));
    }
  };

  const openPermissionMatrix = (role: any) => {
    setPermMatrixRole(role);
    setEditRoleName(role.name || '');
    setEditRoleDescription(role.description || '');
    setSelectedPermIds(extractRolePermissionIds(role));
  };

  const togglePermission = (permId: string) => {
    setSelectedPermIds(prev =>
      prev.includes(permId) ? prev.filter(id => id !== permId) : [...prev, permId]
    );
  };

  const toggleModulePermissions = (modulePerms: any[], allSelected: boolean) => {
    const modulePermIds = modulePerms.map(p => p.id);
    if (allSelected) {
      // Unselect all in module
      setSelectedPermIds(prev => prev.filter(id => !modulePermIds.includes(id)));
    } else {
      // Select all in module
      setSelectedPermIds(prev => Array.from(new Set([...prev, ...modulePermIds])));
    }
  };

  const handleSavePermissions = async () => {
    if (!permMatrixRole) return;
    if (!editRoleName.trim()) {
      alert('Role name cannot be empty.');
      return;
    }
    try {
      // PUT /api/v1/auth/roles/:id supports name, description, and permissionIds
      await api.put(`/auth/roles/${permMatrixRole.id}`, {
        name: editRoleName.trim(),
        description: editRoleDescription.trim(),
        permissionIds: selectedPermIds
      });
      alert(`Role "${editRoleName.trim()}" and permissions updated successfully!`);
      queryClient.invalidateQueries({ queryKey: ['systemRoles'] });
      setPermMatrixRole(null);
    } catch (err: any) {
      alert(getApiError(err, 'Failed to update role & permissions'));
    }
  };

  const handleDeleteRole = async (role: any) => {
    if (role.isSystem) {
      alert('Protected: System standard roles cannot be deleted.');
      return;
    }
    if ((role.userCount || 0) > 0) {
      alert(`Cannot delete "${role.name}" because it is currently assigned to ${role.userCount} user(s).`);
      return;
    }
    if (!confirm(`Are you sure you want to delete role "${role.name}"?`)) return;
    try {
      await api.delete(`/auth/roles/${role.id}`);
      alert('Role deleted successfully.');
      queryClient.invalidateQueries({ queryKey: ['systemRoles'] });
    } catch (err: any) {
      alert(getApiError(err, 'Failed to delete role'));
    }
  };

  // -------------------------------------------------------------
  // HANDLERS: COMPANY PROFILE
  // -------------------------------------------------------------
  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/auth/company', companyForm);
      alert('Company profile & statutory details updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['systemCompany'] });
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update company profile');
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. TOP HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">System Settings & Governance</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Single-Company ERP: User Management, Roles & Granular Permissions & Business Identity
          </p>
        </div>

        {activeTab === 'users' && canCreate && (
          <button
            onClick={openAddUserModal}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-none shadow-xs transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add New User</span>
          </button>
        )}

        {activeTab === 'roles' && canCreate && (
          <button
            onClick={() => {
              setNewRoleForm({ name: '', code: '', description: '', permissionIds: [] });
              setRoleModalOpen(true);
            }}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-none shadow-xs transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Create Custom Role</span>
          </button>
        )}
      </div>

      {/* 2. NAVIGATION TABS */}
      <div className="flex overflow-x-auto border-b border-slate-200 space-x-6 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('users')}
          className={`flex items-center space-x-2 py-3 border-b-2 whitespace-nowrap transition-all ${
            activeTab === 'users' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>System Users ({users.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('hierarchy')}
          className={`flex items-center space-x-2 py-3 border-b-2 whitespace-nowrap transition-all ${
            activeTab === 'hierarchy' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <GitBranch className="w-4 h-4" />
          <span>Hierarchy Tree</span>
        </button>

        <button
          onClick={() => setActiveTab('roles')}
          className={`flex items-center space-x-2 py-3 border-b-2 whitespace-nowrap transition-all ${
            activeTab === 'roles' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Shield className="w-4 h-4" />
          <span>Roles & Permissions Matrix ({roles.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('company')}
          className={`flex items-center space-x-2 py-3 border-b-2 whitespace-nowrap transition-all ${
            activeTab === 'company' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Company & Legal Profile</span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* TAB 1: USERS MANAGEMENT                                         */}
      {/* ============================================================== */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          {/* Search & Filters */}
          <div className="bg-white p-3 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center space-x-2 flex-1 min-w-[240px]">
              <div className="relative w-full max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  placeholder="Search user by name, email or phone..."
                  value={userSearch}
                  onChange={e => setUserSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <span className="text-slate-500 font-medium">Role:</span>
              <select
                value={userRoleFilter}
                onChange={e => setUserRoleFilter(e.target.value)}
                className="p-1.5 border border-slate-200 bg-white text-xs"
              >
                <option value="ALL">All Roles</option>
                {roles.map((r: any) => (
                  <option key={r.id} value={r.name}>{r.name}</option>
                ))}
              </select>

              <span className="text-slate-500 font-medium ml-2">Status:</span>
              <select
                value={userStatusFilter}
                onChange={e => setUserStatusFilter(e.target.value)}
                className="p-1.5 border border-slate-200 bg-white text-xs"
              >
                <option value="ALL">All Status</option>
                <option value="ACTIVE">Active Only</option>
                <option value="DISABLED">Disabled Only</option>
              </select>
            </div>
          </div>

          {/* Users Table */}
          <div className="bg-white border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[11px] tracking-wider">
                    <th className="py-2.5 px-3">User</th>
                    <th className="py-2.5 px-3">Contact</th>
                    <th className="py-2.5 px-3">Assigned Roles</th>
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
                        <span className="text-slate-500 text-xs">Loading authorized users...</span>
                      </td>
                    </tr>
                  ) : filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No system users found matching the selected filters.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u: any) => (
                      <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-3">
                          <div className="flex items-center space-x-2.5">
                            <div className="w-7 h-7 bg-blue-100 text-blue-700 font-bold rounded-full flex items-center justify-center text-xs uppercase">
                              {u.firstName?.[0]}{u.lastName?.[0]}
                            </div>
                            <div>
                              <p className="font-semibold text-slate-900">{u.firstName} {u.lastName}</p>
                              <p className="text-[11px] text-slate-500">{u.email}</p>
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
                          <div className="flex flex-wrap gap-1">
                            {u.roles && u.roles.length > 0 ? (
                              u.roles.map((r: string, idx: number) => (
                                <span
                                  key={idx}
                                  className={`px-2 py-0.5 text-[10px] font-semibold border ${
                                    r === 'Super Administrator'
                                      ? 'bg-purple-50 text-purple-700 border-purple-200'
                                      : r === 'Administrator'
                                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                                      : 'bg-slate-50 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {r}
                                </span>
                              ))
                            ) : (
                              <span className="text-slate-400 text-[11px]">No Role</span>
                            )}
                          </div>
                        </td>

                        <td className="py-2.5 px-3">
                          <div className="space-y-1">
                            {u.parentUser ? (
                              <div className="text-[11px]">
                                <span className="text-slate-400">Reports to: </span>
                                <span className="font-semibold text-slate-800">
                                  {u.parentUser.firstName} {u.parentUser.lastName}
                                </span>
                              </div>
                            ) : (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 bg-slate-100 text-slate-500 border border-slate-200 rounded">
                                Top-level User
                              </span>
                            )}
                            {(u.subUsersCount ?? 0) > 0 && (
                              <div>
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded">
                                  <Users className="w-2.5 h-2.5" />
                                  {u.subUsersCount} sub-user{u.subUsersCount === 1 ? '' : 's'}
                                </span>
                              </div>
                            )}
                          </div>
                        </td>

                        <td className="py-2.5 px-3">
                          <button
                            disabled={!canEdit}
                            onClick={() => handleToggleUserStatus(u)}
                            title={canEdit ? 'Click to toggle account status' : 'Read-only permission'}
                            className={`inline-flex items-center space-x-1 px-2 py-0.5 text-[10px] font-bold border transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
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
                                  title="Edit User Profile, Roles & Parent"
                                  className="p-1 text-slate-500 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 transition-colors"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  onClick={() => openQuickAssignRoles(u)}
                                  title="Assign / Replace Roles"
                                  className="p-1 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 border border-slate-200 transition-colors"
                                >
                                  <Shield className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  onClick={() => openQuickAssignParent(u)}
                                  title="Assign / Change Parent User"
                                  className="p-1 text-slate-500 hover:text-teal-600 hover:bg-teal-50 border border-slate-200 transition-colors"
                                >
                                  <UserCog className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  onClick={() => handleOpenResetPass(u)}
                                  title="Reset Password"
                                  className="p-1 text-slate-500 hover:text-amber-600 hover:bg-amber-50 border border-slate-200 transition-colors"
                                >
                                  <Key className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}

                            {canDelete && u.id !== currentUser?.id && (
                              <button
                                onClick={() => handleDeleteUser(u)}
                                title="Delete / Deactivate User"
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors"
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
      {/* TAB: HIERARCHY TREE                                             */}
      {/* ============================================================== */}
      {activeTab === 'hierarchy' && (
        <div className="space-y-4">
          <div className="bg-indigo-50 border border-indigo-200 p-3 text-xs text-indigo-800 flex items-start space-x-2">
            <GitBranch className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Organization Parent-User Reporting Hierarchy</p>
              <p className="text-[11px] text-indigo-700 mt-0.5">
                Parent users can automatically view and manage tasks and login/logout sessions for all sub-users nested under them.
                {isSuperAdmin ? ' Click "Sub-users" on any node to inspect their recursive team.' : ''}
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
      {/* TAB 2: ROLES & PERMISSIONS MATRIX                               */}
      {/* ============================================================== */}
      {activeTab === 'roles' && (
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 p-3 text-xs text-blue-800 flex items-start space-x-2">
            <Shield className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Role-Based Access Control (RBAC) Governance</p>
              <p className="text-[11px] text-blue-700 mt-0.5">
                Each role defines what operations users can perform across CRM, Orders, Inventory, Purchase, Production, Finance, and Settings.
                Click <strong>"Configure Permissions"</strong> on any role to customize its access matrix.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rolesLoading ? (
              <div className="col-span-3 py-12 text-center">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600 mb-2" />
                <span className="text-slate-500 text-xs">Loading roles catalog...</span>
              </div>
            ) : (
              roles.map((r: any) => (
                <div key={r.id} className="bg-white border border-slate-200 p-4 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between mb-2">
                      <h4 className="font-bold text-sm text-slate-900">{r.name}</h4>
                      <span className="font-mono text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 border border-slate-200">
                        {r.code}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 mb-3 min-h-[36px]">
                      {r.description || 'Custom company operational role'}
                    </p>

                    <div className="flex items-center space-x-3 text-xs text-slate-600 mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase">Assigned Users</span>
                        <span className="font-bold text-slate-800">{r.userCount || 0} Staff</span>
                      </div>
                      <div className="border-l border-slate-200 pl-3">
                        <span className="text-slate-400 block text-[10px] uppercase">Granted Perms</span>
                        <span className="font-bold text-blue-600">{r.rolePermissions?.length || 0} Actions</span>
                      </div>
                      {r.isSystem && (
                        <div className="ml-auto">
                          <span className="text-[10px] bg-blue-50 text-blue-700 px-2 py-0.5 font-semibold border border-blue-200">
                            System Role
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      onClick={() => openPermissionMatrix(r)}
                      disabled={!canEdit}
                      className="px-3 py-1.5 bg-blue-50 border border-blue-300 hover:bg-blue-600 hover:text-white text-blue-700 font-semibold text-xs flex items-center space-x-1.5 transition-colors disabled:opacity-50"
                    >
                      <Shield className="w-3.5 h-3.5" />
                      <span>Edit Role & Permissions</span>
                    </button>

                    {!r.isSystem && canDelete && (
                      <button
                        onClick={() => handleDeleteRole(r)}
                        title={
                          (r.userCount || 0) > 0
                            ? 'Cannot delete role currently assigned to users'
                            : 'Delete custom role'
                        }
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 3: COMPANY & LEGAL PROFILE                                  */}
      {/* ============================================================== */}
      {activeTab === 'company' && (
        <div className="bg-white border border-slate-200 p-6 shadow-xs max-w-4xl space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="font-bold text-base text-slate-900">Company Identity & Statutory Details</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              These details are automatically printed on Sales Orders, Quotations, Invoices, Delivery Challans and Inbound GRN documents.
            </p>
          </div>

          {companyLoading ? (
            <div className="py-12 text-center">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600" />
            </div>
          ) : (
            <form onSubmit={handleSaveCompany} className="space-y-4 text-xs">
              <div className="flex items-center space-x-4 p-3 rounded-lg border border-slate-200 bg-slate-50/70">
                <div className="w-14 h-14 rounded-lg bg-white border border-slate-200 p-1 flex items-center justify-center overflow-hidden shrink-0">
                  {companyForm.logoUrl ? (
                    <img src={companyForm.logoUrl} alt="Company Logo" className="w-full h-full object-contain" />
                  ) : (
                    <Building2 className="w-6 h-6 text-slate-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-800">Company Brand Logo</p>
                  <p className="text-[11px] text-slate-500">PNG, JPG, WEBP or SVG (max 5MB)</p>
                </div>
                <div className="flex items-center space-x-2">
                  <label className="cursor-pointer inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{companyForm.logoUrl ? 'Change' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const logoData = await readAndOptimizeLogoFile(file);
                          setCompanyForm(prev => ({ ...prev, logoUrl: logoData }));
                        } catch (err: any) {
                          alert(err.message || 'Invalid logo image');
                        } finally {
                          e.target.value = '';
                        }
                      }}
                    />
                  </label>
                  {companyForm.logoUrl && (
                    <button
                      type="button"
                      onClick={() => setCompanyForm(prev => ({ ...prev, logoUrl: '' }))}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-semibold"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Company Legal Name *</label>
                  <input
                    type="text"
                    required
                    value={companyForm.name}
                    onChange={e => setCompanyForm({ ...companyForm, name: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">GSTIN Tax Identifier</label>
                  <input
                    type="text"
                    placeholder="e.g. 24AAACA1234A1Z5"
                    value={companyForm.taxNumber}
                    onChange={e => setCompanyForm({ ...companyForm, taxNumber: e.target.value.toUpperCase() })}
                    className="w-full p-2 border border-slate-200 font-mono text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">PAN Card Number</label>
                  <input
                    type="text"
                    placeholder="e.g. AAACA1234A"
                    value={companyForm.panNumber}
                    onChange={e => setCompanyForm({ ...companyForm, panNumber: e.target.value.toUpperCase() })}
                    className="w-full p-2 border border-slate-200 font-mono text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Official Email Address *</label>
                  <input
                    type="email"
                    required
                    value={companyForm.email}
                    onChange={e => setCompanyForm({ ...companyForm, email: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Official Contact Phone *</label>
                  <input
                    type="text"
                    required
                    value={companyForm.phone}
                    onChange={e => setCompanyForm({ ...companyForm, phone: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Official Website</label>
                  <input
                    type="text"
                    placeholder="https://..."
                    value={companyForm.website}
                    onChange={e => setCompanyForm({ ...companyForm, website: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Registered Address (Factory / Premises) *</label>
                <textarea
                  rows={2}
                  required
                  value={companyForm.address}
                  onChange={e => setCompanyForm({ ...companyForm, address: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">City *</label>
                  <input
                    type="text"
                    required
                    value={companyForm.city}
                    onChange={e => setCompanyForm({ ...companyForm, city: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">State *</label>
                  <input
                    type="text"
                    required
                    value={companyForm.state}
                    onChange={e => setCompanyForm({ ...companyForm, state: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pincode *</label>
                  <input
                    type="text"
                    required
                    value={companyForm.pincode}
                    onChange={e => setCompanyForm({ ...companyForm, pincode: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex justify-end">
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-none shadow-xs transition-colors"
                >
                  Save Business Profile
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: ADD / EDIT USER                                          */}
      {/* ============================================================== */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">
                {editingUser ? `Edit User Profile: ${editingUser.firstName} ${editingUser.lastName}` : 'Add New System User'}
              </h3>
              <button onClick={() => setUserModalOpen(false)}>
                <X className="w-4 h-4 text-slate-400 hover:text-slate-600" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">First Name *</label>
                  <input
                    required
                    value={userForm.firstName}
                    onChange={e => setUserForm({ ...userForm, firstName: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Last Name *</label>
                  <input
                    required
                    value={userForm.lastName}
                    onChange={e => setUserForm({ ...userForm, lastName: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    disabled={Boolean(editingUser)}
                    value={userForm.email}
                    onChange={e => setUserForm({ ...userForm, email: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mobile Phone</label>
                  <input
                    type="text"
                    value={userForm.phone}
                    onChange={e => setUserForm({ ...userForm, phone: e.target.value })}
                    placeholder="+91..."
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {!editingUser && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Initial Password *</label>
                  <input
                    type="password"
                    required
                    value={userForm.password}
                    onChange={e => setUserForm({ ...userForm, password: e.target.value })}
                    placeholder="Min 8 chars (letters + numbers)"
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Parent User (Reports To) <span className="text-slate-400 font-normal">— Optional</span>
                </label>
                <select
                  value={userForm.parentUserId}
                  onChange={e => setUserForm({ ...userForm, parentUserId: e.target.value })}
                  className="w-full p-2 border border-slate-200 bg-white text-xs focus:outline-none focus:border-blue-500"
                >
                  <option value="">None (Top-Level User)</option>
                  {users
                    .filter((candidate: any) => !editingUser || candidate.id !== editingUser.id)
                    .map((candidate: any) => (
                      <option key={candidate.id} value={candidate.id}>
                        {candidate.firstName} {candidate.lastName} ({candidate.email})
                      </option>
                    ))}
                </select>
                <p className="text-[10px] text-slate-400 mt-1">
                  The parent user can view this user&apos;s tasks and login/logout sessions.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Assign Roles (RBAC Access)</label>
                <div className="grid grid-cols-2 gap-2 border border-slate-200 p-2.5 max-h-40 overflow-y-auto">
                  {roles.map((r: any) => {
                    const checked = userForm.roleIds.includes(r.id);
                    return (
                      <label key={r.id} className="flex items-center space-x-2 text-xs cursor-pointer hover:bg-slate-50 p-1">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            if (checked) {
                              setUserForm({
                                ...userForm,
                                roleIds: userForm.roleIds.filter(id => id !== r.id)
                              });
                            } else {
                              setUserForm({
                                ...userForm,
                                roleIds: [...userForm.roleIds, r.id]
                              });
                            }
                          }}
                          className="rounded-none border-slate-300 text-blue-600 focus:ring-0"
                        />
                        <span className="text-slate-800">{r.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
                >
                  {editingUser ? 'Save Changes' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: RESET PASSWORD                                           */}
      {/* ============================================================== */}
      {resetPassModalOpen && resetPassUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white max-w-sm w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">Reset Password</h3>
              <button onClick={() => setResetPassModalOpen(false)}>
                <X className="w-4 h-4 text-slate-400 hover:text-slate-600" />
              </button>
            </div>

            <form onSubmit={handleSaveResetPassword} className="space-y-4 text-xs">
              <p className="text-slate-600 text-xs">
                Set a new password for <span className="font-bold text-slate-900">{resetPassUser.firstName} {resetPassUser.lastName}</span> ({resetPassUser.email}).
                Their current session will be immediately revoked.
              </p>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">New Password *</label>
                <input
                  type="password"
                  required
                  value={newPasswordValue}
                  onChange={e => setNewPasswordValue(e.target.value)}
                  placeholder="Min 8 chars (letters + numbers)"
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setResetPassModalOpen(false)}
                  className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs"
                >
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: CREATE CUSTOM ROLE                                       */}
      {/* ============================================================== */}
      {roleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white max-w-2xl w-full max-h-[90vh] flex flex-col p-6 shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">Create Custom Organization Role</h3>
              <button onClick={() => setRoleModalOpen(false)}>
                <X className="w-4 h-4 text-slate-400 hover:text-slate-600" />
              </button>
            </div>

            <form onSubmit={handleCreateRole} className="space-y-3 text-xs overflow-y-auto flex-1 pr-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Role Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Team Lead"
                    value={newRoleForm.name}
                    onChange={e => setNewRoleForm({ ...newRoleForm, name: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Role Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. TEAM_LEAD"
                    value={newRoleForm.code}
                    onChange={e => setNewRoleForm({ ...newRoleForm, code: e.target.value.toUpperCase() })}
                    className="w-full p-2 border border-slate-200 font-mono text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Role Description</label>
                <textarea
                  rows={2}
                  placeholder="Can manage sub-user tasks..."
                  value={newRoleForm.description}
                  onChange={e => setNewRoleForm({ ...newRoleForm, description: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              {permissionsData?.grouped && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700">
                      Initial Permissions <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <span className="text-[11px] text-blue-600 font-semibold">
                      {newRoleForm.permissionIds.length} selected
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 mb-2">
                    Task and Session APIs work for any logged-in user even if no extra module permissions are checked.
                  </p>
                  {Object.keys(permissionsData.grouped).length === 0 ? (
                    <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-[11px] flex items-center gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        No module permissions are configured in the database yet. You can still create this role now and assign permissions later once seeded.
                      </span>
                    </div>
                  ) : (
                  <div className="border border-slate-200 max-h-56 overflow-y-auto divide-y divide-slate-100">
                    {Object.entries(permissionsData.grouped).map(([moduleName, modulePerms]: [string, any]) => (
                      <div key={moduleName} className="p-2.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                          {moduleName}
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                          {modulePerms.map((p: any) => {
                            const checked = newRoleForm.permissionIds.includes(p.id);
                            return (
                              <label
                                key={p.id}
                                className={`flex items-center gap-1.5 p-1.5 border text-[11px] cursor-pointer ${
                                  checked
                                    ? 'bg-blue-50 border-blue-200 text-blue-900 font-semibold'
                                    : 'bg-white border-slate-100 hover:bg-slate-50 text-slate-700'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setNewRoleForm(prev => ({
                                      ...prev,
                                      permissionIds: checked
                                        ? prev.permissionIds.filter(id => id !== p.id)
                                        : [...prev.permissionIds, p.id]
                                    }))
                                  }
                                  className="rounded-none border-slate-300 text-blue-600 focus:ring-0"
                                />
                                <span className="truncate">{p.action}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                  )}
                </div>
              )}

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
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
                >
                  Create Role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: QUICK ASSIGN ROLES (PATCH /auth/users/:id/roles)         */}
      {/* ============================================================== */}
      {assignRolesUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">Assign Roles</h3>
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
                          setQuickRoleIds(prev =>
                            checked ? prev.filter(id => id !== r.id) : [...prev, r.id]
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
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                >
                  Save Roles
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: QUICK ASSIGN PARENT USER (PATCH /auth/users/:id/parent)  */}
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
                . Circular assignments are blocked by the server.
              </p>
              {quickParentError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {quickParentError}
                </div>
              )}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Parent User</label>
                <select
                  value={quickParentId}
                  onChange={e => setQuickParentId(e.target.value)}
                  className="w-full p-2 border border-slate-200 bg-white text-xs focus:outline-none focus:border-blue-500"
                >
                  <option value="">None — Remove Parent User (Top-Level)</option>
                  {users
                    .filter((u: any) => u.id !== assignParentUser.id)
                    .map((u: any) => (
                      <option key={u.id} value={u.id}>
                        {u.firstName} {u.lastName} ({u.email})
                      </option>
                    ))}
                </select>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAssignParentUser(null)}
                  className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-bold"
                >
                  Update Parent
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: INSPECT SUB-USERS (GET /auth/users/sub-users?parentUserId)*/}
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

      {/* ============================================================== */}
      {/* MODAL: VISUAL PERMISSIONS MATRIX CHECKLIST                      */}
      {/* ============================================================== */}
      {permMatrixRole && permissionsData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-200 bg-slate-50 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Shield className="w-4 h-4 text-blue-600" />
                  <h3 className="font-bold text-sm text-slate-900">
                    Edit Role & Permissions Matrix
                  </h3>
                  <span className="font-mono text-[10px] bg-slate-200 text-slate-700 px-2 py-0.5">
                    {permMatrixRole.code}
                  </span>
                </div>

                <button onClick={() => setPermMatrixRole(null)}>
                  <X className="w-5 h-5 text-slate-400 hover:text-slate-600" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Role Name *</label>
                  <input
                    type="text"
                    value={editRoleName}
                    onChange={e => setEditRoleName(e.target.value)}
                    className="w-full p-2 border border-slate-200 bg-white text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Description</label>
                  <input
                    type="text"
                    value={editRoleDescription}
                    onChange={e => setEditRoleDescription(e.target.value)}
                    placeholder="Role responsibilities..."
                    className="w-full p-2 border border-slate-200 bg-white text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Matrix Body */}
            <div className="p-4 overflow-y-auto space-y-4 flex-1">
              {Object.keys(permissionsData.grouped || {}).length === 0 && (
                <div className="p-8 bg-amber-50 border border-amber-200 text-center space-y-2">
                  <AlertTriangle className="w-7 h-7 text-amber-500 mx-auto" />
                  <p className="text-xs font-bold text-amber-900">
                    No permissions found in database
                  </p>
                  <p className="text-[11px] text-amber-800 max-w-md mx-auto">
                    <code className="px-1 py-0.5 bg-amber-100 rounded text-[10px]">GET /api/v1/auth/permissions</code> returned an empty list. Please seed module permissions on the backend to configure the matrix. You can still update this role&apos;s name and description above.
                  </p>
                </div>
              )}
              {Object.entries(permissionsData.grouped || {}).map(([moduleName, modulePerms]: [string, any]) => {
                const modulePermIds = modulePerms.map((p: any) => p.id);
                const allSelected = modulePermIds.every((id: string) => selectedPermIds.includes(id));
                const someSelected = modulePermIds.some((id: string) => selectedPermIds.includes(id)) && !allSelected;

                return (
                  <div key={moduleName} className="border border-slate-200 bg-white">
                    {/* Module Header Bar */}
                    <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => toggleModulePermissions(modulePerms, allSelected)}
                          className="flex items-center space-x-1.5 text-xs font-bold text-slate-800 hover:text-blue-600"
                        >
                          {allSelected ? (
                            <CheckSquare className="w-4 h-4 text-blue-600" />
                          ) : someSelected ? (
                            <div className="w-4 h-4 border border-blue-600 bg-blue-100 flex items-center justify-center">
                              <div className="w-2 h-2 bg-blue-600" />
                            </div>
                          ) : (
                            <Square className="w-4 h-4 text-slate-400" />
                          )}
                          <span className="uppercase tracking-wider text-[11px]">{moduleName}</span>
                        </button>
                        <span className="text-[10px] text-slate-400 font-normal">
                          ({modulePerms.filter((p: any) => selectedPermIds.includes(p.id)).length} of {modulePerms.length} enabled)
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleModulePermissions(modulePerms, allSelected)}
                        className="text-[10px] text-blue-600 hover:underline font-semibold"
                      >
                        {allSelected ? 'Deselect Module' : 'Select All'}
                      </button>
                    </div>

                    {/* Permissions Grid */}
                    <div className="p-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                      {modulePerms.map((p: any) => {
                        const isChecked = selectedPermIds.includes(p.id);
                        return (
                          <label
                            key={p.id}
                            className={`flex items-start space-x-2 p-2 border text-xs cursor-pointer transition-colors ${
                              isChecked
                                ? 'bg-blue-50/60 border-blue-200 text-blue-900'
                                : 'bg-white border-slate-100 hover:bg-slate-50 text-slate-700'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => togglePermission(p.id)}
                              className="mt-0.5 rounded-none border-slate-300 text-blue-600 focus:ring-0"
                            />
                            <div>
                              <p className="font-semibold text-[11px] leading-tight">{p.action}</p>
                              {p.description && (
                                <p className="text-[10px] text-slate-400 mt-0.5 leading-tight">{p.description}</p>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Modal Footer */}
            <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <span className="text-xs text-slate-600 font-medium">
                Total <strong className="text-blue-600">{selectedPermIds.length}</strong> permissions assigned
              </span>

              <div className="flex space-x-2">
                <button
                  type="button"
                  onClick={() => setPermMatrixRole(null)}
                  className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSavePermissions}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs"
                >
                  Save Permissions Matrix
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
