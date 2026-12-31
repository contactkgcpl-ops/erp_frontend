import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Edit3,
  Archive,
  RotateCcw,
  Plus,
  Layers,
  Warehouse,
  CalendarClock,
  Hash,
  ClipboardList,
  History,
  Info,
  ShieldAlert,
  CheckCircle2,
  Trash2,
  Copy
} from 'lucide-react';
import { InventoryDatabase, Product, SerialStatus } from '../types';
import {
  addVariant,
  computeProductStockStatus,
  daysUntil,
  deleteProduct,
  fmtMoney,
  fmtQty,
  getProductStockTotals,
  getVariantStockTotals,
  updateBatchStatus,
  updateSerialDisposition
} from '../inventoryService';
import {
  BatchStatusPill,
  ModalShell,
  ProductThumb,
  SerialStatusPill,
  StockStatusPill,
  TrackingBadges
} from './InventoryUI';

type DetailTab = 'overview' | 'variants' | 'stock' | 'batches' | 'serials' | 'ledger' | 'activity';

export const ProductDetailView: React.FC<{
  db: InventoryDatabase;
  product: Product;
  onBack: () => void;
  onEdit: () => void;
  onArchive: () => void;
  onRestore: () => void;
  onOpeningStock: (productId: string) => void;
  onDbChange: (msg: string) => void;
  onError: (msg: string) => void;
}> = ({ db, product, onBack, onEdit, onArchive, onRestore, onOpeningStock, onDbChange, onError }) => {
  const [tab, setTab] = useState<DetailTab>('overview');
  const [variantModal, setVariantModal] = useState(false);
  const [vForm, setVForm] = useState({ name: '', sku: '', barcode: '', purchasePrice: product.purchasePrice, sellingPrice: product.sellingPrice, mrp: product.mrp, minSellingPrice: product.minSellingPrice, reorderLevel: '20', reorderQuantity: '100' });
  const [quarantineTarget, setQuarantineTarget] = useState<{ id: string; next: 'QUARANTINED' | 'ACTIVE'; batchNumber: string } | null>(null);
  const [qReason, setQReason] = useState('');
  const [serialTarget, setSerialTarget] = useState<string | null>(null);
  const [serForm, setSerForm] = useState<{ status: SerialStatus; disposition: string; notes: string }>({ status: 'DAMAGED', disposition: 'DAMAGED', notes: '' });

  const category = db.categories.find((c) => c.id === product.categoryId);
  const productType = db.productTypes.find((t) => t.id === product.productTypeId);
  const unit = db.units.find((u) => u.id === product.baseUnitId);
  const tax = db.taxRates.find((t) => t.id === product.taxRateId);
  const brandName = db.brands.find((b) => b.id === product.brandId)?.name || product.brandText || '—';

  const variants = db.variants.filter((v) => v.productId === product.id);
  const totals = getProductStockTotals(db, product.id);
  const stockStatus = computeProductStockStatus(db, product);
  const batches = db.batches.filter((b) => b.productId === product.id);
  const serials = db.serials.filter((s) => s.productId === product.id);
  const ledger = db.ledger.filter((l) => l.productId === product.id);
  const logs = db.auditLogs.filter((a) => a.productId === product.id);

  const showBatchesTab = product.trackingConfig.batchTracking || product.trackingConfig.expiryTracking;
  const showSerialsTab = product.trackingConfig.serialTracking;

  const tabs: Array<{ id: DetailTab; label: string; icon: React.ComponentType<{ className?: string }>; count?: number; show: boolean }> = [
    { id: 'overview', label: 'Overview', icon: Info, show: true },
    { id: 'variants', label: 'Variants', icon: Layers, count: variants.length, show: true },
    { id: 'stock', label: 'Stock', icon: Warehouse, show: true },
    { id: 'batches', label: 'Batches & Expiry', icon: CalendarClock, count: batches.length, show: showBatchesTab },
    { id: 'serials', label: 'Serial Numbers', icon: Hash, count: serials.length, show: showSerialsTab },
    { id: 'ledger', label: 'Stock Ledger', icon: ClipboardList, count: ledger.length, show: true },
    { id: 'activity', label: 'Activity Logs', icon: History, count: logs.length, show: true }
  ];

  const warehouseRows = useMemo(() => {
    return db.warehouses
      .map((wh) => {
        const balances = db.stockBalances.filter((b) => b.productId === product.id && b.warehouseId === wh.id);
        const onHand = balances.reduce((s, r) => s + Number(r.onHand), 0);
        const reserved = balances.reduce((s, r) => s + Number(r.reserved), 0);
        const quarantined = balances.reduce((s, r) => s + Number(r.quarantined), 0);
        return { wh, balances, onHand, reserved, quarantined, available: Math.max(0, onHand - reserved - quarantined) };
      })
      .filter((r) => r.onHand > 0 || r.reserved > 0 || r.wh.isDefault);
  }, [db, product.id]);

  const handleAddVariant = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      addVariant(product.id, {
        name: vForm.name,
        sku: vForm.sku,
        barcode: vForm.barcode,
        attributes: { Variant: vForm.name },
        purchasePrice: vForm.purchasePrice,
        sellingPrice: vForm.sellingPrice,
        mrp: vForm.mrp,
        minSellingPrice: vForm.minSellingPrice,
        reorderLevel: vForm.reorderLevel,
        reorderQuantity: vForm.reorderQuantity,
        status: 'ACTIVE'
      });
      setVariantModal(false);
      setVForm({ ...vForm, name: '', sku: '', barcode: '' });
      onDbChange(`Variant SKU ${vForm.sku} added.`);
    } catch (err: any) {
      onError(err.message);
    }
  };

  const handleDelete = () => {
    try {
      deleteProduct(product.id);
      onDbChange(`Product "${product.name}" deleted.`);
      onBack();
    } catch (err: any) {
      onError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      {/* Hero Header */}
      <div className="bg-white border border-slate-200">
        <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <button onClick={onBack} className="p-2 border border-slate-200 hover:bg-slate-100 text-slate-600 shrink-0 mt-0.5">
              <ArrowLeft className="w-4 h-4" />
            </button>
            <ProductThumb name={product.name} imageUrl={product.imageUrl} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5">
                  {product.productCode}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(product.productCode);
                    onDbChange('Product code copied.');
                  }}
                  className="text-slate-400 hover:text-blue-600"
                  title="Copy product code"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                {product.isArchived ? (
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-slate-800 text-white">Archived</span>
                ) : (
                  <StockStatusPill status={stockStatus} />
                )}
                <span className={`px-2 py-0.5 text-[10px] font-bold uppercase border ${product.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                  {product.status}
                </span>
              </div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight mt-1.5">{product.name}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {productType?.name} · {category?.name} · Brand: {brandName} · Unit: <span className="font-mono font-bold text-slate-700">{unit?.code}</span>
              </p>
              <div className="mt-2">
                <TrackingBadges config={product.trackingConfig} />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!product.isArchived && product.trackingConfig.trackInventory && (
              <button
                onClick={() => onOpeningStock(product.id)}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Opening Stock
              </button>
            )}
            <button onClick={onEdit} className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center gap-1.5">
              <Edit3 className="w-3.5 h-3.5" /> Edit
            </button>
            {product.isArchived ? (
              <button onClick={onRestore} className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5" /> Restore
              </button>
            ) : (
              <button onClick={onArchive} className="px-3.5 py-2 border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold flex items-center gap-1.5">
                <Archive className="w-3.5 h-3.5" /> Archive
              </button>
            )}
            {!product.hasPostedTransactions && (
              <button onClick={handleDelete} className="px-3 py-2 border border-rose-200 hover:bg-rose-50 text-rose-700 text-xs font-semibold flex items-center gap-1">
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            )}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 border-t border-slate-200 divide-x divide-slate-200 bg-slate-50/70">
          <div className="p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">On-Hand</p>
            <p className="text-lg font-black font-mono text-slate-900 mt-0.5">{product.trackingConfig.trackInventory ? fmtQty(totals.onHand) : '—'}</p>
          </div>
          <div className="p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Reserved</p>
            <p className="text-lg font-black font-mono text-blue-700 mt-0.5">{product.trackingConfig.trackInventory ? fmtQty(totals.reserved) : '—'}</p>
          </div>
          <div className="p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Usable Available</p>
            <p className="text-lg font-black font-mono text-emerald-700 mt-0.5">{product.trackingConfig.trackInventory ? fmtQty(totals.available) : '—'}</p>
          </div>
          <div className="p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Default Selling</p>
            <p className="text-lg font-black font-mono text-slate-900 mt-0.5">{fmtMoney(product.sellingPrice, product.currency)}</p>
          </div>
          <div className="p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">SKUs / Lots</p>
            <p className="text-lg font-black font-mono text-slate-900 mt-0.5">{variants.length} <span className="text-xs font-medium text-slate-400">/ {batches.length}</span></p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex overflow-x-auto border-t border-slate-200 bg-white">
          {tabs.filter((t) => t.show).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-4 py-3 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
                  active ? 'border-blue-600 text-blue-700 bg-blue-50/40' : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {typeof t.count === 'number' && (
                  <span className={`px-1.5 py-0.5 text-[10px] font-mono ${active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB: OVERVIEW */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white border border-slate-200 p-5 space-y-5">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 pb-2 border-b border-slate-100">Basic & Classification</h3>
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-3 text-xs">
                <div><dt className="text-[10px] font-bold uppercase text-slate-400">Product Code</dt><dd className="font-mono font-bold text-slate-900 mt-0.5">{product.productCode}</dd></div>
                <div><dt className="text-[10px] font-bold uppercase text-slate-400">Product Type</dt><dd className="font-semibold text-slate-900 mt-0.5">{productType?.name}</dd></div>
                <div><dt className="text-[10px] font-bold uppercase text-slate-400">Category</dt><dd className="font-semibold text-slate-900 mt-0.5">{category?.name}</dd></div>
                <div><dt className="text-[10px] font-bold uppercase text-slate-400">Brand</dt><dd className="font-semibold text-slate-900 mt-0.5">{brandName}</dd></div>
                <div><dt className="text-[10px] font-bold uppercase text-slate-400">Base Unit</dt><dd className="font-mono font-semibold text-slate-900 mt-0.5">{unit?.code} ({unit?.name})</dd></div>
                <div><dt className="text-[10px] font-bold uppercase text-slate-400">HSN / SAC</dt><dd className="font-mono font-semibold text-slate-900 mt-0.5">{product.hsnSacCode || '—'}</dd></div>
                <div><dt className="text-[10px] font-bold uppercase text-slate-400">GST Rate</dt><dd className="font-semibold text-slate-900 mt-0.5">{tax?.name || '—'}</dd></div>
                <div className="sm:col-span-2"><dt className="text-[10px] font-bold uppercase text-slate-400">Description</dt><dd className="text-slate-600 mt-0.5">{product.description || 'No description provided.'}</dd></div>
              </dl>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 pb-2 border-b border-slate-100">Pricing Reference</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
                {[
                  { label: 'Purchase Price', val: fmtMoney(product.purchasePrice, product.currency), cls: 'text-slate-900' },
                  { label: 'Selling Price', val: fmtMoney(product.sellingPrice, product.currency), cls: 'text-blue-700' },
                  { label: 'MRP', val: fmtMoney(product.mrp, product.currency), cls: 'text-slate-900' },
                  { label: 'Min Selling Price', val: fmtMoney(product.minSellingPrice, product.currency), cls: 'text-amber-700' }
                ].map((c) => (
                  <div key={c.label} className="p-3 border border-slate-200 bg-slate-50">
                    <p className="text-[10px] font-bold uppercase text-slate-400">{c.label}</p>
                    <p className={`text-sm font-black font-mono mt-1 ${c.cls}`}>{c.val}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 p-5 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 pb-2 border-b border-slate-100">Tracking Policy Summary</h3>
            <div className="space-y-2 text-xs">
              {[
                { label: 'Track Inventory', on: product.trackingConfig.trackInventory },
                { label: 'Batch Tracking', on: product.trackingConfig.batchTracking },
                { label: 'Expiry Tracking', on: product.trackingConfig.expiryTracking, extra: product.trackingConfig.defaultShelfLifeDays ? `${product.trackingConfig.defaultShelfLifeDays}d shelf life` : undefined },
                { label: 'Serial Numbers', on: product.trackingConfig.serialTracking },
                { label: 'Low Stock Alert', on: product.trackingConfig.lowStockAlert, extra: product.trackingConfig.reorderLevel ? `Min ${fmtQty(product.trackingConfig.reorderLevel)}` : undefined },
                { label: 'Warranty Tracking', on: product.trackingConfig.warrantyTracking, extra: product.trackingConfig.defaultWarrantyDuration ? `${product.trackingConfig.defaultWarrantyDuration} ${product.trackingConfig.warrantyDurationUnit?.toLowerCase()}` : undefined }
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0">
                  <span className="font-medium text-slate-700">{item.label}</span>
                  <div className="flex items-center gap-2">
                    {item.on && item.extra && <span className="text-[10px] text-slate-400 font-mono">{item.extra}</span>}
                    <span className={`px-2 py-0.5 text-[10px] font-bold uppercase border ${item.on ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                      {item.on ? 'ON' : 'OFF'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            {product.hasPostedTransactions && (
              <div className="p-3 bg-blue-50 border border-blue-200 text-[11px] text-blue-900">
                <CheckCircle2 className="w-3.5 h-3.5 inline mr-1 text-blue-600" />
                Posted stock transactions exist — delete is disabled to preserve historical audit snapshots.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: VARIANTS */}
      {tab === 'variants' && (
        <div className="bg-white border border-slate-200">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                {product.enableVariants ? 'Child SKU Variants (Parent Stock is Aggregated)' : 'Default Single SKU Record'}
              </h3>
              <p className="text-[11px] text-slate-500">Each SKU maintains its own barcode, pricing, reorder threshold, and stock ledger balance.</p>
            </div>
            <button onClick={() => setVariantModal(true)} className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Add SKU Variant
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-600">
                <tr>
                  <th className="p-3">Variant Name</th>
                  <th className="p-3">SKU</th>
                  <th className="p-3">Barcode</th>
                  <th className="p-3 text-right">Purchase</th>
                  <th className="p-3 text-right">Selling</th>
                  <th className="p-3 text-right">MRP</th>
                  <th className="p-3 text-right">Reorder</th>
                  <th className="p-3 text-right">Available</th>
                  <th className="p-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {variants.map((v) => {
                  const vt = getVariantStockTotals(db, v.id);
                  return (
                    <tr key={v.id} className="hover:bg-slate-50">
                      <td className="p-3 font-bold text-slate-900">
                        {v.name} {v.isDefault && <span className="ml-1 text-[9px] font-bold uppercase bg-slate-100 text-slate-500 px-1.5 py-0.5 border border-slate-200">Default</span>}
                      </td>
                      <td className="p-3 font-mono font-bold text-blue-700">{v.sku}</td>
                      <td className="p-3 font-mono text-slate-500">{v.barcode || '—'}</td>
                      <td className="p-3 text-right font-mono">{fmtMoney(v.purchasePrice, product.currency)}</td>
                      <td className="p-3 text-right font-mono font-bold text-slate-900">{fmtMoney(v.sellingPrice, product.currency)}</td>
                      <td className="p-3 text-right font-mono text-slate-500">{fmtMoney(v.mrp, product.currency)}</td>
                      <td className="p-3 text-right font-mono text-slate-600">{fmtQty(v.reorderLevel)}</td>
                      <td className="p-3 text-right font-mono font-black text-emerald-700">{product.trackingConfig.trackInventory ? fmtQty(vt.available) : '—'}</td>
                      <td className="p-3 text-center">
                        <span className={`px-2 py-0.5 text-[10px] font-bold uppercase border ${v.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>{v.status}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: STOCK */}
      {tab === 'stock' && (
        <div className="space-y-4">
          {!product.trackingConfig.trackInventory ? (
            <div className="bg-white border border-slate-200 p-10 text-center text-xs text-slate-500">
              Inventory tracking is turned <strong>OFF</strong> for this item. No stock balances are maintained.
            </div>
          ) : (
            warehouseRows.map(({ wh, balances, onHand, reserved, quarantined, available }) => (
              <div key={wh.id} className="bg-white border border-slate-200">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-900">{wh.name} <span className="font-mono text-[10px] text-slate-500 ml-1">({wh.code})</span></p>
                    <p className="text-[10px] text-slate-500">{wh.city}, {wh.state}</p>
                  </div>
                  <div className="flex items-center gap-4 font-mono text-xs">
                    <span>On-Hand: <strong>{fmtQty(onHand)}</strong></span>
                    <span className="text-blue-700">Reserved: <strong>{fmtQty(reserved)}</strong></span>
                    {quarantined > 0 && <span className="text-purple-700">Quarantined: <strong>{fmtQty(quarantined)}</strong></span>}
                    <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5">Available: <strong>{fmtQty(available)} {unit?.code}</strong></span>
                  </div>
                </div>
                {balances.length > 0 && (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="text-[10px] uppercase text-slate-500 border-b border-slate-100">
                      <tr>
                        <th className="px-4 py-2">SKU</th>
                        <th className="px-4 py-2">Variant</th>
                        <th className="px-4 py-2 text-right">On-Hand</th>
                        <th className="px-4 py-2 text-right">Reserved</th>
                        <th className="px-4 py-2 text-right">Quarantined</th>
                        <th className="px-4 py-2 text-right">Usable</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {balances.map((b) => {
                        const vr = db.variants.find((v) => v.id === b.variantId);
                        const avail = Math.max(0, Number(b.onHand) - Number(b.reserved) - Number(b.quarantined));
                        return (
                          <tr key={b.id}>
                            <td className="px-4 py-2.5 font-bold text-blue-700">{vr?.sku}</td>
                            <td className="px-4 py-2.5 font-sans text-slate-700">{vr?.name}</td>
                            <td className="px-4 py-2.5 text-right">{fmtQty(b.onHand)}</td>
                            <td className="px-4 py-2.5 text-right text-blue-700">{fmtQty(b.reserved)}</td>
                            <td className="px-4 py-2.5 text-right text-purple-700">{fmtQty(b.quarantined)}</td>
                            <td className="px-4 py-2.5 text-right font-black text-emerald-700">{fmtQty(avail)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: BATCHES & EXPIRY */}
      {tab === 'batches' && (
        <div className="bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-600">
              <tr>
                <th className="p-3">Batch # / Supplier Ref</th>
                <th className="p-3">SKU</th>
                <th className="p-3">Warehouse</th>
                <th className="p-3">Mfg / Expiry</th>
                <th className="p-3 text-right">Rcvd / Acc / Rej</th>
                <th className="p-3 text-right">Available</th>
                <th className="p-3 text-right">Batch Cost</th>
                <th className="p-3 text-center">Status</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batches.length === 0 ? (
                <tr><td colSpan={9} className="p-8 text-center text-slate-400">No batches recorded yet.</td></tr>
              ) : (
                batches.map((b) => {
                  const vr = db.variants.find((v) => v.id === b.variantId);
                  const wh = db.warehouses.find((w) => w.id === b.warehouseId);
                  const days = daysUntil(b.expiryDate);
                  return (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="p-3">
                        <p className="font-mono font-bold text-slate-900">{b.batchNumber}</p>
                        <p className="text-[10px] text-slate-400">{b.supplierBatchRef || b.grnReference}</p>
                      </td>
                      <td className="p-3 font-mono text-blue-700">{vr?.sku}</td>
                      <td className="p-3 text-slate-600">{wh?.name}</td>
                      <td className="p-3 font-mono text-[11px]">
                        <p>M: {b.manufacturingDate || '—'}</p>
                        <p className={days !== null && days < 0 ? 'text-rose-600 font-bold' : days !== null && days <= 30 ? 'text-amber-600 font-bold' : 'text-slate-600'}>
                          E: {b.expiryDate || '—'} {days !== null && `(${days < 0 ? `${Math.abs(days)}d ago` : `${days}d`})`}
                        </p>
                      </td>
                      <td className="p-3 text-right font-mono text-[11px]">{fmtQty(b.receivedQty)} / <span className="text-emerald-700">{fmtQty(b.acceptedQty)}</span> / <span className="text-rose-600">{fmtQty(b.rejectedQty)}</span></td>
                      <td className="p-3 text-right font-mono font-black text-slate-900">{fmtQty(b.availableQty)}</td>
                      <td className="p-3 text-right font-mono">{fmtMoney(b.batchCost, product.currency)}</td>
                      <td className="p-3 text-center"><BatchStatusPill status={b.status} /></td>
                      <td className="p-3 text-right">
                        {b.status === 'QUARANTINED' ? (
                          <button onClick={() => setQuarantineTarget({ id: b.id, next: 'ACTIVE', batchNumber: b.batchNumber })} className="px-2 py-1 border border-emerald-300 text-emerald-700 text-[10px] font-bold hover:bg-emerald-50">Release</button>
                        ) : b.status !== 'DEPLETED' ? (
                          <button onClick={() => setQuarantineTarget({ id: b.id, next: 'QUARANTINED', batchNumber: b.batchNumber })} className="px-2 py-1 border border-purple-300 text-purple-700 text-[10px] font-bold hover:bg-purple-50">Quarantine</button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: SERIALS */}
      {tab === 'serials' && (
        <div className="bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-600">
              <tr>
                <th className="p-3">Serial Number</th>
                <th className="p-3">Batch</th>
                <th className="p-3">Inward Ref</th>
                <th className="p-3">Outward Ref</th>
                <th className="p-3">Warranty</th>
                <th className="p-3 text-center">Status</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {serials.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-slate-400">No serial numbers registered yet.</td></tr>
              ) : (
                serials.map((s) => {
                  const bat = db.batches.find((b) => b.id === s.batchId);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="p-3 font-mono font-bold text-slate-900">{s.serialNumber}</td>
                      <td className="p-3 font-mono text-slate-500">{bat?.batchNumber || '—'}</td>
                      <td className="p-3 font-mono text-emerald-700">{s.inwardReference}</td>
                      <td className="p-3 font-mono text-blue-700">{s.outwardReference || '—'}</td>
                      <td className="p-3 font-mono text-[11px] text-slate-600">{s.warrantyEndDate ? `Ends ${s.warrantyEndDate}` : 'Not activated'}</td>
                      <td className="p-3 text-center"><SerialStatusPill status={s.status} /></td>
                      <td className="p-3 text-right">
                        <button onClick={() => setSerialTarget(s.id)} className="px-2 py-1 border border-slate-300 text-[10px] font-semibold hover:bg-slate-100">
                          Disposition
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: STOCK LEDGER */}
      {tab === 'ledger' && (
        <div className="bg-white border border-slate-200 overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-600">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Type</th>
                <th className="p-3">SKU / Batch</th>
                <th className="p-3">Warehouse</th>
                <th className="p-3">Source Doc</th>
                <th className="p-3 text-right">In</th>
                <th className="p-3 text-right">Out</th>
                <th className="p-3 text-right">Balance</th>
                <th className="p-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ledger.length === 0 ? (
                <tr><td colSpan={9} className="p-8 text-center text-slate-400">No ledger movements recorded yet.</td></tr>
              ) : (
                ledger.map((l) => {
                  const wh = db.warehouses.find((w) => w.id === l.warehouseId);
                  return (
                    <tr key={l.id} className="hover:bg-slate-50">
                      <td className="p-3 whitespace-nowrap text-slate-600">{new Date(l.transactionDate).toLocaleDateString('en-IN')}</td>
                      <td className="p-3"><span className="px-1.5 py-0.5 text-[9px] font-bold uppercase bg-slate-100 border border-slate-200">{l.transactionType.replace(/_/g, ' ')}</span></td>
                      <td className="p-3 font-mono text-[11px]">{l.skuSnapshot}{l.batchNumber ? ` · ${l.batchNumber}` : ''}</td>
                      <td className="p-3 text-slate-600">{wh?.name}</td>
                      <td className="p-3 font-mono font-bold text-blue-700">{l.sourceDocNumber}</td>
                      <td className="p-3 text-right font-mono font-bold text-emerald-700">{Number(l.quantityIn) > 0 ? `+${fmtQty(l.quantityIn)}` : '—'}</td>
                      <td className="p-3 text-right font-mono font-bold text-rose-700">{Number(l.quantityOut) > 0 ? `-${fmtQty(l.quantityOut)}` : '—'}</td>
                      <td className="p-3 text-right font-mono font-black text-slate-900">{fmtQty(l.balanceAfter)}</td>
                      <td className="p-3 text-slate-500 max-w-[200px] truncate">{l.notes}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: ACTIVITY LOGS */}
      {tab === 'activity' && (
        <div className="bg-white border border-slate-200 p-5 space-y-3">
          {logs.length === 0 ? (
            <p className="text-center text-xs text-slate-400 py-8">No audit logs recorded yet.</p>
          ) : (
            logs.map((log) => (
              <div key={log.id} className="border-l-2 border-blue-600 pl-4 py-2 bg-slate-50/60 border border-slate-100 pr-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase bg-slate-900 text-white">{log.entityType}</span>
                    <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase bg-blue-50 text-blue-700 border border-blue-200">{log.action}</span>
                    <span className="text-xs font-bold text-slate-900">{log.performedBy}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono">{new Date(log.createdAt).toLocaleString('en-IN')}</span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{log.reason}</p>
                {Object.keys(log.changes).length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {Object.entries(log.changes).map(([field, diff]) => (
                      <div key={field} className="text-[10px] font-mono bg-white border border-slate-200 px-2 py-1">
                        <span className="font-bold text-slate-700">{field}:</span>{' '}
                        <span className="text-rose-600 line-through">{String(diff.before ?? 'null')}</span> →{' '}
                        <span className="text-emerald-700 font-bold">{String(diff.after ?? 'null')}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Add Variant Modal */}
      <ModalShell open={variantModal} onClose={() => setVariantModal(false)} title="Add Child SKU Variant" widthClass="max-w-lg">
        <form onSubmit={handleAddVariant} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="font-bold text-slate-700 block mb-1">Variant Name *</label><input required value={vForm.name} onChange={(e) => setVForm({ ...vForm, name: e.target.value })} placeholder="e.g. 2 KG" className="w-full px-2.5 py-2 border border-slate-300" /></div>
            <div><label className="font-bold text-slate-700 block mb-1">Unique SKU *</label><input required value={vForm.sku} onChange={(e) => setVForm({ ...vForm, sku: e.target.value })} placeholder="GIN-2KG" className="w-full px-2.5 py-2 border border-slate-300 font-mono" /></div>
            <div className="col-span-2"><label className="font-bold text-slate-700 block mb-1">Barcode</label><input value={vForm.barcode} onChange={(e) => setVForm({ ...vForm, barcode: e.target.value })} placeholder="Optional unique barcode" className="w-full px-2.5 py-2 border border-slate-300 font-mono" /></div>
            <div><label className="font-bold text-slate-700 block mb-1">Purchase Price</label><input type="number" step="0.01" value={vForm.purchasePrice} onChange={(e) => setVForm({ ...vForm, purchasePrice: e.target.value })} className="w-full px-2.5 py-2 border border-slate-300 font-mono" /></div>
            <div><label className="font-bold text-slate-700 block mb-1">Selling Price</label><input type="number" step="0.01" value={vForm.sellingPrice} onChange={(e) => setVForm({ ...vForm, sellingPrice: e.target.value })} className="w-full px-2.5 py-2 border border-slate-300 font-mono" /></div>
            <div><label className="font-bold text-slate-700 block mb-1">MRP</label><input type="number" step="0.01" value={vForm.mrp} onChange={(e) => setVForm({ ...vForm, mrp: e.target.value })} className="w-full px-2.5 py-2 border border-slate-300 font-mono" /></div>
            <div><label className="font-bold text-slate-700 block mb-1">Reorder Level</label><input type="number" value={vForm.reorderLevel} onChange={(e) => setVForm({ ...vForm, reorderLevel: e.target.value })} className="w-full px-2.5 py-2 border border-slate-300 font-mono" /></div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setVariantModal(false)} className="px-4 py-2 border border-slate-300 text-slate-700 font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 bg-blue-600 text-white font-bold">Add SKU</button>
          </div>
        </form>
      </ModalShell>

      {/* Batch Quarantine Modal */}
      <ModalShell open={Boolean(quarantineTarget)} onClose={() => setQuarantineTarget(null)} title={`${quarantineTarget?.next === 'QUARANTINED' ? 'Quarantine' : 'Release'} Batch ${quarantineTarget?.batchNumber}`} widthClass="max-w-md">
        <div className="space-y-3 text-xs">
          <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 flex gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600" />
            <span>Quarantined stock is immediately excluded from usable stock and blocked from standard dispatch.</span>
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Audit Reason *</label>
            <input value={qReason} onChange={(e) => setQReason(e.target.value)} placeholder="e.g. Moisture inspection hold" className="w-full px-3 py-2 border border-slate-300" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setQuarantineTarget(null)} className="px-4 py-2 border border-slate-300 font-semibold">Cancel</button>
            <button
              onClick={() => {
                if (!quarantineTarget) return;
                updateBatchStatus(quarantineTarget.id, quarantineTarget.next, qReason || 'Status changed');
                setQuarantineTarget(null);
                setQReason('');
                onDbChange(`Batch ${quarantineTarget.batchNumber} updated to ${quarantineTarget.next}.`);
              }}
              className="px-4 py-2 bg-purple-700 text-white font-bold"
            >
              Confirm
            </button>
          </div>
        </div>
      </ModalShell>

      {/* Serial Disposition Modal */}
      <ModalShell open={Boolean(serialTarget)} onClose={() => setSerialTarget(null)} title="Update Serial Inspection Disposition" widthClass="max-w-md">
        <div className="space-y-3 text-xs">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Lifecycle Status</label>
            <select value={serForm.status} onChange={(e) => setSerForm({ ...serForm, status: e.target.value as SerialStatus, disposition: e.target.value })} className="w-full px-3 py-2 border border-slate-300 bg-white">
              <option value="IN_STOCK">IN_STOCK (Restocked)</option>
              <option value="RETURNED">RETURNED</option>
              <option value="DAMAGED">DAMAGED</option>
              <option value="SCRAPPED">SCRAPPED</option>
            </select>
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Inspection Notes</label>
            <textarea rows={2} value={serForm.notes} onChange={(e) => setSerForm({ ...serForm, notes: e.target.value })} className="w-full px-3 py-2 border border-slate-300" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setSerialTarget(null)} className="px-4 py-2 border border-slate-300 font-semibold">Cancel</button>
            <button
              onClick={() => {
                if (!serialTarget) return;
                updateSerialDisposition(serialTarget, serForm.status, serForm.disposition, serForm.notes);
                setSerialTarget(null);
                onDbChange('Serial disposition updated and logged.');
              }}
              className="px-4 py-2 bg-blue-600 text-white font-bold"
            >
              Save Disposition
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
};
