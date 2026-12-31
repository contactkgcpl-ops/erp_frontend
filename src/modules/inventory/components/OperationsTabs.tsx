import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Truck,
  ArrowLeftRight,
  AlertTriangle,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  ClipboardList,
  ArrowDownLeft,
  ArrowUpRight
} from 'lucide-react';
import { InventoryDatabase } from '../types';
import {
  computeProductStockStatus,
  exportCsv,
  fmtMoney,
  fmtQty,
  getProductStockTotals,
  getVariantStockTotals,
  markDispatchDelivered
} from '../inventoryService';

export const InwardTab: React.FC<{ db: InventoryDatabase; onOpenInward: () => void }> = ({ db, onOpenInward }) => {
  const [search, setSearch] = useState('');
  const rows = db.inwards.filter((r) => {
    const q = search.trim().toLowerCase();
    return !q || r.grnNumber.toLowerCase().includes(q) || r.supplierName.toLowerCase().includes(q) || r.poReference.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search GRN #, PO #, vendor..." className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300" />
        </div>
        <button onClick={onOpenInward} className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5">
          <ArrowDownLeft className="w-3.5 h-3.5" /> Record Inward (GRN)
        </button>
      </div>
      <div className="bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-600">
            <tr>
              <th className="p-3">GRN Date</th>
              <th className="p-3">GRN #</th>
              <th className="p-3">PO Ref</th>
              <th className="p-3">Supplier</th>
              <th className="p-3">Warehouse</th>
              <th className="p-3">Batch / Items</th>
              <th className="p-3 text-right">Accepted Qty</th>
              <th className="p-3 text-right">Valuation</th>
              <th className="p-3 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((grn) => {
              const wh = db.warehouses.find((w) => w.id === grn.warehouseId);
              return (
                <tr key={grn.id} className="hover:bg-slate-50">
                  <td className="p-3 font-mono text-[11px]">{grn.receivedDate}</td>
                  <td className="p-3 font-mono font-bold text-blue-700">{grn.grnNumber}</td>
                  <td className="p-3 font-mono text-slate-500">{grn.poReference}</td>
                  <td className="p-3 font-semibold text-slate-800">{grn.supplierName}</td>
                  <td className="p-3 text-slate-600">{wh?.name}</td>
                  <td className="p-3 text-[11px] text-slate-600">{grn.items.map((i) => `${i.sku}${i.batchNumber ? ` (${i.batchNumber})` : ''}`).join(', ')}</td>
                  <td className="p-3 text-right font-mono font-bold text-emerald-700">{fmtQty(grn.totalAcceptedQty)}</td>
                  <td className="p-3 text-right font-mono font-bold">{fmtMoney(grn.totalAcceptedValue)}</td>
                  <td className="p-3 text-center">
                    <span className={`px-2 py-0.5 text-[10px] font-bold uppercase border ${grn.status === 'ACCEPTED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>{grn.status}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const OutwardTab: React.FC<{
  db: InventoryDatabase;
  onOpenDispatch: () => void;
  onChanged: (msg: string) => void;
}> = ({ db, onOpenDispatch, onChanged }) => {
  const [search, setSearch] = useState('');
  const rows = db.dispatches.filter((r) => {
    const q = search.trim().toLowerCase();
    return !q || r.dispatchNumber.toLowerCase().includes(q) || r.customerName.toLowerCase().includes(q) || r.salesOrderRef.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search dispatch #, SO #, customer..." className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300" />
        </div>
        <button onClick={onOpenDispatch} className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5">
          <ArrowUpRight className="w-3.5 h-3.5" /> Record Dispatch
        </button>
      </div>
      <div className="bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-600">
            <tr>
              <th className="p-3">Date</th>
              <th className="p-3">Dispatch #</th>
              <th className="p-3">Sales Order</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Batch / Serials</th>
              <th className="p-3">Carrier / Vehicle</th>
              <th className="p-3 text-right">Qty</th>
              <th className="p-3 text-center">Status</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((d) => (
              <tr key={d.id} className="hover:bg-slate-50">
                <td className="p-3 font-mono text-[11px]">{d.dispatchDate}</td>
                <td className="p-3 font-mono font-bold text-blue-700">{d.dispatchNumber}</td>
                <td className="p-3 font-mono text-slate-600">{d.salesOrderRef}</td>
                <td className="p-3 font-semibold text-slate-800">{d.customerName}</td>
                <td className="p-3 font-mono text-[10px] text-slate-600">
                  {d.items.map((i) => `${i.sku}${i.batchNumber ? ` · ${i.batchNumber}` : ''}${i.serialNumbers.length ? ` · SN:${i.serialNumbers.join(',')}` : ''}`).join(' | ')}
                </td>
                <td className="p-3 text-slate-600">{d.carrierName} · {d.vehicleNumber}</td>
                <td className="p-3 text-right font-mono font-bold">{fmtQty(d.totalQty)}</td>
                <td className="p-3 text-center">
                  <span className={`px-2 py-0.5 text-[10px] font-bold uppercase border ${d.status === 'DELIVERED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-blue-50 text-blue-700 border-blue-200'}`}>{d.status}</span>
                </td>
                <td className="p-3 text-right">
                  {d.status !== 'DELIVERED' ? (
                    <button onClick={() => { markDispatchDelivered(d.id); onChanged(`${d.dispatchNumber} marked Delivered.`); }} className="px-2 py-1 border border-emerald-300 text-emerald-700 text-[10px] font-bold hover:bg-emerald-50 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Deliver
                    </button>
                  ) : (
                    <span className="text-[10px] text-slate-400">Closed</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const LedgerTab: React.FC<{ db: InventoryDatabase }> = ({ db }) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const rows = db.ledger.filter((l) => {
    if (typeFilter !== 'ALL' && l.transactionType !== typeFilter) return false;
    const q = search.trim().toLowerCase();
    return !q || l.productNameSnapshot.toLowerCase().includes(q) || l.skuSnapshot.toLowerCase().includes(q) || l.sourceDocNumber.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 p-3 flex flex-wrap items-center gap-3">
        <div className="relative w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search product, SKU, document #..." className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300" />
        </div>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="text-xs border border-slate-300 px-3 py-1.5 bg-white">
          <option value="ALL">All Movement Types</option>
          <option value="OPENING_STOCK">Opening Stock</option>
          <option value="INWARD">Inward (GRN)</option>
          <option value="OUTWARD">Outward (Dispatch)</option>
          <option value="ADJUSTMENT_IN">Adjustment In</option>
          <option value="ADJUSTMENT_OUT">Adjustment Out</option>
          <option value="TRANSFER_IN">Transfer In</option>
          <option value="TRANSFER_OUT">Transfer Out</option>
        </select>
        <button
          onClick={() => exportCsv('stock_ledger.csv', rows.map((r) => ({ Date: r.transactionDate, Type: r.transactionType, Product: r.productNameSnapshot, SKU: r.skuSnapshot, Batch: r.batchNumber || '', In: r.quantityIn, Out: r.quantityOut, Balance: r.balanceAfter, Doc: r.sourceDocNumber, GST: `${r.gstRateSnapshot}%`, HSN: r.hsnSacSnapshot })))}
          className="ml-auto px-3 py-1.5 border border-slate-300 text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" /> Export Ledger
        </button>
      </div>
      <div className="bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-600">
            <tr>
              <th className="p-3">Date</th>
              <th className="p-3">Type</th>
              <th className="p-3">Product Snapshot</th>
              <th className="p-3">SKU / Batch</th>
              <th className="p-3">Warehouse</th>
              <th className="p-3">Source Doc</th>
              <th className="p-3 text-right">In</th>
              <th className="p-3 text-right">Out</th>
              <th className="p-3 text-right">Balance</th>
              <th className="p-3 text-right">Tax Snapshot</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((l) => (
              <tr key={l.id} className="hover:bg-slate-50">
                <td className="p-3 whitespace-nowrap text-slate-500 font-mono text-[11px]">{new Date(l.transactionDate).toLocaleDateString('en-IN')}</td>
                <td className="p-3"><span className="px-1.5 py-0.5 text-[9px] font-bold uppercase bg-slate-100 border border-slate-200">{l.transactionType.replace(/_/g, ' ')}</span></td>
                <td className="p-3 font-semibold text-slate-900">{l.productNameSnapshot}</td>
                <td className="p-3 font-mono text-[11px] text-slate-600">{l.skuSnapshot}{l.batchNumber ? ` · ${l.batchNumber}` : ''}</td>
                <td className="p-3 text-slate-600">{db.warehouses.find((w) => w.id === l.warehouseId)?.name}</td>
                <td className="p-3 font-mono font-bold text-blue-700">{l.sourceDocNumber}</td>
                <td className="p-3 text-right font-mono font-bold text-emerald-700">{Number(l.quantityIn) > 0 ? `+${fmtQty(l.quantityIn)}` : '—'}</td>
                <td className="p-3 text-right font-mono font-bold text-rose-700">{Number(l.quantityOut) > 0 ? `-${fmtQty(l.quantityOut)}` : '—'}</td>
                <td className="p-3 text-right font-mono font-black text-slate-900">{fmtQty(l.balanceAfter)}</td>
                <td className="p-3 text-right font-mono text-[10px] text-slate-500">GST {l.gstRateSnapshot}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdjustmentsTab: React.FC<{
  onOpenOpening: () => void;
  onOpenAdjustment: () => void;
  onOpenTransfer: () => void;
}> = ({ onOpenOpening, onOpenAdjustment, onOpenTransfer }) => (
  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
    {[
      { title: 'Opening Stock Entry', desc: 'Post controlled go-live stock balances with optional batch, expiry, and serial numbers. Product forms never edit stock directly.', icon: ClipboardList, btn: 'Post Opening Stock', color: 'bg-emerald-600 hover:bg-emerald-700', onClick: onOpenOpening },
      { title: 'Physical Audit Adjustment', desc: 'Record positive or negative stock corrections from cycle counts, shrinkage, breakage, or spoilage with mandatory reason.', icon: Plus, btn: 'New Adjustment', color: 'bg-blue-600 hover:bg-blue-700', onClick: onOpenAdjustment },
      { title: 'Inter-Warehouse Transfer', desc: 'Move usable stock between warehouses/hubs with paired TRANSFER_OUT and TRANSFER_IN immutable ledger entries.', icon: ArrowLeftRight, btn: 'Transfer Stock', color: 'bg-slate-900 hover:bg-slate-800', onClick: onOpenTransfer }
    ].map((c) => {
      const Icon = c.icon;
      return (
        <div key={c.title} className="bg-white border border-slate-200 p-6 flex flex-col justify-between space-y-5">
          <div>
            <div className="w-10 h-10 bg-slate-100 flex items-center justify-center text-slate-800 mb-3">
              <Icon className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-black text-slate-900">{c.title}</h3>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{c.desc}</p>
          </div>
          <button onClick={c.onClick} className={`w-full py-2.5 text-white text-xs font-bold ${c.color}`}>
            {c.btn}
          </button>
        </div>
      );
    })}
  </div>
);

export const AlertsTab: React.FC<{
  db: InventoryDatabase;
  onOpenProduct: (id: string) => void;
  onOpenInward: () => void;
}> = ({ db, onOpenProduct, onOpenInward }) => {
  const alerts = useMemo(() => {
    const out: Array<{ productId: string; name: string; sku: string; available: number; reorder: number; reorderQty: number; unit: string; recipients: string[] }> = [];
    db.products
      .filter((p) => !p.isArchived && p.trackingConfig.trackInventory && p.trackingConfig.lowStockAlert)
      .forEach((p) => {
        const unit = db.units.find((u) => u.id === p.baseUnitId)?.code || 'PCS';
        db.variants.filter((v) => v.productId === p.id && v.status === 'ACTIVE').forEach((v) => {
          const vt = getVariantStockTotals(db, v.id);
          const min = Number(v.reorderLevel || p.trackingConfig.reorderLevel || 0);
          if (min > 0 && Number(vt.available) <= min) {
            out.push({
              productId: p.id,
              name: v.isDefault ? p.name : `${p.name} - ${v.name}`,
              sku: v.sku,
              available: Number(vt.available),
              reorder: min,
              reorderQty: Number(v.reorderQuantity || p.trackingConfig.reorderQuantity || 0),
              unit,
              recipients: p.trackingConfig.alertRecipientNames
            });
          }
        });
      });
    return out;
  }, [db]);

  return (
    <div className="bg-white border border-slate-200 overflow-hidden">
      <div className="px-4 py-3 bg-amber-50 border-b border-amber-200 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-600" />
          <span>{alerts.length} Active Low-Stock Reorder Alert(s)</span>
        </div>
        <button onClick={onOpenInward} className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold">
          Receive Stock (GRN)
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-600">
            <tr>
              <th className="p-3">Product / SKU</th>
              <th className="p-3 text-right">Available</th>
              <th className="p-3 text-right">Reorder Level</th>
              <th className="p-3 text-right">Suggested Order Qty</th>
              <th className="p-3">Alert Recipients</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {alerts.length === 0 ? (
              <tr><td colSpan={5} className="p-10 text-center text-slate-400">No SKUs are currently below reorder threshold.</td></tr>
            ) : (
              alerts.map((a) => (
                <tr key={a.sku} className="hover:bg-slate-50">
                  <td className="p-3">
                    <button onClick={() => onOpenProduct(a.productId)} className="font-bold text-blue-700 hover:underline">{a.name}</button>
                    <p className="text-[10px] font-mono text-slate-500">{a.sku}</p>
                  </td>
                  <td className="p-3 text-right font-mono font-black text-rose-700">{fmtQty(a.available)} {a.unit}</td>
                  <td className="p-3 text-right font-mono">{fmtQty(a.reorder)} {a.unit}</td>
                  <td className="p-3 text-right font-mono font-bold text-emerald-700">{fmtQty(a.reorderQty)} {a.unit}</td>
                  <td className="p-3 text-[11px] text-slate-600">{a.recipients.join(', ') || 'Default admins'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const ReportsTab: React.FC<{ db: InventoryDatabase; onExported: (msg: string) => void }> = ({ db, onExported }) => {
  const reports = [
    { key: 'stock-summary', title: 'Stock Summary Report', desc: 'Product & SKU-wise on-hand, reserved, quarantined, and usable balances.' },
    { key: 'stock-valuation', title: 'Inventory Valuation Report', desc: 'Purchase-cost valuation by product and SKU (requires Cost View permission).' },
    { key: 'batch-expiry', title: 'Batch & Expiry Aging', desc: 'All lots with mfg/expiry dates, supplier batch refs, and status flags.' },
    { key: 'serial-traceability', title: 'Serial Number Traceability', desc: 'Full unit lifecycle from GRN inward to dispatch, return & warranty window.' },
    { key: 'stock-ledger', title: 'Immutable Stock Ledger', desc: 'Complete movement history with GST/HSN snapshots and source document refs.' },
    { key: 'low-stock', title: 'Reorder Action Report', desc: 'Items below safety reorder threshold with suggested replenishment quantities.' }
  ];

  const runReport = (key: string) => {
    let rows: Array<Record<string, unknown>> = [];
    if (key === 'stock-summary' || key === 'stock-valuation') {
      rows = db.products.map((p) => {
        const t = getProductStockTotals(db, p.id);
        return { Code: p.productCode, Product: p.name, OnHand: t.onHand, Reserved: t.reserved, Available: t.available, PurchasePrice: p.purchasePrice, Valuation: (Number(t.onHand) * Number(p.purchasePrice)).toFixed(2), Status: computeProductStockStatus(db, p) };
      });
    } else if (key === 'batch-expiry') {
      rows = db.batches.map((b) => ({ Batch: b.batchNumber, SupplierRef: b.supplierBatchRef, MfgDate: b.manufacturingDate || '', ExpiryDate: b.expiryDate || '', Available: b.availableQty, Cost: b.batchCost, Status: b.status }));
    } else if (key === 'serial-traceability') {
      rows = db.serials.map((s) => ({ Serial: s.serialNumber, Status: s.status, Inward: s.inwardReference, Outward: s.outwardReference || '', WarrantyEnd: s.warrantyEndDate || '' }));
    } else if (key === 'stock-ledger') {
      rows = db.ledger.map((l) => ({ Date: l.transactionDate, Type: l.transactionType, Product: l.productNameSnapshot, SKU: l.skuSnapshot, Batch: l.batchNumber || '', In: l.quantityIn, Out: l.quantityOut, Balance: l.balanceAfter, Doc: l.sourceDocNumber }));
    } else {
      rows = db.variants.map((v) => ({ SKU: v.sku, Name: v.name, Available: getVariantStockTotals(db, v.id).available, ReorderLevel: v.reorderLevel, ReorderQty: v.reorderQuantity }));
    }
    exportCsv(`${key}_report.csv`, rows);
    onExported(`Downloaded ${key}_report.csv (${rows.length} rows).`);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {reports.map((r) => (
        <div key={r.key} className="bg-white border border-slate-200 p-5 flex flex-col justify-between space-y-4">
          <div>
            <FileSpreadsheet className="w-6 h-6 text-blue-600 mb-2" />
            <h3 className="text-sm font-bold text-slate-900">{r.title}</h3>
            <p className="text-xs text-slate-500 mt-1">{r.desc}</p>
          </div>
          <button onClick={() => runReport(r.key)} className="w-full py-2 border border-slate-300 bg-slate-50 hover:bg-slate-900 hover:text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors">
            <Download className="w-3.5 h-3.5" /> Download CSV
          </button>
        </div>
      ))}
    </div>
  );
};
