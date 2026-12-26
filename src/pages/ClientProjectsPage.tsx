import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  MessageSquare,
  MessageSquarePlus,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { AttachmentList, AttachmentUploader } from '../components/common/AttachmentUploader';
import { InlineProjectTaskPanel } from '../components/projects/InlineProjectTaskPanel';
import { SelectedAttachmentFile, buildMultipartFormData } from '../utils/fileUpload';
import { getApiError } from '../modules/sessions/types';
import { CreateEditTaskModal } from '../modules/tasks/CreateEditTaskModal';
import { TaskPriorityBadge, TaskStatusBadge } from '../modules/tasks/TaskBadges';
import { TaskUserRef, formatShortDate } from '../modules/tasks/types';

const PROJECT_STATUSES = ['PLANNING', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CANCELLED'] as const;
const MILESTONE_STATUSES = ['TODO', 'IN_PROGRESS', 'COMPLETED'] as const;

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'COMPLETED':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'IN_PROGRESS':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'ON_HOLD':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'CANCELLED':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export const ClientProjectsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialClientId = searchParams.get('clientId') || 'ALL';
  const initialProjectId = searchParams.get('projectId') || null;
  const [clientFilter, setClientFilter] = useState(initialClientId);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(initialProjectId);

  // Create / Edit Project Modal
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<any | null>(null);
  const [projectForm, setProjectForm] = useState({
    clientId: '',
    code: '',
    name: '',
    description: '',
    status: 'PLANNING',
    autoCalculateProgress: true,
    startDate: '',
    expectedEndDate: ''
  });

  // Add / Edit Milestone Modal
  const [milestoneModalOpen, setMilestoneModalOpen] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState<any | null>(null);
  const [milestoneForm, setMilestoneForm] = useState({
    title: '',
    description: '',
    sortOrder: 1,
    dueDate: '',
    status: 'TODO'
  });

  // Inline Task Modal & Expanded Inline Task Panel
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [defaultMilestoneId, setDefaultMilestoneId] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  // Add Update Form
  const [updateForm, setUpdateForm] = useState({
    title: '',
    message: '',
    isClientVisible: true
  });
  const [updateAttachments, setUpdateAttachments] = useState<SelectedAttachmentFile[]>([]);

  const clientsQuery = useQuery({
    queryKey: ['clientsList'],
    queryFn: async () => (await api.get('/clients?limit=100')).data.data?.items || []
  });

  const projectsQuery = useQuery({
    queryKey: ['projectsList', clientFilter, statusFilter, search],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (clientFilter && clientFilter !== 'ALL') params.set('clientId', clientFilter);
      if (statusFilter && statusFilter !== 'ALL') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      params.set('limit', '100');
      return (await api.get(`/projects?${params.toString()}`)).data.data;
    }
  });

  const detailQuery = useQuery({
    queryKey: ['projectDetail', selectedProjectId],
    enabled: Boolean(selectedProjectId),
    queryFn: async () => (await api.get(`/projects/${selectedProjectId}`)).data.data
  });

  const assigneesQuery = useQuery<TaskUserRef[]>({
    queryKey: ['taskAssignees'],
    queryFn: async () => (await api.get('/tasks/assignees')).data.data || []
  });

  const clients = clientsQuery.data || [];
  const projects = projectsQuery.data?.items || [];
  const selectedProject = detailQuery.data;

  const invalidateProjectQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['projectsList'] });
    queryClient.invalidateQueries({ queryKey: ['projectDetail'] });
    queryClient.invalidateQueries({ queryKey: ['clientsList'] });
    queryClient.invalidateQueries({ queryKey: ['systemUsers'] });
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
    queryClient.invalidateQueries({ queryKey: ['taskSummary'] });
  };

  const openCreateProjectModal = () => {
    setEditingProject(null);
    setProjectForm({
      clientId: clientFilter !== 'ALL' ? clientFilter : (clients[0]?.id || ''),
      code: '',
      name: '',
      description: '',
      status: 'PLANNING',
      autoCalculateProgress: true,
      startDate: new Date().toISOString().slice(0, 10),
      expectedEndDate: ''
    });
    setProjectModalOpen(true);
  };

  const openEditProjectModal = (p: any) => {
    setEditingProject(p);
    setProjectForm({
      clientId: p.clientId,
      code: p.code || '',
      name: p.name || '',
      description: p.description || '',
      status: p.status || 'PLANNING',
      autoCalculateProgress: Boolean(p.autoCalculateProgress),
      startDate: p.startDate ? String(p.startDate).slice(0, 10) : '',
      expectedEndDate: p.expectedEndDate ? String(p.expectedEndDate).slice(0, 10) : ''
    });
    setProjectModalOpen(true);
  };

  const saveProjectMutation = useMutation({
    mutationFn: async () => {
      if (editingProject) {
        return (
          await api.put(`/projects/${editingProject.id}`, {
            name: projectForm.name.trim(),
            description: projectForm.description.trim() || null,
            status: projectForm.status,
            autoCalculateProgress: projectForm.autoCalculateProgress,
            startDate: projectForm.startDate || null,
            expectedEndDate: projectForm.expectedEndDate || null
          })
        ).data.data;
      }
      return (
        await api.post('/projects', {
          clientId: projectForm.clientId,
          code: projectForm.code.trim() || undefined,
          name: projectForm.name.trim(),
          description: projectForm.description.trim() || undefined,
          status: projectForm.status,
          autoCalculateProgress: projectForm.autoCalculateProgress,
          startDate: projectForm.startDate || undefined,
          expectedEndDate: projectForm.expectedEndDate || undefined
        })
      ).data.data;
    },
    onSuccess: (saved) => {
      invalidateProjectQueries();
      setProjectModalOpen(false);
      if (saved?.id) setSelectedProjectId(saved.id);
    },
    onError: (err) => alert(getApiError(err, 'Failed to save project'))
  });

  const deleteProjectMutation = useMutation({
    mutationFn: async (projectId: string) => api.delete(`/projects/${projectId}`),
    onSuccess: () => {
      setSelectedProjectId(null);
      invalidateProjectQueries();
    },
    onError: (err) => alert(getApiError(err, 'Failed to delete project'))
  });

  const saveMilestoneMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title: milestoneForm.title.trim(),
        description: milestoneForm.description.trim() || null,
        sortOrder: Number(milestoneForm.sortOrder) || 1,
        dueDate: milestoneForm.dueDate || null,
        status: milestoneForm.status
      };
      if (editingMilestone) {
        return (
          await api.put(`/projects/${selectedProjectId}/milestones/${editingMilestone.id}`, payload)
        ).data.data;
      }
      return (
        await api.post(`/projects/${selectedProjectId}/milestones`, payload)
      ).data.data;
    },
    onSuccess: () => {
      setMilestoneModalOpen(false);
      setEditingMilestone(null);
      setMilestoneForm({
        title: '',
        description: '',
        sortOrder: (selectedProject?.milestones?.length || 0) + 2,
        dueDate: '',
        status: 'TODO'
      });
      invalidateProjectQueries();
    },
    onError: (err) => alert(getApiError(err, 'Failed to save milestone'))
  });

  const openAddMilestoneModal = () => {
    setEditingMilestone(null);
    setMilestoneForm({
      title: '',
      description: '',
      sortOrder: (selectedProject?.milestones?.length || 0) + 1,
      dueDate: '',
      status: 'TODO'
    });
    setMilestoneModalOpen(true);
  };

  const openEditMilestoneModal = (m: any) => {
    setEditingMilestone(m);
    setMilestoneForm({
      title: m.title || '',
      description: m.description || '',
      sortOrder: Number(m.sortOrder) || 0,
      dueDate: m.dueDate ? String(m.dueDate).slice(0, 10) : '',
      status: m.status || 'TODO'
    });
    setMilestoneModalOpen(true);
  };

  const updateMilestoneStatusMutation = useMutation({
    mutationFn: async ({ milestoneId, status }: { milestoneId: string; status: string }) => {
      return (
        await api.put(`/projects/${selectedProjectId}/milestones/${milestoneId}`, { status })
      ).data.data;
    },
    onSuccess: () => invalidateProjectQueries(),
    onError: (err) => alert(getApiError(err, 'Failed to update milestone'))
  });

  const deleteMilestoneMutation = useMutation({
    mutationFn: async (milestoneId: string) =>
      api.delete(`/projects/${selectedProjectId}/milestones/${milestoneId}`),
    onSuccess: () => invalidateProjectQueries(),
    onError: (err) => alert(getApiError(err, 'Failed to delete milestone'))
  });

  const postUpdateMutation = useMutation({
    mutationFn: async () => {
      const fields = {
        title: updateForm.title.trim(),
        message: updateForm.message.trim(),
        isClientVisible: updateForm.isClientVisible
      };
      const body =
        updateAttachments.length > 0
          ? buildMultipartFormData(fields, updateAttachments)
          : fields;
      return (await api.post(`/projects/${selectedProjectId}/updates`, body)).data.data;
    },
    onSuccess: () => {
      setUpdateForm({ title: '', message: '', isClientVisible: true });
      setUpdateAttachments([]);
      invalidateProjectQueries();
    },
    onError: (err) => alert(getApiError(err, 'Failed to post update'))
  });

  const clientStats = useMemo(() => {
    const active = projects.filter((p: any) => ['PLANNING', 'IN_PROGRESS'].includes(p.status)).length;
    const completed = projects.filter((p: any) => p.status === 'COMPLETED').length;
    return { total: projects.length, active, completed, totalClients: clients.length };
  }, [projects, clients]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        <button
          onClick={openCreateProjectModal}
          disabled={clients.length === 0}
          title={clients.length === 0 ? 'Create a Client user in Users & Roles first' : 'Create new project'}
          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          <span>New Project</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div className="bg-white border border-slate-200 p-3">
          <span className="text-slate-500 font-semibold uppercase text-[10px]">Total Clients</span>
          <p className="text-lg font-bold text-slate-900 mt-0.5">{clientStats.totalClients}</p>
        </div>
        <div className="bg-white border border-slate-200 p-3">
          <span className="text-slate-500 font-semibold uppercase text-[10px]">Total Projects</span>
          <p className="text-lg font-bold text-slate-900 mt-0.5">{clientStats.total}</p>
        </div>
        <div className="bg-white border border-slate-200 p-3">
          <span className="text-slate-500 font-semibold uppercase text-[10px]">Active Projects</span>
          <p className="text-lg font-bold text-blue-700 mt-0.5">{clientStats.active}</p>
        </div>
        <div className="bg-white border border-slate-200 p-3">
          <span className="text-slate-500 font-semibold uppercase text-[10px]">Completed</span>
          <p className="text-lg font-bold text-emerald-700 mt-0.5">{clientStats.completed}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="relative w-full max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search project code, name, or client..."
            className="w-full pl-8 pr-3 py-1.5 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-500 font-medium">Client:</span>
          <select
            value={clientFilter}
            onChange={(e) => {
              const next = e.target.value;
              setClientFilter(next);
              const updated = new URLSearchParams(searchParams);
              if (next !== 'ALL') updated.set('clientId', next);
              else updated.delete('clientId');
              setSearchParams(updated, { replace: true });
            }}
            className="p-1.5 border border-slate-200 bg-white text-xs"
          >
            <option value="ALL">All Clients</option>
            {clients.map((c: any) => (
              <option key={c.id} value={c.id}>
                {c.companyName} ({c.contactName})
              </option>
            ))}
          </select>

          <span className="text-slate-500 font-medium ml-1">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="p-1.5 border border-slate-200 bg-white text-xs"
          >
            <option value="ALL">All Statuses</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace('_', ' ')}
              </option>
            ))}
          </select>

          <button
            onClick={() => invalidateProjectQueries()}
            className="p-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
            title="Refresh"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Split View: Projects Table + Selected Project Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className={selectedProjectId ? 'lg:col-span-5' : 'lg:col-span-12'}>
          <div className="bg-white border border-slate-200 overflow-hidden">
            {projectsQuery.isLoading ? (
              <div className="p-10 text-center text-xs text-slate-500">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600 mb-2" />
                Loading client projects...
              </div>
            ) : projects.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500 space-y-2">
                <p className="font-semibold text-slate-700">No client projects found.</p>
                <p>
                  {clients.length === 0
                    ? 'First create a Client user in Users & Roles (User Type = CLIENT), then add projects here.'
                    : 'Click "New Project" above to create a project for a client.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-600 font-semibold">
                      <th className="py-2.5 px-3">Project</th>
                      <th className="py-2.5 px-3">Client</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Tasks Status</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {projects.map((p: any) => (
                      <tr
                        key={p.id}
                        onClick={() => setSelectedProjectId(p.id)}
                        className={`cursor-pointer transition-colors ${
                          selectedProjectId === p.id ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 px-3">
                          <p className="font-bold text-slate-900">{p.name}</p>
                          <p className="text-[10px] font-mono text-slate-500">
                            {p.code} • {p.completedMilestonesCount}/{p.milestonesCount} milestones
                          </p>
                        </td>
                        <td className="py-2.5 px-3">
                          <p className="font-medium text-slate-800">{p.client?.companyName}</p>
                          <p className="text-[10px] text-slate-500">{p.client?.contactName}</p>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold border ${statusBadgeClass(p.status)}`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 min-w-[165px]">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                            <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 border border-slate-200">
                              Total: {p.tasksCount ?? 0}
                            </span>
                            <span className="px-1.5 py-0.5 bg-amber-50 text-amber-700 border border-amber-200">
                              Pending: {p.pendingTasksCount ?? 0}
                            </span>
                            <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Done: {p.completedTasksCount ?? 0}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => openEditProjectModal(p)}
                              className="p-1 border border-slate-200 text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                              title="Edit Project"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                if (confirm(`Delete project "${p.name}"?`)) {
                                  deleteProjectMutation.mutate(p.id);
                                }
                              }}
                              className="p-1 border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                              title="Delete Project"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Detail Panel */}
        {selectedProjectId && (
          <div className="lg:col-span-7 space-y-4">
            {detailQuery.isLoading || !selectedProject ? (
              <div className="bg-white border border-slate-200 p-10 text-center text-xs text-slate-500">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600 mb-2" />
                Loading project details...
              </div>
            ) : (
              <>
                <div className="bg-white border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] px-1.5 py-0.5 bg-slate-100 border border-slate-200 font-bold text-slate-700">
                          {selectedProject.code}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold border ${statusBadgeClass(
                            selectedProject.status
                          )}`}
                        >
                          {selectedProject.status}
                        </span>
                      </div>
                      <h2 className="text-base font-bold text-slate-900 mt-1">
                        {selectedProject.name}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Client: <strong>{selectedProject.client?.companyName}</strong> (
                        {selectedProject.client?.contactName})
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => openEditProjectModal(selectedProject)}
                        className="px-2.5 py-1 border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-semibold"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => setSelectedProjectId(null)}
                        className="p-1 text-slate-400 hover:text-slate-700"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {selectedProject.description && (
                    <p className="text-xs text-slate-600 bg-slate-50 p-2.5 border border-slate-200">
                      {selectedProject.description}
                    </p>
                  )}

                  {/* Project Tasks Progress Summary */}
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="p-2.5 bg-slate-50 border border-slate-200">
                      <span className="text-[10px] font-bold uppercase text-slate-500">Total Tasks</span>
                      <p className="text-base font-bold text-slate-900 mt-0.5">
                        {selectedProject.tasksSummary?.total ?? 0}
                      </p>
                    </div>
                    <div className="p-2.5 bg-amber-50/70 border border-amber-200">
                      <span className="text-[10px] font-bold uppercase text-amber-700">Pending Tasks</span>
                      <p className="text-base font-bold text-amber-800 mt-0.5">
                        {selectedProject.tasksSummary?.pending ?? 0}
                      </p>
                    </div>
                    <div className="p-2.5 bg-emerald-50/70 border border-emerald-200">
                      <span className="text-[10px] font-bold uppercase text-emerald-700">Completed Tasks</span>
                      <p className="text-base font-bold text-emerald-800 mt-0.5">
                        {selectedProject.tasksSummary?.completed ?? 0}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Milestones Card */}
                <div className="bg-white border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                      Project Milestones ({selectedProject.milestones?.length || 0})
                    </h3>
                    <button
                      onClick={openAddMilestoneModal}
                      className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Milestone</span>
                    </button>
                  </div>

                  {(selectedProject.milestones || []).length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center border border-dashed border-slate-200">
                      No milestones yet. Add milestones to track and auto-calculate project progress.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {selectedProject.milestones.map((m: any) => (
                        <div
                          key={m.id}
                          className="p-2.5 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-slate-50"
                        >
                          <div className="space-y-0.5 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[10px] text-slate-400">#{m.sortOrder}</span>
                              <span className="font-semibold text-slate-900">{m.title}</span>
                            </div>
                            {m.description && (
                              <p className="text-[11px] text-slate-500">{m.description}</p>
                            )}
                            {m.dueDate && (
                              <p className="text-[11px] text-slate-500 flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                Due: {new Date(m.dueDate).toLocaleDateString('en-IN')}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setDefaultMilestoneId(m.id);
                                setTaskModalOpen(true);
                              }}
                              className="px-2 py-0.5 border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-[10px] font-semibold"
                              title="Add task for this milestone"
                            >
                              + Task
                            </button>
                            <select
                              value={m.status}
                              onChange={(e) =>
                                updateMilestoneStatusMutation.mutate({
                                  milestoneId: m.id,
                                  status: e.target.value
                                })
                              }
                              className={`p-1 text-[11px] font-bold border ${statusBadgeClass(m.status)}`}
                            >
                              {MILESTONE_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() => openEditMilestoneModal(m)}
                              className="p-1 text-slate-400 hover:text-blue-600 border border-slate-200"
                              title="Edit Milestone"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                if (confirm(`Delete milestone "${m.title}"?`)) {
                                  deleteMilestoneMutation.mutate(m.id);
                                }
                              }}
                              className="p-1 text-slate-400 hover:text-rose-600 border border-slate-200"
                              title="Delete Milestone"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Progress Updates Card */}
                <div className="bg-white border border-slate-200 p-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    Progress Updates Timeline
                  </h3>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!updateForm.title.trim() || !updateForm.message.trim()) return;
                      postUpdateMutation.mutate();
                    }}
                    className="p-3 bg-slate-50 border border-slate-200 space-y-2 text-xs"
                  >
                    <input
                      required
                      value={updateForm.title}
                      onChange={(e) => setUpdateForm({ ...updateForm, title: e.target.value })}
                      placeholder="Update headline (e.g., Module 1 Ready for UAT)"
                      className="w-full p-2 border border-slate-200 bg-white text-xs"
                    />
                    <textarea
                      required
                      rows={2}
                      value={updateForm.message}
                      onChange={(e) => setUpdateForm({ ...updateForm, message: e.target.value })}
                      placeholder="Detailed progress update message..."
                      className="w-full p-2 border border-slate-200 bg-white text-xs"
                    />
                    <AttachmentUploader
                      compact
                      label="Attach Update Documents"
                      files={updateAttachments}
                      onChange={setUpdateAttachments}
                      disabled={postUpdateMutation.isPending}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={updateForm.isClientVisible}
                          onChange={(e) =>
                            setUpdateForm({ ...updateForm, isClientVisible: e.target.checked })
                          }
                          className="rounded-none border-slate-300 text-blue-600"
                        />
                        <span>Visible in Client Portal</span>
                      </label>
                      <button
                        type="submit"
                        disabled={postUpdateMutation.isPending}
                        className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center gap-1"
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5" />
                        <span>Post Update</span>
                      </button>
                    </div>
                  </form>

                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {(selectedProject.updates || []).map((u: any) => (
                      <div key={u.id} className="p-2.5 border border-slate-200 text-xs space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{u.title}</span>
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold border ${
                              u.isClientVisible
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            {u.isClientVisible ? (
                              <>
                                <Eye className="w-3 h-3" /> Client Visible
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3 h-3" /> Internal Only
                              </>
                            )}
                          </span>
                        </div>
                        <p className="text-slate-600 whitespace-pre-line">{u.message}</p>
                        {Array.isArray(u.attachments) && u.attachments.length > 0 && (
                          <AttachmentList
                            compact
                            attachments={u.attachments}
                            getDownloadUrl={(att) =>
                              `/projects/${selectedProject.id}/updates/${u.id}/attachments/${att.id}`
                            }
                          />
                        )}
                        <p className="text-[10px] text-slate-400">
                          {new Date(u.createdAt).toLocaleString('en-IN')}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Linked Project Tasks */}
                <div className="bg-white border border-slate-200 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <CheckSquare className="w-4 h-4 text-blue-600" />
                      <div>
                        <p className="font-bold text-slate-900">
                          Project Tasks &amp; Client Requests ({selectedProject.tasksSummary?.total || 0})
                        </p>
                        <p className="text-[11px] text-slate-500">
                          TODO: {selectedProject.tasksSummary?.todo || 0} • In Progress:{' '}
                          {selectedProject.tasksSummary?.inProgress || 0} • Completed:{' '}
                          {selectedProject.tasksSummary?.completed || 0}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setTaskModalOpen(true)}
                        className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[11px] flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Project Task</span>
                      </button>
                      <button
                        onClick={() => navigate(`/tasks?projectId=${selectedProject.id}`)}
                        className="px-2.5 py-1 border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-[11px]"
                      >
                        Open Board
                      </button>
                    </div>
                  </div>

                  {(selectedProject.tasks || []).length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center border border-dashed border-slate-200">
                      No tasks linked to this project yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {selectedProject.tasks.map((t: any) => {
                        const isExpanded = selectedTaskId === t.id;
                        const commentCount = t._count?.comments ?? 0;
                        const docCount = t._count?.attachments ?? t.attachments?.length ?? 0;
                        return (
                          <div key={t.id} className="space-y-2">
                            <div
                              onClick={() => setSelectedTaskId(isExpanded ? null : t.id)}
                              className={`p-2.5 border cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                                isExpanded
                                  ? 'border-blue-400 bg-blue-50/40'
                                  : 'border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono text-[10px] font-bold text-blue-700">
                                    {t.taskNumber}
                                  </span>
                                  {t.source === 'CLIENT' && (
                                    <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase bg-teal-50 text-teal-800 border border-teal-200">
                                      Client Request
                                    </span>
                                  )}
                                  {t.isClientVisible && (
                                    <span className="px-1.5 py-0.5 text-[9px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      Visible to Client
                                    </span>
                                  )}
                                  {t.milestone && (
                                    <span className="px-1.5 py-0.5 text-[9px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                      {t.milestone.title}
                                    </span>
                                  )}
                                  {commentCount > 0 && (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-500">
                                      <MessageSquare className="w-3 h-3" /> {commentCount}
                                    </span>
                                  )}
                                  {docCount > 0 && (
                                    <span className="inline-flex items-center gap-0.5 text-[10px] text-blue-600 font-medium">
                                      <Paperclip className="w-3 h-3" /> {docCount}
                                    </span>
                                  )}
                                </div>
                                <p className="font-semibold text-slate-900 truncate mt-0.5">
                                  {t.title}
                                </p>
                                {t.dueDate && (
                                  <p className="text-[10px] text-slate-500">
                                    Due: {formatShortDate(t.dueDate)}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <TaskPriorityBadge priority={t.priority} compact />
                                <TaskStatusBadge status={t.status} compact />
                                <span className="text-[10px] font-semibold text-blue-700 ml-1">
                                  {isExpanded ? 'Hide' : 'Open'}
                                </span>
                              </div>
                            </div>

                            {isExpanded && (
                              <InlineProjectTaskPanel
                                taskId={t.id}
                                onClose={() => setSelectedTaskId(null)}
                                onOpenFullPage={(id) => navigate(`/tasks/${id}`)}
                                onUpdated={invalidateProjectQueries}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Create / Edit Project Modal */}
      {projectModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white max-w-lg w-full p-5 border border-slate-200 shadow-2xl space-y-3 text-xs">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">
                {editingProject ? `Edit Project: ${editingProject.code}` : 'Create New Client Project'}
              </h3>
              <button onClick={() => setProjectModalOpen(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveProjectMutation.mutate();
              }}
              className="space-y-3"
            >
              {!editingProject && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Client *</label>
                  <select
                    required
                    value={projectForm.clientId}
                    onChange={(e) => setProjectForm({ ...projectForm, clientId: e.target.value })}
                    className="w-full p-2 border border-slate-200 bg-white text-xs"
                  >
                    <option value="">Select client...</option>
                    {clients.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.companyName} ({c.contactName})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Project Name *</label>
                  <input
                    required
                    value={projectForm.name}
                    onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs"
                  />
                </div>
                {!editingProject && (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Project Code</label>
                    <input
                      value={projectForm.code}
                      onChange={(e) => setProjectForm({ ...projectForm, code: e.target.value })}
                      placeholder="Auto (PRJ-0001)"
                      className="w-full p-2 border border-slate-200 text-xs"
                    />
                  </div>
                )}
                {editingProject && (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Status</label>
                    <select
                      value={projectForm.status}
                      onChange={(e) => setProjectForm({ ...projectForm, status: e.target.value })}
                      className="w-full p-2 border border-slate-200 bg-white text-xs"
                    >
                      {PROJECT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={projectForm.startDate}
                    onChange={(e) => setProjectForm({ ...projectForm, startDate: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Expected End Date</label>
                  <input
                    type="date"
                    value={projectForm.expectedEndDate}
                    onChange={(e) =>
                      setProjectForm({ ...projectForm, expectedEndDate: e.target.value })
                    }
                    className="w-full p-2 border border-slate-200 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={projectForm.description}
                  onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setProjectModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 bg-white text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveProjectMutation.isPending}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold"
                >
                  {saveProjectMutation.isPending ? 'Saving...' : 'Save Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Milestone Modal */}
      {milestoneModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white max-w-md w-full p-5 border border-slate-200 shadow-2xl space-y-3 text-xs">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">
                {editingMilestone ? 'Edit Project Milestone' : 'Add Project Milestone'}
              </h3>
              <button
                onClick={() => {
                  setMilestoneModalOpen(false);
                  setEditingMilestone(null);
                }}
              >
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMilestoneMutation.mutate();
              }}
              className="space-y-3"
            >
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Milestone Title *</label>
                <input
                  required
                  value={milestoneForm.title}
                  onChange={(e) => setMilestoneForm({ ...milestoneForm, title: e.target.value })}
                  placeholder="e.g., UAT & Go Live"
                  className="w-full p-2 border border-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={milestoneForm.description}
                  onChange={(e) =>
                    setMilestoneForm({ ...milestoneForm, description: e.target.value })
                  }
                  placeholder="Optional deliverable details..."
                  className="w-full p-2 border border-slate-200 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Order</label>
                  <input
                    type="number"
                    min={0}
                    value={milestoneForm.sortOrder}
                    onChange={(e) =>
                      setMilestoneForm({ ...milestoneForm, sortOrder: Number(e.target.value) })
                    }
                    className="w-full p-2 border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={milestoneForm.dueDate}
                    onChange={(e) => setMilestoneForm({ ...milestoneForm, dueDate: e.target.value })}
                    className="w-full p-2 border border-slate-200 text-xs"
                  />
                </div>
              </div>
              {editingMilestone && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={milestoneForm.status}
                    onChange={(e) => setMilestoneForm({ ...milestoneForm, status: e.target.value })}
                    className="w-full p-2 border border-slate-200 bg-white text-xs"
                  >
                    {MILESTONE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="pt-2 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMilestoneModalOpen(false);
                    setEditingMilestone(null);
                  }}
                  className="px-3 py-1.5 border border-slate-300 bg-white text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveMilestoneMutation.isPending}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold"
                >
                  {saveMilestoneMutation.isPending
                    ? 'Saving...'
                    : editingMilestone
                      ? 'Save Milestone'
                      : 'Add Milestone'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedProject && (
        <CreateEditTaskModal
          isOpen={taskModalOpen}
          onClose={() => {
            setTaskModalOpen(false);
            setDefaultMilestoneId('');
          }}
          assignableUsers={assigneesQuery.data || []}
          clients={clients}
          currentUserId={user?.id}
          clientProjects={[
            {
              id: selectedProject.id,
              code: selectedProject.code,
              name: selectedProject.name,
              clientId: selectedProject.clientId
            }
          ]}
          defaultProjectId={selectedProject.id}
          defaultClientId={selectedProject.clientId}
          defaultMilestoneId={defaultMilestoneId}
          onSuccess={() => {
            invalidateProjectQueries();
          }}
        />
      )}
    </div>
  );
};
