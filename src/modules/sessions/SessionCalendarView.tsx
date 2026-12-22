import React, { useMemo, useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Clock,
  Users,
  ChevronDown,
  ChevronUp,
  LogOut,
  Loader2,
  AlertCircle,
  Filter,
  RotateCcw
} from 'lucide-react';
import {
  CalendarDayEntry,
  CalendarResponseData,
  SessionRecord,
  SessionUserRef,
  formatDateHeading,
  formatMinutesDuration,
  formatMonthHeading,
  formatTimeOnly,
  getCurrentMonthValue,
  getDisplayName,
  getInitials,
  getLogoutTypeBadgeClass,
  getTodayIsoDate,
  shiftMonth
} from './types';

interface SessionCalendarViewProps {
  data?: CalendarResponseData;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  filterMode: 'month' | 'range';
  setFilterMode: (mode: 'month' | 'range') => void;
  month: string;
  setMonth: (month: string) => void;
  fromDate: string;
  setFromDate: (d: string) => void;
  toDate: string;
  setToDate: (d: string) => void;
  userId: string;
  setUserId: (id: string) => void;
  availableUsers: SessionUserRef[];
  showUserFilter: boolean;
  canForceLogout: boolean;
  currentSessionId?: string | null;
  currentUserId?: string;
  onForceLogout: (session: SessionRecord, userLabel: string) => void;
  onResetFilters: () => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const SessionCalendarView: React.FC<SessionCalendarViewProps> = ({
  data,
  isLoading,
  isError,
  errorMessage,
  filterMode,
  setFilterMode,
  month,
  setMonth,
  fromDate,
  setFromDate,
  toDate,
  setToDate,
  userId,
  setUserId,
  availableUsers,
  showUserFilter,
  canForceLogout,
  currentSessionId,
  currentUserId,
  onForceLogout,
  onResetFilters
}) => {
  const calendarDays = data?.calendar || [];
  const todayIso = getTodayIsoDate();

  const dayMap = useMemo(() => {
    const map = new Map<string, CalendarDayEntry>();
    calendarDays.forEach((d) => {
      if (d?.date) map.set(d.date.slice(0, 10), d);
    });
    return map;
  }, [calendarDays]);

  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [expandedUserKeys, setExpandedUserKeys] = useState<Set<string>>(new Set());

  // Automatically pick a sensible selected date when data loads for a month/range
  useEffect(() => {
    if (dayMap.has(selectedDate)) return;
    if (filterMode === 'month' && selectedDate.startsWith(month)) return;
    if (calendarDays.length > 0) {
      setSelectedDate(calendarDays[calendarDays.length - 1].date.slice(0, 10));
    } else if (filterMode === 'month') {
      const target = todayIso.startsWith(month) ? todayIso : `${month}-01`;
      setSelectedDate(target);
    } else if (fromDate) {
      setSelectedDate(fromDate);
    }
  }, [calendarDays, dayMap, filterMode, month, fromDate, selectedDate, todayIso]);

  const toggleExpandUser = (key: string) => {
    setExpandedUserKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Build calendar cells for month view
  const monthGridCells = useMemo(() => {
    if (filterMode !== 'month' || !/^\d{4}-\d{2}$/.test(month)) return [];
    const [year, m] = month.split('-').map(Number);
    const firstDayOfWeek = new Date(year, m - 1, 1).getDay();
    const totalDaysInMonth = new Date(year, m, 0).getDate();
    const pad = (n: number) => String(n).padStart(2, '0');

    const cells: Array<{ date: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) cells.push({ date: null, dayNum: null });
    for (let d = 1; d <= totalDaysInMonth; d++) {
      cells.push({ date: `${year}-${pad(m)}-${pad(d)}`, dayNum: d });
    }
    while (cells.length % 7 !== 0) cells.push({ date: null, dayNum: null });
    return cells;
  }, [filterMode, month]);

  const selectedDayEntry = dayMap.get(selectedDate) || null;
  const hasInvalidRange = filterMode === 'range' && Boolean(fromDate) && Boolean(toDate) && fromDate > toDate;

  const isForceLogoutAllowedForUser = (targetUserId: string, session: SessionRecord) => {
    if (!canForceLogout || !session.isActive) return false;
    if (currentSessionId && session.id === currentSessionId) return false;
    return targetUserId !== currentUserId || canForceLogout;
  };

  return (
    <div className="space-y-4">
      {/* Filters Bar */}
      <div className="bg-white border border-slate-200 p-3.5 flex flex-wrap items-end justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-end gap-3">
          {/* Mode Toggle */}
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Filter Mode
            </label>
            <div className="inline-flex border border-slate-200 bg-slate-50 p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => setFilterMode('month')}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                  filterMode === 'month'
                    ? 'bg-white text-blue-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Month
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('range')}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                  filterMode === 'range'
                    ? 'bg-white text-blue-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Custom Range
              </button>
            </div>
          </div>

          {filterMode === 'month' ? (
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Month
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setMonth(shiftMonth(month, -1))}
                  className="p-1.5 border border-slate-200 hover:bg-slate-50 rounded-lg text-slate-600"
                  title="Previous Month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <input
                  type="month"
                  value={month}
                  onChange={(e) => {
                    if (e.target.value) setMonth(e.target.value);
                  }}
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-medium bg-white focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setMonth(shiftMonth(month, 1))}
                  className="p-1.5 border border-slate-200 hover:bg-slate-50 rounded-lg text-slate-600"
                  title="Next Month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMonth(getCurrentMonthValue());
                    setSelectedDate(todayIso);
                  }}
                  className="px-2.5 py-1.5 border border-slate-200 hover:bg-slate-50 rounded-lg text-[11px] font-semibold text-slate-700"
                >
                  Today
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  From Date
                </label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  To Date
                </label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          )}

          {showUserFilter && (
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                User / Sub-User
              </label>
              <div className="relative">
                <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <select
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  className="pl-8 pr-6 py-1.5 border border-slate-200 rounded-lg text-xs bg-white min-w-[200px] focus:outline-none focus:border-blue-500"
                >
                  <option value="">All Accessible Users</option>
                  {availableUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {getDisplayName(u)} {u.id === currentUserId ? '(You)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onResetFilters}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-600"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      </div>

      {hasInvalidRange && (
        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Start date cannot be after end date. Please adjust the date range.</span>
        </div>
      )}

      {isError && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage || 'Failed to load calendar activity.'}</span>
        </div>
      )}

      {/* Main Split View: Calendar Grid / Range List + Day Detail Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 bg-white border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900">
                {filterMode === 'month'
                  ? formatMonthHeading(month)
                  : `Activity: ${fromDate || 'Start'} to ${toDate || 'End'}`}
              </h3>
            </div>
            <span className="text-[11px] font-medium text-slate-500">
              {data?.totalDaysWithActivity ?? calendarDays.length} active{' '}
              {(data?.totalDaysWithActivity ?? calendarDays.length) === 1 ? 'day' : 'days'}
            </span>
          </div>

          {isLoading ? (
            <div className="py-16 text-center">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600 mb-2" />
              <p className="text-xs text-slate-500">Loading login/logout calendar...</p>
            </div>
          ) : filterMode === 'month' ? (
            <div>
              {/* Weekday Header */}
              <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70">
                {WEEKDAYS.map((wd) => (
                  <div
                    key={wd}
                    className="py-2 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500"
                  >
                    {wd}
                  </div>
                ))}
              </div>

              {/* Days Grid */}
              <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
                {monthGridCells.map((cell, idx) => {
                  if (!cell.date) {
                    return <div key={`empty-${idx}`} className="min-h-[88px] sm:min-h-[100px] bg-slate-50/40" />;
                  }
                  const entry = dayMap.get(cell.date);
                  const isToday = cell.date === todayIso;
                  const isSelected = cell.date === selectedDate;
                  const hasActive = entry?.users?.some((u) => u.hasActiveSession);
                  const totalMins = entry?.users?.reduce((acc, u) => acc + (u.totalMinutes || 0), 0) || 0;

                  return (
                    <button
                      type="button"
                      key={cell.date}
                      onClick={() => setSelectedDate(cell.date!)}
                      className={`min-h-[88px] sm:min-h-[100px] p-1.5 sm:p-2 text-left flex flex-col justify-between transition-all relative focus:outline-none ${
                        isSelected
                          ? 'bg-blue-50/70 ring-2 ring-inset ring-blue-500 z-10'
                          : entry
                            ? 'bg-white hover:bg-slate-50'
                            : 'bg-white hover:bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 text-[11px] font-bold rounded-full ${
                            isToday
                              ? 'bg-blue-600 text-white'
                              : isSelected
                                ? 'text-blue-700'
                                : entry
                                  ? 'text-slate-900'
                                  : 'text-slate-400'
                          }`}
                        >
                          {cell.dayNum}
                        </span>
                        {hasActive && (
                          <span
                            title="Has active online session"
                            className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"
                          />
                        )}
                      </div>

                      {entry ? (
                        <div className="space-y-1 mt-1 w-full">
                          <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-700 text-[10px] font-bold max-w-full">
                            <Users className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">
                              {entry.totalUsersLoggedIn} {entry.totalUsersLoggedIn === 1 ? 'user' : 'users'}
                            </span>
                          </div>
                          <div className="text-[10px] font-medium text-slate-600 truncate hidden sm:block">
                            <Clock className="w-2.5 h-2.5 inline mr-0.5 text-slate-400" />
                            {formatMinutesDuration(totalMins, '0m')}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-300 hidden sm:block">—</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Custom Date Range List */
            <div className="divide-y divide-slate-100">
              {calendarDays.length === 0 ? (
                <div className="py-14 text-center text-xs text-slate-400">
                  No login/logout activity recorded in the selected date range.
                </div>
              ) : (
                calendarDays.map((day) => {
                  const dateKey = day.date.slice(0, 10);
                  const isSelected = dateKey === selectedDate;
                  const hasActive = day.users?.some((u) => u.hasActiveSession);
                  const totalMins = day.users?.reduce((acc, u) => acc + (u.totalMinutes || 0), 0) || 0;

                  return (
                    <button
                      type="button"
                      key={dateKey}
                      onClick={() => setSelectedDate(dateKey)}
                      className={`w-full px-4 py-3 text-left flex items-center justify-between gap-3 transition-colors ${
                        isSelected ? 'bg-blue-50/70 border-l-4 border-l-blue-600' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">
                            {formatDateHeading(dateKey)}
                          </span>
                          {hasActive && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              LIVE
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {day.users?.map((u) => u.fullName).slice(0, 4).join(', ')}
                          {(day.users?.length || 0) > 4 ? ` +${day.users.length - 4} more` : ''}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-xs font-bold text-blue-700">
                          {day.totalUsersLoggedIn} {day.totalUsersLoggedIn === 1 ? 'user' : 'users'}
                        </p>
                        <p className="text-[11px] text-slate-500">{formatMinutesDuration(totalMins, '0m')}</p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Selected Day Detail Panel */}
        <div className="xl:col-span-4 bg-white border border-slate-200 shadow-xs overflow-hidden xl:sticky xl:top-20">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Selected Day Details
            </p>
            <h4 className="text-sm font-bold text-slate-900 mt-0.5">
              {selectedDate ? formatDateHeading(selectedDate) : 'Select a date'}
            </h4>
            {selectedDayEntry && (
              <p className="text-[11px] text-slate-500 mt-0.5">
                {selectedDayEntry.totalUsersLoggedIn}{' '}
                {selectedDayEntry.totalUsersLoggedIn === 1 ? 'user' : 'users'} logged in
              </p>
            )}
          </div>

          <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
            {!selectedDayEntry || selectedDayEntry.users.length === 0 ? (
              <div className="py-12 px-4 text-center">
                <CalendarDays className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-medium text-slate-500">No session activity on this date</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Click any highlighted day on the calendar to inspect login & logout times.
                </p>
              </div>
            ) : (
              selectedDayEntry.users.map((u) => {
                const key = `${selectedDate}_${u.userId}`;
                const expanded = expandedUserKeys.has(key);
                return (
                  <div key={key} className="p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center">
                            {getInitials(u)}
                          </div>
                          {u.hasActiveSession && (
                            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">{u.fullName}</p>
                          <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200 rounded">
                          {u.formattedDuration || formatMinutesDuration(u.totalMinutes)}
                        </span>
                        {u.hasActiveSession && (
                          <div className="text-[10px] font-semibold text-emerald-600 mt-0.5">Active Now</div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mt-3 p-2 bg-slate-50 border border-slate-100 rounded text-[11px]">
                      <div>
                        <span className="block text-[9px] uppercase font-semibold text-slate-400">First Login</span>
                        <span className="font-semibold text-slate-800">{formatTimeOnly(u.firstLoginAt)}</span>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase font-semibold text-slate-400">Last Logout</span>
                        <span className="font-semibold text-slate-800">
                          {u.hasActiveSession ? (
                            <span className="text-emerald-600">Online</span>
                          ) : (
                            formatTimeOnly(u.lastLogoutAt)
                          )}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="block text-[9px] uppercase font-semibold text-slate-400">Sessions</span>
                        <span className="font-semibold text-slate-800">{u.sessionsCount}</span>
                      </div>
                    </div>

                    {/* Toggle Individual Sessions */}
                    {u.sessions && u.sessions.length > 0 && (
                      <div className="mt-2">
                        <button
                          type="button"
                          onClick={() => toggleExpandUser(key)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700"
                        >
                          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          <span>{expanded ? 'Hide sessions' : `View ${u.sessions.length} session(s)`}</span>
                        </button>

                        {expanded && (
                          <div className="mt-2 space-y-1.5">
                            {u.sessions.map((s) => (
                              <div
                                key={s.id}
                                className={`p-2 border rounded text-[11px] flex items-center justify-between gap-2 ${
                                  s.isActive
                                    ? 'bg-emerald-50/50 border-emerald-200'
                                    : 'bg-white border-slate-200'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-800">
                                    {formatTimeOnly(s.loginAt)} →{' '}
                                    {s.isActive ? (
                                      <span className="text-emerald-700">Active</span>
                                    ) : (
                                      formatTimeOnly(s.logoutAt)
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                    <span className="text-[10px] text-slate-500">
                                      {s.formattedDuration ||
                                        s.formattedElapsed ||
                                        formatMinutesDuration(s.durationMinutes ?? s.elapsedMinutes)}
                                    </span>
                                    {s.logoutType && !s.isActive && (
                                      <span
                                        className={`px-1.5 py-0 text-[9px] font-bold border rounded ${getLogoutTypeBadgeClass(
                                          s.logoutType
                                        )}`}
                                      >
                                        {s.logoutType}
                                      </span>
                                    )}
                                    {currentSessionId && s.id === currentSessionId && (
                                      <span className="px-1.5 py-0 text-[9px] font-bold bg-blue-600 text-white rounded">
                                        THIS SESSION
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {isForceLogoutAllowedForUser(u.userId, s) && (
                                  <button
                                    type="button"
                                    onClick={() => onForceLogout(s, u.fullName)}
                                    className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded shrink-0"
                                    title="Force logout this session"
                                  >
                                    <LogOut className="w-3 h-3" />
                                    <span>Force</span>
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
