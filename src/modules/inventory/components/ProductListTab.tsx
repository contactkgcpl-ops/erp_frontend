import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  LayoutGrid,
  List,
  Eye,
  Edit3,
  Archive,
  RotateCcw,
  Download,
  Layers,
  FilterX
} from 'lucide-react';
import { InventoryDatabase, Product } from '../types';
import {
  computeProductStockStatus,
  exportCsv,
  fmtMoney,
  fmtQty,
  getProductStockTotals
} from '../inventoryService';
import { ProductThumb, StockStatusPill, TrackingBadges } from './InventoryUI';

export const ProductListTab: React.FC<{
  db: InventoryDatabase;
  onNewProduct: () => void;
  onViewProduct: (id: string) => void;
  onEditProduct: (id: string) => void;
  onArchiveProduct: (p: Product) => void;
  onRestoreProduct: (id: string) => void;
}> = ({ db, onNewProduct, onViewProduct, onEditProduct, onArchiveProduct, onRestoreProduct }) => {
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('ALL');
  const [productTypeId, setProductTypeId] = useState('ALL');
  const [stockStatus, setStockStatus] = useState('ALL');
  const [trackingFilter, setTrackingFilter] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.products
      .filter((p) => (showArchived ? true : !p.isArchived))
      .filter((p) => {
        if (categoryId !== 'ALL' && p.categoryId !== categoryId) return false;
        if (productTypeId !== 'ALL' && p.productTypeId !== productTypeId) return false;
        const st = computeProductStockStatus(db, p);
        if (stockStatus !== 'ALL' && st !== stockStatus) return false;
        if (trackingFilter === 'BATCH' && !p.trackingConfig.batchTracking) return false;
        if (trackingFilter === 'EXPIRY' && !p.trackingConfig.expiryTracking) return false;
        if (trackingFilter === 'SERIAL' && !p.trackingConfig.serialTracking) return false;
        if (trackingFilter === 'VARIANTS' && !p.enableVariants) return false;
        if (trackingFilter === 'NON_STOCK' && p.trackingConfig.trackInventory) return false;
        if (!q) return true;
        const vars = db.variants.filter((v) => v.productId === p.id);
        return (
          p.name.toLowerCase().includes(q) ||
          p.productCode.toLowerCase().includes(q) ||
          p.hsnSacCode.toLowerCase().includes(q) ||
          vars.some((v) => v.sku.toLowerCase().includes(q) || v.barcode.toLowerCase().includes(q))
        );
      })
      .map((p) => {
        const totals = getProductStockTotals(db, p.id);
        const variants = db.variants.filter((v) => v.productId === p.id);
        const category = db.categories.find((c) => c.id === p.categoryId);
        const productType = db.productTypes.find((t) => t.id === p.productTypeId);
        const unit = db.units.find((u) => u.id === p.baseUnitId);
        const brand = db.brands.find((b) => b.id === p.brandId)?.name || p.brandText || '—';
        return {
          product: p,
          totals,
          variants,
          categoryName: category?.name || '—',
          typeName: productType?.name || '—',
          unitCode: unit?.code || 'PCS',
          brandName: brand,
          status: computeProductStockStatus(db, p)
        };
      });
  }, [db, search, categoryId, productTypeId, stockStatus, trackingFilter, showArchived]);

  const handleExport = () => {
    exportCsv(
      'product_master_export.csv',
      rows.map((r) => ({
        'Product Code': r.product.productCode,
        'Product Name': r.product.name,
        Category: r.categoryName,
        Type: r.typeName,
        Brand: r.brandName,
        Unit: r.unitCode,
        'HSN/SAC': r.product.hsnSacCode,
        Variants: r.product.enableVariants ? r.variants.length : 1,
        'Purchase Price': r.product.purchasePrice,
        'Selling Price': r.product.sellingPrice,
        MRP: r.product.mrp,
        'Available Stock': r.product.trackingConfig.trackInventory ? r.totals.available : 'N/A',
        'Stock Status': r.status,
        Status: r.product.isArchived ? 'ARCHIVED' : r.product.status
      }))
    );
  };

  const resetFilters = () => {
    setSearch('');
    setCategoryId('ALL');
    setProductTypeId('ALL');
    setStockStatus('ALL');
    setTrackingFilter('ALL');
    setShowArchived(false);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, product code, SKU, barcode or HSN..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 focus:outline-none focus:border-blue-600 bg-slate-50/40"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="flex border border-slate-300 bg-white">
              <button
                onClick={() => setViewMode('table')}
                className={`p-2 ${viewMode === 'table' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-100'}`}
                title="Table view"
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 ${viewMode === 'grid' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-100'}`}
                title="Card grid view"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              onClick={handleExport}
              className="px-3 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            <button
              onClick={onNewProduct}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Add Product
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="text-xs border border-slate-300 px-2.5 py-1.5 bg-white">
            <option value="ALL">All Categories</option>
            {db.categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select value={productTypeId} onChange={(e) => setProductTypeId(e.target.value)} className="text-xs border border-slate-300 px-2.5 py-1.5 bg-white">
            <option value="ALL">All Product Types</option>
            {db.productTypes.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <select value={stockStatus} onChange={(e) => setStockStatus(e.target.value)} className="text-xs border border-slate-300 px-2.5 py-1.5 bg-white">
            <option value="ALL">All Stock Status</option>
            <option value="IN_STOCK">In Stock</option>
            <option value="LOW_STOCK">Low Stock</option>
            <option value="OUT_OF_STOCK">Out of Stock</option>
            <option value="NON_STOCK">Non-Stock / Service</option>
          </select>
          <select value={trackingFilter} onChange={(e) => setTrackingFilter(e.target.value)} className="text-xs border border-slate-300 px-2.5 py-1.5 bg-white">
            <option value="ALL">All Controls</option>
            <option value="VARIANTS">Has Variants</option>
            <option value="BATCH">Batch Tracked</option>
            <option value="EXPIRY">Expiry Tracked</option>
            <option value="SERIAL">Serial Tracked</option>
            <option value="NON_STOCK">Tracking OFF</option>
          </select>
          <label className="flex items-center gap-1.5 text-xs text-slate-600 px-2 cursor-pointer select-none">
            <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
            Show Archived
          </label>
          <button onClick={resetFilters} className="ml-auto text-[11px] text-slate-500 hover:text-slate-900 flex items-center gap-1">
            <FilterX className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* Count bar */}
      <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
        <span>Showing <strong className="text-slate-900">{rows.length}</strong> product master records</span>
        <span>Click any row to open full Product Detail tabs</span>
      </div>

      {viewMode === 'table' ? (
        <div className="bg-white border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                  <th className="p-3">Product</th>
                  <th className="p-3">Type & Category</th>
                  <th className="p-3">SKU / Variants</th>
                  <th className="p-3">Controls</th>
                  <th className="p-3 text-right">Purchase / Selling</th>
                  <th className="p-3 text-right">Available Stock</th>
                  <th className="p-3 text-center">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-10 text-center text-slate-400">
                      No products match the active filters.
                    </td>
                  </tr>
                ) : (
                  rows.map(({ product: p, totals, variants, categoryName, typeName, unitCode, status }) => (
                    <tr
                      key={p.id}
                      onClick={() => onViewProduct(p.id)}
                      className={`cursor-pointer transition-colors ${p.isArchived ? 'bg-slate-50/70 opacity-75 hover:opacity-100' : 'hover:bg-blue-50/30'}`}
                    >
                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          <ProductThumb name={p.name} imageUrl={p.imageUrl} size="sm" />
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate max-w-[240px]">{p.name}</p>
                            <div className="flex items-center gap-2 text-[10px] text-slate-500 font-mono mt-0.5">
                              <span>{p.productCode}</span>
                              {p.hsnSacCode && <span>· HSN {p.hsnSacCode}</span>}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3">
                        <p className="font-semibold text-slate-800">{typeName}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">{categoryName}</p>
                      </td>
                      <td className="p-3">
                        {p.enableVariants ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                            <Layers className="w-3 h-3" /> {variants.length} SKUs
                          </span>
                        ) : (
                          <span className="font-mono text-[11px] text-slate-600">{variants[0]?.sku || 'DEFAULT'}</span>
                        )}
                      </td>
                      <td className="p-3">
                        <TrackingBadges config={p.trackingConfig} compact />
                      </td>
                      <td className="p-3 text-right font-mono tabular-nums">
                        <p className="font-bold text-slate-900">{fmtMoney(p.sellingPrice, p.currency)}</p>
                        <p className="text-[10px] text-slate-400">Buy: {fmtMoney(p.purchasePrice, p.currency)}</p>
                      </td>
                      <td className="p-3 text-right font-mono tabular-nums">
                        {p.trackingConfig.trackInventory ? (
                          <>
                            <p className="font-black text-slate-900">
                              {fmtQty(totals.available)} <span className="text-[10px] font-medium text-slate-500">{unitCode}</span>
                            </p>
                            {Number(totals.reserved) > 0 && (
                              <p className="text-[10px] text-blue-600">{fmtQty(totals.reserved)} reserved</p>
                            )}
                          </>
                        ) : (
                          <span className="text-slate-400 text-[11px]">Non-stock</span>
                        )}
                      </td>
                      <td className="p-3 text-center">
                        <div className="flex flex-col items-center gap-1">
                          {p.isArchived ? (
                            <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-slate-200 text-slate-700 border border-slate-300">
                              Archived
                            </span>
                          ) : (
                            <StockStatusPill status={status} />
                          )}
                        </div>
                      </td>
                      <td className="p-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <button onClick={() => onViewProduct(p.id)} className="p-1.5 border border-slate-200 hover:border-blue-400 hover:text-blue-600 bg-white" title="View details">
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => onEditProduct(p.id)} className="p-1.5 border border-slate-200 hover:border-blue-400 hover:text-blue-600 bg-white" title="Edit product">
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {p.isArchived ? (
                            <button onClick={() => onRestoreProduct(p.id)} className="p-1.5 border border-emerald-200 text-emerald-700 hover:bg-emerald-50 bg-white" title="Restore">
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <button onClick={() => onArchiveProduct(p)} className="p-1.5 border border-slate-200 hover:border-amber-400 hover:text-amber-700 bg-white" title="Archive">
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {rows.map(({ product: p, totals, variants, categoryName, typeName, unitCode, status }) => (
            <div
              key={p.id}
              onClick={() => onViewProduct(p.id)}
              className={`bg-white border border-slate-200 hover:border-blue-500 hover:shadow-sm transition-all cursor-pointer flex flex-col ${
                p.isArchived ? 'opacity-75' : ''
              }`}
            >
              <div className="p-4 flex items-start gap-3 border-b border-slate-100">
                <ProductThumb name={p.name} imageUrl={p.imageUrl} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-mono text-slate-400">{p.productCode}</p>
                  <h4 className="text-sm font-bold text-slate-900 leading-snug truncate">{p.name}</h4>
                  <p className="text-[10px] text-slate-500 truncate mt-0.5">{typeName} · {categoryName}</p>
                </div>
              </div>
              <div className="p-4 space-y-3 flex-1">
                <TrackingBadges config={p.trackingConfig} />
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Selling Price</p>
                    <p className="text-sm font-black font-mono text-slate-900">{fmtMoney(p.sellingPrice, p.currency)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Available</p>
                    <p className="text-sm font-black font-mono text-slate-900">
                      {p.trackingConfig.trackInventory ? `${fmtQty(totals.available)} ${unitCode}` : 'N/A'}
                    </p>
                  </div>
                </div>
              </div>
              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-500">
                  {p.enableVariants ? `${variants.length} Variants` : variants[0]?.sku || '1 SKU'}
                </span>
                {p.isArchived ? (
                  <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase bg-slate-200 text-slate-700">Archived</span>
                ) : (
                  <StockStatusPill status={status} />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
