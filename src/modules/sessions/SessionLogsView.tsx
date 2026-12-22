import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  LogOut,
  RotateCcw,
  RefreshCw,
  Clock
} from 'lucide-react';
import {
  SessionPagination,
  SessionRecord,
  SessionUserRef,
  formatDateTimeFull,
  formatMinutesDuration,
  getDisplayName,
  getInitials,
  getLogoutTypeBadgeClass
} from './types';

interface SessionLogsViewProps {
  title: string;
  subtitle?: string;
  sessions: SessionRecord[];
  pagination: SessionPagination;
  isLoading: boolean;
  isFetching?: boolean;
  isError: boolean;
  errorMessage?: string;
  // Filters
  showUserFilter?: boolean;
  availableUsers?: SessionUserRef[];
  userId?: string;
  setUserId?: (val: string) => void;
  dateFilterType: 'all' | 'date' | 'month' | 'range';
  setDateFilterType: (t: 'all' | 'date' | 'month' | 'range') => void;
  exactDate: string;
  setExactDate: (val: string) => void;
  month: string;
  setMonth: (val: string) => void;
  fromDate: string;
  setFromDate: (val: string) => void;
  toDate: string;
  setToDate: (val: string) => void;
  isActiveFilter: 'ALL' | 'true' | 'false';
  setIsActiveFilter: (val: 'ALL' | 'true' | 'false') => void;
  page: number;
  setPage: (p: number) => void;
  limit: number;
  setLimit: (l: number) => void;
  onReset: () => void;
  onRefresh: () => void;
  canForceLogout?: boolean;
  currentSessionId?: string | null;
  currentUserId?: string;
  onForceLogout?: (session: SessionRecord, userLabel: string) => void;
}

