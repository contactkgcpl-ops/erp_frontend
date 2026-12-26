import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckSquare, Search, Square } from 'lucide-react';

export interface PermissionItem {
  id: string;
  module: string;
  action: string;
  description?: string | null;
}

const MODULE_LABELS: Record<string, string> = {
  CRM: 'Leads',
  DASHBOARD: 'Dashboard',
  ORDERS: 'Order',
  PURCHASE: 'Purchase / Procurement',
  INVENTORY: 'Inventory',
  FINANCE: 'Other Expenses',
  SETTINGS: 'Users, Roles & Settings',
  PROJECTS: 'Client Projects',
  CLIENT_PORTAL: 'Client Portal',
  TASKS: 'Tasks',
  SALES: 'Sales',
  PRODUCTION: 'Production',
  DISPATCH: 'Dispatch',
  HR: 'HR',
  REPORTS: 'Reports'
};

export function formatPermissionModuleLabel(moduleKey: string): string {
  return MODULE_LABELS[moduleKey.toUpperCase()] || moduleKey;
}

function formatPermissionDescription(perm: PermissionItem): string {
  if (!perm.description) return '';
  if (perm.module.toUpperCase() === 'CRM') {
    return perm.description.replace(/\bcrm\b/gi, 'leads');
  }
  return perm.description;
}

interface PermissionMatrixSelectorProps {
  groupedPermissions?: Record<string, PermissionItem[]>;
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  maxHeightClass?: string;
}

/**
 * Reusable module-by-action RBAC permission selector used in both Role Creation and Role Editing.
 */
export const PermissionMatrixSelector: React.FC<PermissionMatrixSelectorProps> = ({
  groupedPermissions = {},
  selectedIds,
  onChange,
  maxHeightClass = 'max-h-[420px]'
}) => {
  const [filterText, setFilterText] = useState('');

  const allEntries = useMemo(
    () => Object.entries(groupedPermissions),
    [groupedPermissions]
  );

  const allPermissionIds = useMemo(
    () => allEntries.flatMap(([, perms]) => perms.map((p) => p.id)),
    [allEntries]
  );

  const filteredEntries = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return allEntries;
    return allEntries
      .map(([mod, perms]): [string, PermissionItem[]] => {
        const displayLabel = formatPermissionModuleLabel(mod).toLowerCase();
        if (mod.toLowerCase().includes(q) || displayLabel.includes(q)) return [mod, perms];
        return [mod, perms.filter((p) => p.action.toLowerCase().includes(q))];
      })
      .filter(([, perms]) => perms.length > 0);
  }, [allEntries, filterText]);

  const toggleSingle = (permId: string) => {
    onChange(
      selectedIds.includes(permId)
        ? selectedIds.filter((id) => id !== permId)
        : [...selectedIds, permId]
    );
  };

  const toggleModule = (modulePerms: PermissionItem[], allSelected: boolean) => {
    const moduleIds = modulePerms.map((p) => p.id);
    if (allSelected) {
      onChange(selectedIds.filter((id) => !moduleIds.includes(id)));
    } else {
      onChange(Array.from(new Set([...selectedIds, ...moduleIds])));
    }
  };

  const allGlobalSelected =
    allPermissionIds.length > 0 && allPermissionIds.every((id) => selectedIds.includes(id));

  if (allEntries.length === 0) {
    return (
      <div className="p-5 bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">No permissions configured in database</p>
          <p className="text-[11px] text-amber-800 mt-0.5">
            Refresh or check <code>GET /api/v1/auth/permissions</code> to auto-seed module permissions.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter module or action (e.g. Leads, Order, VIEW)..."
            className="w-full pl-8 pr-3 py-1.5 border border-slate-200 text-xs focus:outline-none focus:border-blue-500 bg-white"
          />
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-1">
            {selectedIds.length} / {allPermissionIds.length} selected
          </span>
          <button
            type="button"
            onClick={() => onChange(allGlobalSelected ? [] : allPermissionIds)}
            className="px-2.5 py-1 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[11px]"
          >
            {allGlobalSelected ? 'Clear All' : 'Select All Modules'}
          </button>
        </div>
      </div>

      <div className={`border border-slate-200 bg-white overflow-y-auto divide-y divide-slate-200 ${maxHeightClass}`}>
        {filteredEntries.map(([moduleName, modulePerms]) => {
          const modulePermIds = modulePerms.map((p) => p.id);
          const allSelected = modulePermIds.every((id) => selectedIds.includes(id));
          const someSelected = modulePermIds.some((id) => selectedIds.includes(id)) && !allSelected;
          const selectedCount = modulePerms.filter((p) => selectedIds.includes(p.id)).length;

          return (
            <div key={moduleName}>
              <div className="bg-slate-50 px-3 py-2 flex items-center justify-between border-b border-slate-100">
                <button
                  type="button"
                  onClick={() => toggleModule(modulePerms, allSelected)}
                  className="flex items-center gap-2 text-xs font-bold text-slate-800 hover:text-blue-600"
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
                  <span className="uppercase tracking-wider text-[11px]">
                    {formatPermissionModuleLabel(moduleName)}
                  </span>
                  <span className="text-[10px] text-slate-400 font-normal">
                    ({selectedCount} / {modulePerms.length})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleModule(modulePerms, allSelected)}
                  className="text-[10px] text-blue-600 hover:underline font-semibold"
                >
                  {allSelected ? 'Deselect Module' : 'Select All'}
                </button>
              </div>

              <div className="p-2.5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
                {modulePerms.map((perm) => {
                  const checked = selectedIds.includes(perm.id);
                  return (
                    <label
                      key={perm.id}
                      className={`flex items-start gap-2 p-1.5 border text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                          : 'bg-white border-slate-100 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSingle(perm.id)}
                        className="mt-0.5 rounded-none border-slate-300 text-blue-600 focus:ring-0"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-[11px] leading-tight">{perm.action}</p>
                        {perm.description && (
                          <p className="text-[10px] text-slate-400 mt-0.5 leading-tight truncate">
                            {formatPermissionDescription(perm)}
                          </p>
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
    </div>
  );
};
