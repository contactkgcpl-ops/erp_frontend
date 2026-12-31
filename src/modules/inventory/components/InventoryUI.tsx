import React from 'react';
import { CheckCircle2, AlertTriangle, Info, X, Layers, CalendarClock, Hash, ShieldCheck, BellRing, Ban } from 'lucide-react';
import { BatchStatus, ProductTrackingConfig, SerialStatus, StockStatus } from '../types';

export const KpiCard: React.FC<{
  label: string;
  value: string | number;
  sub?: string;
  accent?: 'blue' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'slate' | 'teal';
  icon?: React.ComponentType<{ className?: string }>;
  onClick?: () => void;
}> = ({ label, value, sub, accent = 'blue', icon: Icon, onClick }) => {
  const accentMap = {
    blue: { bar: 'bg-blue-600', iconBg: 'bg-blue-50 text-blue-600', val: 'text-slate-900' },
    emerald: { bar: 'bg-emerald-600', iconBg: 'bg-emerald-50 text-emerald-600', val: 'text-emerald-700' },
    amber: { bar: 'bg-amber-500', iconBg: 'bg-amber-50 text-amber-600', val: 'text-amber-700' },
    rose: { bar: 'bg-rose-600', iconBg: 'bg-rose-50 text-rose-600', val: 'text-rose-700' },
    indigo: { bar: 'bg-indigo-600', iconBg: 'bg-indigo-50 text-indigo-600', val: 'text-indigo-700' },
    teal: { bar: 'bg-teal-600', iconBg: 'bg-teal-50 text-teal-600', val: 'text-teal-700' },
    slate: { bar: 'bg-slate-600', iconBg: 'bg-slate-100 text-slate-600', val: 'text-slate-900' }
  }[accent];

  return (
    <div
      onClick={onClick}
      className={`relative bg-white border border-slate-200 p-4 overflow-hidden transition-all ${
        onClick ? 'cursor-pointer hover:border-blue-400 hover:shadow-sm' : ''
      }`}
    >
      <div className={`absolute top-0 left-0 right-0 h-[2.5px] ${accentMap.bar}`} />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 truncate">{label}</p>
          <p className={`text-xl font-black tracking-tight tabular-nums mt-1.5 ${accentMap.val}`}>{value}</p>
          {sub && <p className="text-[11px] text-slate-400 mt-1 truncate">{sub}</p>}
        </div>
        {Icon && (
          <div className={`w-8 h-8 flex items-center justify-center shrink-0 ${accentMap.iconBg}`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>
    </div>
  );
};

export const StockStatusPill: React.FC<{ status: StockStatus }> = ({ status }) => {
  const styles: Record<StockStatus, string> = {
    IN_STOCK: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    LOW_STOCK: 'bg-amber-50 text-amber-700 border-amber-200',
    OUT_OF_STOCK: 'bg-rose-50 text-rose-700 border-rose-200',
    NON_STOCK: 'bg-slate-100 text-slate-600 border-slate-200'
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${styles[status]}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
};

export const BatchStatusPill: React.FC<{ status: BatchStatus }> = ({ status }) => {
  const styles: Record<BatchStatus, string> = {
    ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    NEAR_EXPIRY: 'bg-amber-50 text-amber-700 border-amber-200',
    EXPIRED: 'bg-rose-50 text-rose-700 border-rose-200',
    QUARANTINED: 'bg-purple-50 text-purple-700 border-purple-200',
    DEPLETED: 'bg-slate-100 text-slate-500 border-slate-200'
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${styles[status]}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
};

export const SerialStatusPill: React.FC<{ status: SerialStatus }> = ({ status }) => {
  const styles: Record<SerialStatus, string> = {
    IN_STOCK: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    RESERVED: 'bg-blue-50 text-blue-700 border-blue-200',
    ISSUED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    SOLD: 'bg-slate-100 text-slate-700 border-slate-300',
    RETURNED: 'bg-amber-50 text-amber-700 border-amber-200',
    DAMAGED: 'bg-rose-50 text-rose-700 border-rose-200',
    SCRAPPED: 'bg-zinc-200 text-zinc-700 border-zinc-300'
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${styles[status]}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
};

export const TrackingBadges: React.FC<{ config: ProductTrackingConfig; compact?: boolean }> = ({ config, compact }) => {
  if (!config.trackInventory) {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-bold uppercase bg-slate-100 text-slate-500 border border-slate-200">
        <Ban className="w-2.5 h-2.5" /> Non-Stock
      </span>
    );
  }
  const badges: Array<{ show: boolean; label: string; cls: string; icon: React.ComponentType<{ className?: string }> }> = [
    { show: config.batchTracking, label: 'Batch', cls: 'bg-blue-50 text-blue-700 border-blue-200', icon: Layers },
    { show: config.expiryTracking, label: 'Expiry', cls: 'bg-amber-50 text-amber-700 border-amber-200', icon: CalendarClock },
    { show: config.serialTracking, label: 'Serial', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200', icon: Hash },
    { show: config.lowStockAlert, label: 'Alert', cls: 'bg-rose-50 text-rose-600 border-rose-200', icon: BellRing },
    { show: config.warrantyTracking, label: 'Warranty', cls: 'bg-teal-50 text-teal-700 border-teal-200', icon: ShieldCheck }
  ];
  const visible = badges.filter((b) => b.show);
  if (!visible.length) {
    return <span className="text-[10px] text-slate-400">Qty only</span>;
  }
  return (
    <div className="flex flex-wrap gap-1">
      {visible.map((b) => {
        const Icon = b.icon;
        return (
          <span
            key={b.label}
            title={b.label}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-bold uppercase border ${b.cls}`}
          >
            <Icon className="w-2.5 h-2.5" />
            {!compact && b.label}
          </span>
        );
      })}
    </div>
  );
};

export const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  size?: 'sm' | 'md';
}> = ({ checked, onChange, disabled, size = 'md' }) => {
  const w = size === 'sm' ? 'w-8 h-4' : 'w-10 h-5';
  const knob = size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5';
  const shift = size === 'sm' ? (checked ? 'translate-x-4' : 'translate-x-0.5') : checked ? 'translate-x-5' : 'translate-x-0.5';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`relative inline-flex items-center transition-colors border ${w} ${
        checked ? 'bg-blue-600 border-blue-600' : 'bg-slate-200 border-slate-300'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span className={`inline-block bg-white transition-transform transform shadow-sm ${knob} ${shift}`} />
    </button>
  );
};

export const SectionCard: React.FC<{
  title: string;
  subtitle?: string;
  step?: string;
  icon?: React.ComponentType<{ className?: string }>;
  right?: React.ReactNode;
  children: React.ReactNode;
  id?: string;
}> = ({ title, subtitle, step, icon: Icon, right, children, id }) => (
  <section id={id} className="bg-white border border-slate-200 scroll-mt-24">
    <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        {step && (
          <span className="w-6 h-6 bg-slate-900 text-white text-[10px] font-black flex items-center justify-center shrink-0">
            {step}
          </span>
        )}
        {Icon && !step && <Icon className="w-4 h-4 text-blue-600 shrink-0" />}
        <div className="min-w-0">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">{title}</h3>
          {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {right}
    </div>
    <div className="p-5">{children}</div>
  </section>
);

export const ToastBar: React.FC<{
  toast: { type: 'success' | 'error' | 'info'; message: string } | null;
  onClose: () => void;
}> = ({ toast, onClose }) => {
  if (!toast) return null;
  const cfg = {
    success: { cls: 'bg-emerald-900 border-emerald-700 text-white', Icon: CheckCircle2 },
    error: { cls: 'bg-rose-900 border-rose-700 text-white', Icon: AlertTriangle },
    info: { cls: 'bg-slate-900 border-slate-700 text-white', Icon: Info }
  }[toast.type];
  return (
    <div className={`fixed bottom-5 right-5 z-[100] flex items-center gap-3 px-4 py-3 border shadow-xl max-w-md ${cfg.cls}`}>
      <cfg.Icon className="w-4 h-4 shrink-0" />
      <p className="text-xs font-medium leading-snug">{toast.message}</p>
      <button onClick={onClose} className="opacity-70 hover:opacity-100 ml-1">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

export const ModalShell: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  widthClass?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, widthClass = 'max-w-2xl', children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[1px] p-4 overflow-y-auto">
      <div className={`bg-white border border-slate-300 shadow-2xl w-full ${widthClass} max-h-[90vh] flex flex-col`}>
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-4 shrink-0">
          <div>
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-900 hover:bg-slate-200/70">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
};

export const ProductThumb: React.FC<{ name: string; imageUrl?: string | null; size?: 'sm' | 'md' | 'lg' }> = ({
  name,
  imageUrl,
  size = 'sm'
}) => {
  const dim = size === 'lg' ? 'w-16 h-16 text-lg' : size === 'md' ? 'w-11 h-11 text-sm' : 'w-9 h-9 text-xs';
  const palette = [
    'bg-blue-600 text-white',
    'bg-teal-600 text-white',
    'bg-indigo-600 text-white',
    'bg-slate-800 text-white',
    'bg-emerald-600 text-white',
    'bg-amber-600 text-white'
  ];
  const color = palette[name.charCodeAt(0) % palette.length];
  if (imageUrl) {
    return <img src={imageUrl} alt={name} className={`${dim} object-cover border border-slate-200 shrink-0 bg-white`} />;
  }
  const initials = name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');
  return <div className={`${dim} ${color} font-black flex items-center justify-center shrink-0 tracking-tight`}>{initials || 'PR'}</div>;
};
