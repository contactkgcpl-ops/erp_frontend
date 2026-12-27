import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2, Plus, Search } from 'lucide-react';
import { api } from '../services/api';
import { ClientProjectCard } from '../components/client/ClientProjectCard';
import { CreateEditTaskModal } from '../modules/tasks/CreateEditTaskModal';
import { TaskUserRef } from '../modules/tasks/types';

export const ClientMyProjectsPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [taskModalOpen, setTaskModalOpen] = useState(false);

  const dashboardQuery = useQuery({
    queryKey: ['clientDashboard'],
    queryFn: async () => (await api.get('/client/dashboard')).data.data
  });

  const assigneesQuery = useQuery<TaskUserRef[]>({
    queryKey: ['taskAssignees'],
    queryFn: async () => (await api.get('/tasks/assignees')).data.data || []
  });

  const projects: any[] = dashboardQuery.data?.projects || [];

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p: any) => {
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(p.code || '').toLowerCase().includes(q) ||
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.description || '').toLowerCase().includes(q)
      );
    });
  }, [projects, search, statusFilter]);

  if (dashboardQuery.isLoading) {
    return (
      <div className="p-16 text-center bg-white border border-slate-200">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600 mx-auto mb-2" />
        <p className="text-xs text-slate-500">Loading your projects...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Search, Filter & Quick Actions Bar */}
      <div className="bg-white border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by project code or name..."
              className="w-full pl-8 pr-3 py-1.5 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap text-xs">
            {['ALL', 'PLANNING', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 border text-[11px] font-semibold transition-colors ${
                  statusFilter === st
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {st === 'ALL' ? 'All Projects' : st.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => navigate('/tasks')}
            className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-blue-700 flex items-center gap-1"
          >
            <span>Open Full Task Board</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setTaskModalOpen(true)}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Raise Task</span>
          </button>
        </div>
      </div>

      {/* Projects Grid */}
      {filteredProjects.length === 0 ? (
        <div className="bg-white border border-slate-200 p-10 text-center text-xs text-slate-500">
          {projects.length === 0
            ? 'No projects assigned to your portal yet. Your Administrator will add them soon.'
            : 'No projects match your current search or filter.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredProjects.map((p: any) => (
            <ClientProjectCard
              key={p.id}
              project={p}
              onSelect={(projectId) => navigate(`/client/projects/${projectId}`)}
            />
          ))}
        </div>
      )}

      <CreateEditTaskModal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        assignableUsers={assigneesQuery.data || []}
        clientProjects={projects.map((p: any) => ({ id: p.id, code: p.code, name: p.name }))}
        isClientPortal={true}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['clientDashboard'] });
          queryClient.invalidateQueries({ queryKey: ['tasks'] });
          queryClient.invalidateQueries({ queryKey: ['taskSummary'] });
        }}
      />
    </div>
  );
};