export const SessionLogsView: React.FC<SessionLogsViewProps> = ({
  title,
  subtitle,
  sessions,
  pagination,
  isLoading,
  isFetching,
  isError,
  errorMessage,
  showUserFilter = false,
  availableUsers = [],
  userId = '',
  setUserId,
  dateFilterType,
  setDateFilterType,
  exactDate,
  setExactDate,
  month,
  setMonth,
  fromDate,
  setFromDate,
  toDate,
  setToDate,
  isActiveFilter,
  setIsActiveFilter,
  page,
  setPage,
  limit,
  setLimit,
  onReset,
  onRefresh,
  canForceLogout = false,
  currentSessionId,
  currentUserId,
  onForceLogout
}) => {
  const hasInvalidRange = dateFilterType === 'range' && Boolean(fromDate) && Boolean(toDate) && fromDate > toDate;

  const showUserColumn = showUserFilter || sessions.some((s) => Boolean(s.user));

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 p-3.5 text-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isFetching}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-slate-200 hover:bg-slate-50 rounded-lg font-semibold text-slate-600 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-slate-200 hover:bg-slate-50 rounded-lg font-semibold text-slate-600"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3 pt-2 border-t border-slate-100">
          {showUserFilter && setUserId && (
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                User / Sub-User
              </label>
              <select
                value={userId}
                onChange={(e) => {
                  setUserId(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white min-w-[190px] focus:outline-none focus:border-blue-500"
              >
                <option value="">All Accessible Users</option>
                {availableUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {getDisplayName(u)} {u.id === currentUserId ? '(You)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Date Filter
            </label>
            <select
              value={dateFilterType}
              onChange={(e) => {
                setDateFilterType(e.target.value as 'all' | 'date' | 'month' | 'range');
                setPage(1);
              }}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-500"
            >
              <option value="all">All Dates</option>
              <option value="date">Specific Day</option>
              <option value="month">Specific Month</option>
              <option value="range">Date Range</option>
            </select>
          </div>

          {dateFilterType === 'date' && (
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Day
              </label>
              <input
                type="date"
                value={exactDate}
                onChange={(e) => {
                  setExactDate(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-500"
              />
            </div>
          )}

          {dateFilterType === 'month' && (
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Month
              </label>
              <input
                type="month"
                value={month}
                onChange={(e) => {
                  setMonth(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-500"
              />
            </div>
          )}

          {dateFilterType === 'range' && (
            <>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  From
                </label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  To
                </label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Session Status
            </label>
            <select
              value={isActiveFilter}
              onChange={(e) => {
                setIsActiveFilter(e.target.value as 'ALL' | 'true' | 'false');
                setPage(1);
              }}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-500"
            >
              <option value="ALL">All Sessions</option>
              <option value="true">Online (Active)</option>
              <option value="false">Logged Out</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Per Page
            </label>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-500"
            >
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>
      </div>

      {hasInvalidRange && (
        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Start date cannot be after end date.</span>
        </div>
      )}

      {isError && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage || 'Failed to load session logs.'}</span>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[11px] tracking-wider">
                {showUserColumn && <th className="py-2.5 px-3">User</th>}
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Login Time</th>
                <th className="py-2.5 px-3">Logout Time</th>
                <th className="py-2.5 px-3">Duration</th>
                <th className="py-2.5 px-3">Logout Type</th>
                {canForceLogout && onForceLogout && <th className="py-2.5 px-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600 mb-2" />
                    <span className="text-slate-500 text-xs">Loading session records...</span>
                  </td>
                </tr>
              ) : sessions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Clock className="w-7 h-7 mx-auto mb-2 text-slate-300" />
                    No session records found for the selected filters.
                  </td>
                </tr>
              ) : (
                sessions.map((s) => {
                  const userLabel = getDisplayName(s.user, 'Current User');
                  const isCurrentSession = Boolean(currentSessionId && s.id === currentSessionId);
                  const canForceThis = canForceLogout && onForceLogout && s.isActive && !isCurrentSession;

                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                      {showUserColumn && (
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 font-bold text-[11px] flex items-center justify-center shrink-0">
                              {getInitials(s.user)}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate flex items-center gap-1.5">
                                <span>{userLabel}</span>
                                {isCurrentSession && (
                                  <span className="px-1.5 py-0.5 text-[9px] font-bold bg-blue-600 text-white rounded">
                                    THIS SESSION
                                  </span>
                                )}
                              </p>
                              {s.user?.email && (
                                <p className="text-[11px] text-slate-500 truncate">{s.user.email}</p>
                              )}
                            </div>
                          </div>
                        </td>
                      )}

                      <td className="py-2.5 px-3">
                        {s.isActive ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            ONLINE
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 rounded">
                            LOGGED OUT
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-3 text-slate-800 whitespace-nowrap font-medium">
                        {formatDateTimeFull(s.loginAt)}
                      </td>

                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        {s.isActive ? (
                          <span className="text-emerald-600 font-medium">Still Active</span>
                        ) : (
                          formatDateTimeFull(s.logoutAt)
                        )}
                      </td>

                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="font-semibold text-slate-800">
                          {s.formattedDuration ||
                            s.formattedElapsed ||
                            formatMinutesDuration(s.durationMinutes ?? s.elapsedMinutes)}
                        </span>
                      </td>

                      <td className="py-2.5 px-3">
                        {s.isActive ? (
                          <span className="text-slate-400">—</span>
                        ) : (
                          <span
                            className={`inline-flex px-2 py-0.5 text-[10px] font-bold border rounded ${getLogoutTypeBadgeClass(
                              s.logoutType
                            )}`}
                          >
                            {s.logoutType || 'MANUAL'}
                          </span>
                        )}
                      </td>

                      {canForceLogout && onForceLogout && (
                        <td className="py-2.5 px-3 text-right">
                          {canForceThis ? (
                            <button
                              type="button"
                              onClick={() => onForceLogout(s, userLabel)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded transition-colors"
                              title="Force logout this session"
                            >
                              <LogOut className="w-3 h-3" />
                              <span>Force Logout</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-300">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-500">
            Showing <strong className="text-slate-800">{sessions.length}</strong> of{' '}
            <strong className="text-slate-800">{pagination.total}</strong> session(s)
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage(Math.max(1, page - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 rounded text-slate-700 font-semibold"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <span className="text-slate-600 font-medium px-1">
              Page {page} of {Math.max(1, pagination.totalPages)}
            </span>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage(Math.min(pagination.totalPages, page + 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 rounded text-slate-700 font-semibold"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
