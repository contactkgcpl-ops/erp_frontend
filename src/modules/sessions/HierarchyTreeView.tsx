import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Users,
  Mail,
  Search,
  Maximize2,
  Minimize2,
  Clock,
  CalendarDays,
  GitBranch,
  Loader2,
  AlertCircle
} from 'lucide-react';
import {
  HierarchyNode,
  formatDateTimeFull,
  formatRoleLabel,
  getDisplayName,
  getInitials,
  getNodeChildren
} from './types';

interface HierarchyTreeViewProps {
  nodes: HierarchyNode[];
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onlineUserIds?: Set<string>;
  currentUserId?: string;
  onViewSessions?: (userId: string) => void;
  onInspectSubUsers?: (node: HierarchyNode) => void;
  emptyMessage?: string;
}

function collectAllIds(nodes: HierarchyNode[], acc = new Set<string>()): Set<string> {
  nodes.forEach((n) => {
    if (n?.id) acc.add(n.id);
    const children = getNodeChildren(n);
    if (children.length > 0) collectAllIds(children, acc);
  });
  return acc;
}

function countSubtreeUsers(node: HierarchyNode): number {
  const children = getNodeChildren(node);
  return children.reduce((sum, c) => sum + 1 + countSubtreeUsers(c), 0);
}

function filterTree(nodes: HierarchyNode[], query: string): HierarchyNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;

  const result: HierarchyNode[] = [];
  for (const node of nodes) {
    const name = getDisplayName(node, '').toLowerCase();
    const email = (node.email || '').toLowerCase();
    const roleMatch = (node.roles || []).some((r) => formatRoleLabel(r).toLowerCase().includes(q));
    const filteredChildren = filterTree(getNodeChildren(node), q);
    if (name.includes(q) || email.includes(q) || roleMatch || filteredChildren.length > 0) {
      result.push({
        ...node,
        children: filteredChildren
      });
    }
  }
  return result;
}

export const HierarchyTreeView: React.FC<HierarchyTreeViewProps> = ({
  nodes,
  isLoading,
  isError,
  errorMessage,
  onlineUserIds,
  currentUserId,
  onViewSessions,
  onInspectSubUsers,
  emptyMessage = 'No reporting hierarchy records found.'
}) => {
  const [search, setSearch] = useState('');
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());

  const filteredNodes = useMemo(() => filterTree(nodes, search), [nodes, search]);
  const totalUsers = useMemo(() => collectAllIds(nodes).size, [nodes]);

  const toggleNode = (id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => setCollapsedIds(new Set());
  const collapseAll = () => setCollapsedIds(collectAllIds(nodes));

  const renderNode = (node: HierarchyNode, depth: number) => {
    const children = getNodeChildren(node);
    const hasChildren = children.length > 0;
    const isExpanded = search.trim().length > 0 || !collapsedIds.has(node.id);
    const isOnline = Boolean(onlineUserIds?.has(node.id));
    const isMe = currentUserId === node.id;
    const subtreeCount = countSubtreeUsers(node);
    const roles = node.roleDetails || node.roles || [];

    return (
      <div key={node.id} className={depth > 0 ? 'ml-6 pl-4 border-l-2 border-slate-200 mt-2' : 'mt-2.5 first:mt-0'}>
        <div
          className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 border transition-colors ${
            isMe
              ? 'bg-blue-50/50 border-blue-200'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggleNode(node.id)}
                className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors shrink-0"
                title={isExpanded ? 'Collapse sub-users' : 'Expand sub-users'}
              >
                {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            ) : (
              <span className="w-6 h-6 flex items-center justify-center shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
              </span>
            )}

            <div className="relative shrink-0">
              {node.avatarUrl ? (
                <img
                  src={node.avatarUrl}
                  alt={getDisplayName(node)}
                  className="w-9 h-9 rounded-full object-cover border border-slate-200"
                />
              ) : (
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold border ${
                    depth === 0
                      ? 'bg-indigo-100 text-indigo-700 border-indigo-200'
                      : 'bg-blue-50 text-blue-700 border-blue-200'
                  }`}
                >
                  {getInitials(node)}
                </div>
              )}
              {isOnline && (
                <span
                  title="Currently online"
                  className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full"
                />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-slate-900 truncate">
                  {getDisplayName(node)}
                </span>
                {isMe && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold bg-blue-600 text-white rounded">
                    YOU
                  </span>
                )}
                {isOnline && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    ONLINE
                  </span>
                )}
                {node.isActive === false && (
                  <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 rounded">
                    DISABLED
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1 truncate">
                  <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="truncate">{node.email}</span>
                </span>
                {node.lastLoginAt && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                    <span>Last login: {formatDateTimeFull(node.lastLoginAt)}</span>
                  </span>
                )}
              </div>

              {roles.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {roles.map((r, idx) => (
                    <span
                      key={typeof r === 'string' ? r + idx : r.id}
                      className="px-1.5 py-0.5 text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200 rounded"
                    >
                      {formatRoleLabel(r)}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0 pl-8 sm:pl-0">
            {hasChildren && (
              <span className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 rounded">
                <Users className="w-3 h-3" />
                {children.length} direct{subtreeCount > children.length ? ` · ${subtreeCount} total` : ''}
              </span>
            )}

            {onInspectSubUsers && (hasChildren || (node.subUsersCount ?? 0) > 0) && (
              <button
                type="button"
                onClick={() => onInspectSubUsers(node)}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded transition-colors"
                title="Inspect recursive sub-users"
              >
                <GitBranch className="w-3 h-3" />
                <span>Sub-users</span>
              </button>
            )}

            {onViewSessions && (
              <button
                type="button"
                onClick={() => onViewSessions(node.id)}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded transition-colors"
                title="View login/logout sessions for this user"
              >
                <CalendarDays className="w-3 h-3" />
                <span>Sessions</span>
              </button>
            )}
          </div>
        </div>

        {hasChildren && isExpanded && (
          <div className="pt-0.5">{children.map((child) => renderNode(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 p-12 text-center">
        <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600 mb-2" />
        <p className="text-xs text-slate-500">Loading organization hierarchy...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="bg-rose-50 border border-rose-200 p-4 text-xs text-rose-700 flex items-center gap-2">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{errorMessage || 'Failed to load hierarchy tree.'}</span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search hierarchy by name, email or role..."
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500 font-medium">
            {totalUsers} {totalUsers === 1 ? 'user' : 'users'}
          </span>
          <button
            type="button"
            onClick={expandAll}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[11px]"
          >
            <Maximize2 className="w-3 h-3" />
            <span>Expand All</span>
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[11px]"
          >
            <Minimize2 className="w-3 h-3" />
            <span>Collapse All</span>
          </button>
        </div>
      </div>

      {/* Tree Content */}
      <div className="bg-slate-50/70 border border-slate-200 p-4">
        {filteredNodes.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            {search.trim() ? 'No users match your search.' : emptyMessage}
          </div>
        ) : (
          filteredNodes.map((root) => renderNode(root, 0))
        )}
      </div>
    </div>
  );
};
