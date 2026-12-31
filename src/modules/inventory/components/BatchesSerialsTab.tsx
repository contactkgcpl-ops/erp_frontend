import React, { useMemo, useState } from 'react';
import { Search, ShieldAlert, CalendarClock, Hash, CheckCircle2 } from 'lucide-react';
import { BatchStatus, InventoryDatabase, SerialStatus } from '../types';
import { daysUntil, fmtMoney, fmtQty, updateBatchStatus, updateSerialDisposition } from '../inventoryService';
import { BatchStatusPill, ModalShell, SerialStatusPill } from './InventoryUI';

export const BatchesTab: React.FC<{
  db: InventoryDatabase;
  onOpenProduct: (id: string) => void;
  onChanged: (msg: string) => void;
}> = ({ db, onOpenProduct, onChanged }) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | BatchStatus>('ALL');
  const [actionTarget, setActionTarget] = useState<{ id: string; next: BatchStatus; batchNo: string } | null>(null);
  const [reason, setReason] = useState('');

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.batches.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (!q) return true;
      const p = db.products.find((x) => x.id === b.productId);
      const v = db.variants.find((x) => x.id === b.variantId);
      return (
        b.batchNumber.toLowerCase().includes(q) ||
        b.supplierBatchRef.toLowerCase().includes(q) ||
        p?.name.toLowerCase().includes(q) ||
        v?.sku.toLowerCase().includes(q)
      );
    });
  }, [db, search, statusFilter]);

  const counts = {
    active: db.batches.filter((b) => b.status === 'ACTIVE').length,
    near: db.batches.filter((b) => b.status === 'NEAR_EXPIRY').length,
    expired: db.batches.filter((b) => b.status === 'EXPIRED').length,
    quarantined: db.batches.filter((b) => b.status === 'QUARANTINED').length
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Active Lots', val: counts.active, filter: 'ACTIVE' as const, cls: 'border-t-2 border-t-emerald-600' },
          { label: 'Near Expiry', val: counts.near, filter: 'NEAR_EXPIRY' as const, cls: 'border-t-2 border-t-amber-500' },
          { label: 'Expired', val: counts.expired, filter: 'EXPIRED' as const, cls: 'border-t-2 border-t-rose-600' },
          { label: 'Quarantined', val: counts.quarantined, filter: 'QUARANTINED' as const, cls: 'border-t-2 border-t-purple-600' }
        ].map((c) => (
          <button
            key={c.label}
            onClick={() => setStatusFilter(statusFilter === c.filter ? 'ALL' : c.filter)}
            className={`bg-white border border-slate-200 ${c.cls} p-3.5 text-left hover:border-blue-400 transition-colors ${statusFilter === c.filter ? 'ring-1 ring-blue-600' : ''}`}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{c.label}</p>
            <p className="text-xl font-black font-mono text-slate-900 mt-1">{c.val}</p>
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 p-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search batch #, supplier ref, product, SKU..." className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className="text-xs border border-slate-300 px-3 py-1.5 bg-white">
          <option value="ALL">All Batch Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="NEAR_EXPIRY">Near Expiry</option>
          <option value="EXPIRED">Expired</option>
          <option value="QUARANTINED">Quarantined</option>
          <option value="DEPLETED">Depleted</option>
        </select>
        <div className="ml-auto flex items-center gap-1.5 text-[11px] text-slate-500">
          <CalendarClock className="w-3.5 h-3.5 text-amber-600" /> Expiry policy enforced per batch receipt
        </div>
      </div>

      <div className="bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-600">
            <tr>
              <th className="p-3">Batch # / Supplier Ref</th>
              <th className="p-3">Product & SKU</th>
              <th className="p-3">Warehouse</th>
              <th className="p-3">Mfg Date</th>
              <th className="p-3">Expiry Date</th>
              <th className="p-3 text-right">Accepted / Issued</th>
              <th className="p-3 text-right">Available</th>
              <th className="p-3 text-right">Batch Cost</th>
              <th className="p-3 text-center">Status</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((b) => {
              const p = db.products.find((x) => x.id === b.productId);
              const v = db.variants.find((x) => x.id === b.variantId);
              const wh = db.warehouses.find((w) => w.id === b.warehouseId);
              const d = daysUntil(b.expiryDate);
              return (
                <tr key={b.id} className="hover:bg-slate-50">
                  <td className="p-3">
                    <p className="font-mono font-bold text-slate-900">{b.batchNumber}</p>
                    <p className="text-[10px] text-slate-400">{b.supplierBatchRef || b.grnReference}</p>
                  </td>
                  <td className="p-3">
                    <button onClick={() => onOpenProduct(b.productId)} className="font-bold text-blue-700 hover:underline text-left">
                      {p?.name || 'Product'}
                    </button>
                    <p className="text-[10px] font-mono text-slate-500">{v?.sku}</p>
                  </td>
                  <td className="p-3 text-slate-600">{wh?.name}</td>
                  <td className="p-3 font-mono text-[11px]">{b.manufacturingDate || '—'}</td>
                  <td className="p-3 font-mono text-[11px]">
                    <span className={d !== null && d < 0 ? 'text-rose-600 font-bold' : d !== null && d <= 30 ? 'text-amber-600 font-bold' : 'text-slate-700'}>
                      {b.expiryDate || 'No expiry'}
                    </span>
                    {d !== null && <p className={`text-[10px] ${d < 0 ? 'text-rose-500' : 'text-slate-400'}`}>{d < 0 ? `${Math.abs(d)}d expired` : `${d}d remaining`}</p>}
                  </td>
                  <td className="p-3 text-right font-mono text-[11px]">{fmtQty(b.acceptedQty)} / {fmtQty(b.issuedQty)}</td>
                  <td className="p-3 text-right font-mono font-black text-slate-900">{fmtQty(b.availableQty)}</td>
                  <td className="p-3 text-right font-mono">{fmtMoney(b.batchCost)}</td>
                  <td className="p-3 text-center"><BatchStatusPill status={b.status} /></td>
                  <td className="p-3 text-right">
                    {b.status === 'QUARANTINED' ? (
                      <button onClick={() => setActionTarget({ id: b.id, next: 'ACTIVE', batchNo: b.batchNumber })} className="px-2 py-1 border border-emerald-300 text-emerald-700 text-[10px] font-bold hover:bg-emerald-50">
                        Release
                      </button>
                    ) : b.status !== 'DEPLETED' ? (
                      <button onClick={() => setActionTarget({ id: b.id, next: 'QUARANTINED', batchNo: b.batchNumber })} className="px-2 py-1 border border-purple-300 text-purple-700 text-[10px] font-bold hover:bg-purple-50">
                        Quarantine
                      </button>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ModalShell open={Boolean(actionTarget)} onClose={() => setActionTarget(null)} title={`${actionTarget?.next === 'QUARANTINED' ? 'Quarantine' : 'Release'} Batch ${actionTarget?.batchNo}`} widthClass="max-w-md">
        <div className="space-y-3 text-xs">
          <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 flex gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600" />
            <span>Action is logged in the product audit trail and immediately updates usable stock availability.</span>
          </div>
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Enter inspection / exception reason..." className="w-full px-3 py-2 border border-slate-300" />
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setActionTarget(null)} className="px-4 py-2 border border-slate-300 font-semibold">Cancel</button>
            <button
              onClick={() => {
                if (!actionTarget) return;
                updateBatchStatus(actionTarget.id, actionTarget.next, reason || 'Updated from Batches module');
                setActionTarget(null);
                setReason('');
                onChanged(`Batch ${actionTarget.batchNo} marked ${actionTarget.next}.`);
              }}
              className="px-4 py-2 bg-purple-700 text-white font-bold"
            >
              Confirm
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
};

export const SerialsTab: React.FC<{
  db: InventoryDatabase;
  onOpenProduct: (id: string) => void;
  onChanged: (msg: string) => void;
}> = ({ db, onOpenProduct, onChanged }) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | SerialStatus>('ALL');
  const [target, setTarget] = useState<string | null>(null);
  const [form, setForm] = useState<{ status: SerialStatus; notes: string }>({ status: 'RETURNED', notes: '' });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.serials.filter((s) => {
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (!q) return true;
      const p = db.products.find((x) => x.id === s.productId);
      return (
        s.serialNumber.toLowerCase().includes(q) ||
        p?.name.toLowerCase().includes(q) ||
        s.inwardReference.toLowerCase().includes(q) ||
        (s.outwardReference || '').toLowerCase().includes(q)
      );
    });
  }, [db, query, statusFilter]);

  return (
    <div className="space-y-4">
      <div className="bg-slate-900 text-white p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-indigo-600 flex items-center justify-center shrink-0"><Hash className="w-5 h-5" /></div>
          <div>
            <h3 className="text-sm font-black">Serial Number Lookup & Warranty Traceability</h3>
            <p className="text-[11px] text-slate-300">Tenant-unique serial registry · Prevents duplicate issue & links returned units to original dispatch.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Scan or type serial # (e.g. KNX-5HP-260004)..." className="px-3 py-2 text-xs text-slate-900 w-72 font-mono" />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className="px-2.5 py-2 text-xs text-slate-900 bg-white">
            <option value="ALL">All Status</option>
            <option value="IN_STOCK">In Stock</option>
            <option value="RESERVED">Reserved</option>
            <option value="SOLD">Sold</option>
            <option value="RETURNED">Returned</option>
            <option value="DAMAGED">Damaged</option>
            <option value="SCRAPPED">Scrapped</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-600">
            <tr>
              <th className="p-3">Serial Number</th>
              <th className="p-3">Product & SKU</th>
              <th className="p-3">Linked Batch</th>
              <th className="p-3">Inward GRN</th>
              <th className="p-3">Outward Dispatch</th>
              <th className="p-3">Warranty Window</th>
              <th className="p-3 text-center">Lifecycle Status</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((s) => {
              const p = db.products.find((x) => x.id === s.productId);
              const v = db.variants.find((x) => x.id === s.variantId);
              const b = db.batches.find((x) => x.id === s.batchId);
              return (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="p-3 font-mono font-black text-slate-900">{s.serialNumber}</td>
                  <td className="p-3">
                    <button onClick={() => onOpenProduct(s.productId)} className="font-bold text-blue-700 hover:underline">{p?.name}</button>
                    <p className="text-[10px] font-mono text-slate-500">{v?.sku}</p>
                  </td>
                  <td className="p-3 font-mono text-slate-500">{b?.batchNumber || '—'}</td>
                  <td className="p-3 font-mono text-emerald-700">{s.inwardReference}</td>
                  <td className="p-3 font-mono text-blue-700">{s.outwardReference || '—'}</td>
                  <td className="p-3 font-mono text-[11px]">
                    {s.warrantyStartDate ? (
                      <span className="inline-flex items-center gap-1 text-teal-700"><CheckCircle2 className="w-3 h-3" /> {s.warrantyStartDate} → {s.warrantyEndDate}</span>
                    ) : (
                      <span className="text-slate-400">Starts on dispatch</span>
                    )}
                  </td>
                  <td className="p-3 text-center"><SerialStatusPill status={s.status} /></td>
                  <td className="p-3 text-right">
                    <button onClick={() => setTarget(s.id)} className="px-2.5 py-1 border border-slate-300 text-[10px] font-semibold hover:bg-slate-100">
                      Inspection
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ModalShell open={Boolean(target)} onClose={() => setTarget(null)} title="Serial Return Inspection Disposition" widthClass="max-w-md">
        <div className="space-y-3 text-xs">
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as SerialStatus })} className="w-full px-3 py-2 border border-slate-300 bg-white">
            <option value="IN_STOCK">IN_STOCK (Pass QC — Restock)</option>
            <option value="RETURNED">RETURNED (Pending Inspection)</option>
            <option value="DAMAGED">DAMAGED (Hold)</option>
            <option value="SCRAPPED">SCRAPPED (Write-off)</option>
          </select>
          <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Inspection notes..." className="w-full px-3 py-2 border border-slate-300" />
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setTarget(null)} className="px-4 py-2 border border-slate-300 font-semibold">Cancel</button>
            <button
              onClick={() => {
                if (!target) return;
                updateSerialDisposition(target, form.status, form.status, form.notes);
                setTarget(null);
                setForm({ status: 'RETURNED', notes: '' });
                onChanged('Serial disposition updated and audited.');
              }}
              className="px-4 py-2 bg-blue-600 text-white font-bold"
            >
              Update
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
};
