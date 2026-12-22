import React from 'react';
import {
  Radio,
  RefreshCw,
  LogOut,
  Clock,
  Mail,
  Loader2,
  AlertCircle,
  ShieldAlert
} from 'lucide-react';
import {
  SessionRecord,
  formatDateTimeFull,
  formatMinutesDuration,
  formatRoleLabel,
  getDisplayName,
  getInitials
} from './types';

interface LiveSessionsViewProps {
  sessions: SessionRecord[];
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage?: string;
  onRefresh: () => void;
  canForceLogout: boolean;
  currentSessionId?: string | null;
  onForceLogout: (session: SessionRecord, userLabel: string) => void;
}

export const LiveSessionsView: React.FC<LiveSessionsViewProps> = ({
  sessions,
  isLoading,
  isFetching,
  isError,
  errorMessage,
  onRefresh,
  canForceLogout,
  currentSessionId,
  onForceLogout
}) => {
  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
            <Radio className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Currently Logged-In Users ({sessions.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              Auto-refreshes every 30 seconds. Active sessions show elapsed time since login.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isFetching}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 bg-white hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          <span>Refresh Live Status</span>
        </button>
      </div>

      {isError && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage || 'Failed to load currently active sessions.'}</span>
        </div>
      )}

      {isLoading ? (
        <div className="bg-white border border-slate-200 py-14 text-center">
          <Loader2 className="w-6 h-6 animate-spin mx-auto text-emerald-600 mb-2" />
          <p className="text-xs text-slate-500">Fetching live active sessions...</p>
        </div>
      ) : sessions.length === 0 ? (
        <div className="bg-white border border-slate-200 py-14 text-center">
          <ShieldAlert className="w-8 h-8 mx-auto text-slate-300 mb-2" />
          <p className="text-xs font-semibold text-slate-600">No active sessions right now</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Users will appear here as soon as they sign in.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {sessions.map((s) => {
            const userLabel = getDisplayName(s.user, 'Unknown User');
            const isCurrentSession = Boolean(currentSessionId && s.id === currentSessionId);
            const roles = s.user?.roleDetails || s.user?.roles || [];
            const elapsedLabel = s.formattedElapsed || formatMinutesDuration(s.elapsedMinutes ?? s.durationMinutes, '0m');

            return (
              <div
                key={s.id}
                className={`bg-white border p-4 shadow-xs flex flex-col justify-between gap-3 ${
                  isCurrentSession ? 'border-blue-300 ring-1 ring-blue-100' : 'border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative shrink-0">
                        {s.user?.avatarUrl ? (
                          <img
                            src={s.user.avatarUrl}
                            alt={userLabel}
                            className="w-10 h-10 rounded-full object-cover border border-slate-200"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center border border-emerald-200">
                            {getInitials(s.user)}
                          </div>
                        )}
                        <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full animate-pulse" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate flex items-center gap-1.5">
                          <span className="truncate">{userLabel}</span>
                          {isCurrentSession && (
                            <span className="px-1.5 py-0.5 text-[9px] font-bold bg-blue-600 text-white rounded shrink-0">
                              YOU
                            </span>
                          )}
                        </p>
                        {s.user?.email && (
                          <p className="text-[11px] text-slate-500 flex items-center gap-1 truncate mt-0.5">
                            <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                            <span className="truncate">{s.user.email}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded shrink-0">
                      ONLINE
                    </span>
                  </div>

                  {roles.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2.5">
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

                  <div className="mt-3 p-2.5 bg-slate-50 border border-slate-100 rounded grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="block text-[9px] font-semibold uppercase text-slate-400">Logged In At</span>
                      <span className="font-semibold text-slate-800">{formatDateTimeFull(s.loginAt)}</span>
                    </div>
                    <div className="text-right">
                      <span className="block text-[9px] font-semibold uppercase text-slate-400">Elapsed Time</span>
                      <span className="inline-flex items-center justify-end gap-1 font-bold text-emerald-700">
                        <Clock className="w-3 h-3" />
                        {elapsedLabel}
                      </span>
                    </div>
                  </div>
                </div>

                {canForceLogout && !isCurrentSession && (
                  <button
                    type="button"
                    onClick={() => onForceLogout(s, userLabel)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Force Logout Session</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
