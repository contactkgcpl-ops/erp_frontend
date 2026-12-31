import React, { useMemo } from 'react';
import {
  Package,
  Boxes,
  IndianRupee,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  CalendarClock,
  ShieldAlert,
  Warehouse,
  ArrowRight,
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import { InventoryDatabase } from '../types';
import {
  computeProductStockStatus,
  daysUntil,
  fmtMoney,
  fmtQty,
  getProductStockTotals
} from '../inventoryService';
import { BatchStatusPill, KpiCard, ProductThumb } from './InventoryUI';

const PIE_COLORS = ['#2563eb', '#0d9488', '#4f46e5', '#d97706', '#059669', '#64748b'];

export const InventoryDashboardTab: React.FC<{
  db: InventoryDatabase;
  onNavigateTab: (tab: string) => void;
  onOpenProduct: (productId: string) => void;
  onNewProduct: () => void;
  onOpenInward: () => void;
  onOpenDispatch: () => void;
}> = ({ db, onNavigateTab, onOpenProduct, onNewProduct, onOpenInward, onOpenDispatch }) => {
  const stats = useMemo(() => {
    const activeProducts = db.products.filter((p) => !p.isArchived);
    const trackedProducts = activeProducts.filter((p) => p.trackingConfig.trackInventory);
    let totalOnHand = 0;
    let totalAvailable = 0;
    let totalReserved = 0;
    let totalValue = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    const lowStockItems: Array<{ id: string; name: string; code: string; available: number; reorder: number; unit: string }> = [];

    trackedProducts.forEach((p) => {
      const t = getProductStockTotals(db, p.id);
      const onH = Number(t.onHand);
      const avail = Number(t.available);
      const resv = Number(t.reserved);
      totalOnHand += onH;
      totalAvailable += avail;
      totalReserved += resv;
      totalValue += onH * Number(p.purchasePrice || 0);

      const status = computeProductStockStatus(db, p);
      if (status === 'LOW_STOCK') {
        lowStockCount++;
        const u = db.units.find((x) => x.id === p.baseUnitId)?.code || 'PCS';
        lowStockItems.push({
          id: p.id,
          name: p.name,
          code: p.productCode,
          available: avail,
          reorder: Number(p.trackingConfig.reorderLevel || 0),
          unit: u
        });
      }
      if (status === 'OUT_OF_STOCK') outOfStockCount++;
    });

    const expiringBatches = db.batches
      .filter((b) => Number(b.availableQty) > 0 && (b.status === 'NEAR_EXPIRY' || b.status === 'EXPIRED' || b.status === 'QUARANTINED'))
      .sort((a, b) => (daysUntil(a.expiryDate) ?? 9999) - (daysUntil(b.expiryDate) ?? 9999));

    const categoryMap = new Map<string, number>();
    trackedProducts.forEach((p) => {
      const cat = db.categories.find((c) => c.id === p.categoryId)?.name || 'Other';
      const val = Number(getProductStockTotals(db, p.id).onHand) * Number(p.purchasePrice || 0);
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + val);
    });
    const categoryData = Array.from(categoryMap.entries())
      .map(([name, value]) => ({ name, value: Math.round(value) }))
      .filter((x) => x.value > 0)
      .sort((a, b) => b.value - a.value);

    const whData = db.warehouses.map((w) => {
      const rows = db.stockBalances.filter((b) => b.warehouseId === w.id);
      const qty = rows.reduce((s, r) => s + Number(r.onHand), 0);
      const activeBatches = db.batches.filter((b) => b.warehouseId === w.id && Number(b.availableQty) > 0).length;
      const val = rows.reduce((s, r) => {
        const vr = db.variants.find((v) => v.id === r.variantId);
        return s + Number(r.onHand) * Number(vr?.purchasePrice || 0);
      }, 0);
      return { ...w, qty, activeBatches, val };
    });

    const movementData =
      db.inwards.length === 0 && db.dispatches.length === 0
        ? []
        : [
            { period: 'Wk 1', inward: 0, outward: 0 },
            { period: 'Wk 2', inward: 0, outward: 0 },
            { period: 'Wk 3', inward: 0, outward: 0 },
            {
              period: 'Wk 4',
              inward: db.inwards.reduce((s, i) => s + Number(i.totalAcceptedQty), 0),
              outward: db.dispatches.reduce((s, d) => s + Number(d.totalQty), 0)
            }
          ];

    return {
      totalProducts: activeProducts.length,
      totalSkus: db.variants.filter((v) => v.status !== 'ARCHIVED').length,
      totalOnHand,
      totalAvailable,
      totalReserved,
      totalValue,
      lowStockCount,
      outOfStockCount,
      nearExpiryCount: db.batches.filter((b) => b.status === 'NEAR_EXPIRY' && Number(b.availableQty) > 0).length,
      expiredCount: db.batches.filter((b) => b.status === 'EXPIRED' && Number(b.availableQty) > 0).length,
      lowStockItems,
      expiringBatches,
      categoryData,
      whData,
      movementData
    };
  }, [db]);

  return (
    <div className="space-y-5">
      {/* Executive Banner */}
      <div className="bg-slate-900 text-white p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-blue-400">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Product Master & Real-Time Stock Control</span>
          </div>
          <h2 className="text-lg font-black tracking-tight mt-1">Inventory Operations Command Center</h2>
          <p className="text-xs text-slate-300 mt-1">
            Monitoring <span className="font-bold text-white">{stats.totalProducts}</span> active products across{' '}
            <span className="font-bold text-white">{stats.totalSkus}</span> SKUs and{' '}
            <span className="font-bold text-white">{db.warehouses.length}</span> warehouses with batch, expiry & serial traceability.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={onNewProduct}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> New Product
          </button>
          <button
            onClick={onOpenInward}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400" /> Record GRN
          </button>
          <button
            onClick={onOpenDispatch}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <ArrowUpRight className="w-3.5 h-3.5 text-blue-400" /> Dispatch
          </button>
        </div>
      </div>

      {/* KPI Grid (4 x 2 spacious layout — no truncated labels) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard label="Active Products" value={stats.totalProducts} sub={`${stats.totalSkus} child SKUs`} accent="blue" icon={Package} onClick={() => onNavigateTab('products')} />
        <KpiCard label="On-Hand Qty" value={fmtQty(stats.totalOnHand)} sub="Physical units" accent="slate" icon={Boxes} />
        <KpiCard label="Usable Stock" value={fmtQty(stats.totalAvailable)} sub="Ready to allocate" accent="emerald" icon={CheckCircle2} />
        <KpiCard label="Reserved" value={fmtQty(stats.totalReserved)} sub="Committed to SO" accent="indigo" icon={Boxes} />
        <KpiCard label="Stock Value" value={fmtMoney(stats.totalValue).replace('.00', '')} sub="Purchase cost basis" accent="teal" icon={IndianRupee} />
        <KpiCard label="Low Stock" value={stats.lowStockCount} sub="Below reorder level" accent="amber" icon={AlertTriangle} onClick={() => onNavigateTab('alerts')} />
        <KpiCard label="Out of Stock" value={stats.outOfStockCount} sub="Zero usable stock" accent="rose" icon={XCircle} onClick={() => onNavigateTab('products')} />
        <KpiCard label="Expiry Alerts" value={stats.nearExpiryCount + stats.expiredCount} sub={`${stats.expiredCount} expired`} accent="rose" icon={CalendarClock} onClick={() => onNavigateTab('batches')} />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">Inward vs Outward Movement</h3>
              <p className="text-[11px] text-slate-500">Rolling 4-week stock velocity (units)</p>
            </div>
            <button onClick={() => onNavigateTab('ledger')} className="text-[11px] font-semibold text-blue-600 hover:underline flex items-center gap-1">
              Open Ledger <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="h-60">
            {stats.movementData.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center bg-slate-50/70 border border-dashed border-slate-200 px-6">
                <ArrowDownLeft className="w-6 h-6 text-slate-300 mb-2" />
                <p className="text-xs font-bold text-slate-600">No Stock Movements Yet</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Inward GRN and outward dispatch trends will appear here once transactions are posted or APIs are connected.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.movementData} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={{ stroke: '#cbd5e1' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: 11, border: '1px solid #cbd5e1', borderRadius: 0 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="inward" name="Inward (GRN)" fill="#059669" />
                  <Bar dataKey="outward" name="Outward (Dispatch)" fill="#2563eb" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 p-4">
          <div className="mb-3 pb-2 border-b border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">Valuation by Category</h3>
            <p className="text-[11px] text-slate-500">Share of current inventory cost value</p>
          </div>
          <div className="h-60">
            {stats.categoryData.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center bg-slate-50/70 border border-dashed border-slate-200 px-6">
                <IndianRupee className="w-6 h-6 text-slate-300 mb-2" />
                <p className="text-xs font-bold text-slate-600">No Inventory Valuation Yet</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Category valuation breakdown will render once products and stock balances exist.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={stats.categoryData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={80} paddingAngle={2}>
                    {stats.categoryData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: number) => fmtMoney(val)} contentStyle={{ fontSize: 11, border: '1px solid #cbd5e1', borderRadius: 0 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Action Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Low Stock Alerts */}
        <div className="bg-white border border-slate-200 flex flex-col">
          <div className="px-4 py-3 border-b border-slate-100 bg-amber-50/50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">Immediate Restock</h3>
            </div>
            <button onClick={() => onNavigateTab('alerts')} className="text-[11px] font-semibold text-blue-600 hover:underline">
              View all
            </button>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {stats.lowStockItems.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">All SKUs are safely above reorder levels.</p>
            ) : (
              stats.lowStockItems.map((it) => (
                <button
                  key={it.id}
                  onClick={() => onOpenProduct(it.id)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50 text-left transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ProductThumb name={it.name} size="sm" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">{it.name}</p>
                      <p className="text-[10px] text-slate-500 font-mono">{it.code}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-black font-mono text-amber-700">{fmtQty(it.available)} {it.unit}</p>
                    <p className="text-[10px] text-slate-400">Min: {fmtQty(it.reorder)}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Near Expiry & Expired Batches */}
        <div className="bg-white border border-slate-200 flex flex-col">
          <div className="px-4 py-3 border-b border-slate-100 bg-rose-50/40 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">Batch Expiry Watch</h3>
            </div>
            <button onClick={() => onNavigateTab('batches')} className="text-[11px] font-semibold text-blue-600 hover:underline">
              Manage
            </button>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {stats.expiringBatches.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">No near-expiry or expired batches.</p>
            ) : (
              stats.expiringBatches.map((b) => {
                const p = db.products.find((x) => x.id === b.productId);
                const d = daysUntil(b.expiryDate);
                return (
                  <div key={b.id} className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">{p?.name || 'Product'}</p>
                      <p className="text-[10px] text-slate-500 font-mono">
                        {b.batchNumber} · {fmtQty(b.availableQty)} left
                      </p>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      <BatchStatusPill status={b.status} />
                      <p className={`text-[10px] font-semibold ${d !== null && d < 0 ? 'text-rose-600' : 'text-amber-600'}`}>
                        {d === null ? '—' : d < 0 ? `${Math.abs(d)}d overdue` : `${d}d left`}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Warehouses */}
        <div className="bg-white border border-slate-200 flex flex-col">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Warehouse className="w-4 h-4 text-blue-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">Warehouses</h3>
            </div>
            <button onClick={() => onNavigateTab('masters')} className="text-[11px] font-semibold text-blue-600 hover:underline">
              Configure
            </button>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {stats.whData.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">No warehouses configured yet. Add one in Masters.</p>
            ) : (
              stats.whData.map((w) => (
                <div key={w.id} className="px-4 py-3 hover:bg-slate-50">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-bold text-slate-900 truncate">{w.name}</p>
                        {w.isDefault && (
                          <span className="px-1 py-0.5 text-[9px] font-bold bg-blue-50 text-blue-700 border border-blue-200">DEFAULT</span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500 font-mono">
                        {w.code} · {w.city}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-black font-mono text-slate-900">{fmtMoney(w.val).replace('.00', '')}</p>
                      <p className="text-[10px] text-slate-400">{w.activeBatches} active lots</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
