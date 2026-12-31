import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Save,
  Upload,
  Sparkles,
  Plus,
  Trash2,
  AlertTriangle,
  Info,
  CheckCircle2,
  Layers,
  CalendarClock,
  Hash,
  BellRing,
  ShieldCheck,
  Boxes,
  Lock,
  Wand2,
  X
} from 'lucide-react';
import { readAndOptimizeLogoFile } from '../../../utils/imageUpload';
import {
  InventoryDatabase,
  Product,
  ProductTrackingConfig,
  ProductVariant,
  VariantOption
} from '../types';
import {
  checkUniqueness,
  createProduct,
  fmtMoney,
  getNextProductCode,
  updateProduct,
  updateTrackingConfig
} from '../inventoryService';
import { ProductThumb, SectionCard, ToggleSwitch } from './InventoryUI';

type VariantDraft = Omit<ProductVariant, 'id' | 'productId' | 'hasPostedTransactions' | 'isDefault'>;

const EMPTY_TRACKING: ProductTrackingConfig = {
  trackInventory: true,
  batchTracking: false,
  expiryTracking: false,
  defaultShelfLifeDays: 180,
  nearExpiryWarningDays: 30,
  blockExpiredDispatch: true,
  serialTracking: false,
  lowStockAlert: false,
  reorderLevel: '25.000',
  reorderQuantity: '100.000',
  reorderUnitId: 'uom_pcs',
  alertRecipientNames: ['Warehouse Manager'],
  warrantyTracking: false,
  defaultWarrantyDuration: 12,
  warrantyDurationUnit: 'MONTHS',
  warrantyStartRule: 'ON_DISPATCH'
};

export const ProductFormView: React.FC<{
  db: InventoryDatabase;
  editingProduct?: Product | null;
  onCancel: () => void;
  onSaved: (productId: string, message: string, warning?: string) => void;
}> = ({ db, editingProduct, onCancel, onSaved }) => {
  const isEdit = Boolean(editingProduct);
  const existingDefaultVar = editingProduct
    ? db.variants.find((v) => v.productId === editingProduct.id && v.isDefault)
    : undefined;

  const [name, setName] = useState(editingProduct?.name || '');
  const [productCode, setProductCode] = useState(
    editingProduct?.productCode || (db.settings.productCodeMode === 'AUTO' ? getNextProductCode(db) : '')
  );
  const [imageUrl, setImageUrl] = useState<string | null>(editingProduct?.imageUrl || null);
  const [categoryId, setCategoryId] = useState(editingProduct?.categoryId || db.categories[0]?.id || '');
  const [brandId, setBrandId] = useState<string>(editingProduct?.brandId || '');
  const [brandText, setBrandText] = useState(editingProduct?.brandText || '');
  const [description, setDescription] = useState(editingProduct?.description || '');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>(
    editingProduct?.status || db.settings.defaultProductStatus
  );

  const [productTypeId, setProductTypeId] = useState(
    editingProduct?.productTypeId || db.productTypes[1]?.id || db.productTypes[0]?.id || ''
  );
  const [baseUnitId, setBaseUnitId] = useState(editingProduct?.baseUnitId || db.units[0]?.id || '');
  const [hsnSacCode, setHsnSacCode] = useState(editingProduct?.hsnSacCode || '');
  const [taxRateId, setTaxRateId] = useState(editingProduct?.taxRateId || db.taxRates[1]?.id || db.taxRates[0]?.id || '');

  const [purchasePrice, setPurchasePrice] = useState(editingProduct?.purchasePrice || '0.00');
  const [sellingPrice, setSellingPrice] = useState(editingProduct?.sellingPrice || '0.00');
  const [mrp, setMrp] = useState(editingProduct?.mrp || '0.00');
  const [minSellingPrice, setMinSellingPrice] = useState(editingProduct?.minSellingPrice || '0.00');
  const [currency, setCurrency] = useState(editingProduct?.currency || db.settings.defaultCurrency);

  const [defaultSku, setDefaultSku] = useState(existingDefaultVar?.sku || '');
  const [defaultBarcode, setDefaultBarcode] = useState(existingDefaultVar?.barcode || '');

  const [enableVariants, setEnableVariants] = useState(editingProduct?.enableVariants || false);
  const [variantOptions, setVariantOptions] = useState<VariantOption[]>(
    editingProduct?.variantOptions?.length
      ? editingProduct.variantOptions
      : [{ name: 'Pack Size', values: ['100 GM', '250 GM', '500 GM', '1 KG'] }]
  );
  const [newOptionName, setNewOptionName] = useState('');
  const [optionValueInputs, setOptionValueInputs] = useState<Record<number, string>>({});
  const [variants, setVariants] = useState<VariantDraft[]>([]);

  const [tracking, setTracking] = useState<ProductTrackingConfig>(
    editingProduct?.trackingConfig
      ? { ...editingProduct.trackingConfig }
      : {
          ...EMPTY_TRACKING,
          nearExpiryWarningDays: db.settings.nearExpiryWarningDays,
          blockExpiredDispatch: !db.settings.allowDispatchExpiredStock,
          reorderUnitId: db.units[0]?.id || 'uom_pcs'
        }
  );
  const [trackingReason, setTrackingReason] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasBatches = editingProduct ? db.batches.some((b) => b.productId === editingProduct.id) : false;
  const hasExpiryBatches = editingProduct
    ? db.batches.some((b) => b.productId === editingProduct.id && b.expiryDate)
    : false;
  const hasSerials = editingProduct ? db.serials.some((s) => s.productId === editingProduct.id) : false;

  useEffect(() => {
    if (tracking.reorderUnitId !== baseUnitId && !isEdit) {
      setTracking((t) => ({ ...t, reorderUnitId: baseUnitId }));
    }
  }, [baseUnitId, isEdit, tracking.reorderUnitId]);

  const codeCheck = useMemo(
    () => checkUniqueness(db, 'productCode', productCode, editingProduct?.id, categoryId),
    [db, productCode, editingProduct?.id, categoryId]
  );

  const selectedTax = db.taxRates.find((t) => t.id === taxRateId);
  const selectedType = db.productTypes.find((t) => t.id === productTypeId);
  const selectedUnit = db.units.find((u) => u.id === baseUnitId);

  const marginInfo = useMemo(() => {
    const buy = Number(purchasePrice || 0);
    const sell = Number(sellingPrice || 0);
    const profit = sell - buy;
    const pct = sell > 0 ? (profit / sell) * 100 : 0;
    return { profit, pct };
  }, [purchasePrice, sellingPrice]);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const optimized = await readAndOptimizeLogoFile(file);
      setImageUrl(optimized);
    } catch (err: any) {
      setError(err?.message || 'Failed to load image');
    }
  };

  const handleProductTypeSelect = (typeId: string) => {
    setProductTypeId(typeId);
    const pt = db.productTypes.find((t) => t.id === typeId);
    if (pt && !isEdit && !pt.defaultTrackInventory) {
      setTracking((t) => ({
        ...t,
        trackInventory: false,
        batchTracking: false,
        expiryTracking: false,
        serialTracking: false,
        lowStockAlert: false
      }));
      setNotice(`"${pt.name}" defaults to non-stock (Inventory Tracking OFF). You can toggle it manually if needed.`);
    } else if (pt && !isEdit && pt.defaultTrackInventory && !tracking.trackInventory) {
      setTracking((t) => ({ ...t, trackInventory: true }));
      setNotice(null);
    }
  };

  const handleTrackingToggle = (key: keyof ProductTrackingConfig, next: boolean) => {
    setError(null);
    setNotice(null);
    if (key === 'trackInventory') {
      if (!next) {
        setTracking((t) => ({
          ...t,
          trackInventory: false,
          batchTracking: false,
          expiryTracking: false,
          serialTracking: false,
          lowStockAlert: false
        }));
        setNotice('Inventory Tracking OFF disables stock balances, inward/outward posting, and low-stock alerts.');
      } else {
        setTracking((t) => ({ ...t, trackInventory: true }));
      }
      return;
    }
    if (key === 'expiryTracking' && next && !tracking.batchTracking) {
      if (db.settings.autoEnableBatchOnExpiry) {
        setTracking((t) => ({ ...t, batchTracking: true, expiryTracking: true }));
        setNotice('Batch Tracking was automatically enabled because Expiry Tracking requires batch-level dates.');
      } else {
        setError('Enable Batch Tracking first before turning on Expiry Tracking.');
      }
      return;
    }
    if (key === 'batchTracking' && !next && tracking.expiryTracking) {
      setError('Turn off Expiry Tracking before disabling Batch Tracking.');
      return;
    }
    setTracking((t) => ({ ...t, [key]: next }));
  };

  const addOptionValue = (idx: number) => {
    const raw = (optionValueInputs[idx] || '').trim();
    if (!raw) return;
    setVariantOptions((prev) =>
      prev.map((opt, i) =>
        i === idx && !opt.values.includes(raw) ? { ...opt, values: [...opt.values, raw] } : opt
      )
    );
    setOptionValueInputs((prev) => ({ ...prev, [idx]: '' }));
  };

  const removeOptionValue = (idx: number, val: string) => {
    setVariantOptions((prev) =>
      prev.map((opt, i) => (i === idx ? { ...opt, values: opt.values.filter((v) => v !== val) } : opt))
    );
  };

  const generateCombinations = () => {
    const validOpts = variantOptions.filter((o) => o.name.trim() && o.values.length > 0);
    if (!validOpts.length) {
      setError('Define at least one variant option with values (e.g. Pack Size: 100 GM, 250 GM).');
      return;
    }
    const combos: Array<Record<string, string>> = validOpts.reduce<Array<Record<string, string>>>(
      (acc, opt) =>
        acc.flatMap((combo) =>
          opt.values.map((val) => ({ ...combo, [opt.name]: val }))
        ),
      [{}]
    );
    const prefix = (name.trim().slice(0, 3) || 'SKU').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const generated: VariantDraft[] = combos.map((attrs) => {
      const label = Object.values(attrs).join(' / ');
      const suffix = Object.values(attrs)
        .map((v) => v.toUpperCase().replace(/[^A-Z0-9]+/g, ''))
        .join('-');
      return {
        name: label,
        sku: `${prefix}-${suffix}`,
        barcode: '',
        attributes: attrs,
        purchasePrice: purchasePrice || '0.00',
        sellingPrice: sellingPrice || '0.00',
        mrp: mrp || '0.00',
        minSellingPrice: minSellingPrice || '0.00',
        reorderLevel: tracking.reorderLevel || '20.000',
        reorderQuantity: tracking.reorderQuantity || '100.000',
        status: 'ACTIVE'
      };
    });
    setVariants(generated);
    setError(null);
    setNotice(`Generated ${generated.length} SKU combinations. Review prices and barcodes before saving.`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (isEdit && editingProduct) {
        updateProduct(editingProduct.id, {
          name,
          productCode,
          imageUrl,
          categoryId,
          brandId: db.settings.brandInputMode === 'MASTER' ? brandId || null : null,
          brandText: db.settings.brandInputMode === 'TEXT' ? brandText : '',
          description,
          status,
          productTypeId,
          baseUnitId,
          hsnSacCode,
          taxRateId,
          purchasePrice,
          sellingPrice,
          mrp,
          minSellingPrice,
          currency
        });
        const trackRes = updateTrackingConfig(
          editingProduct.id,
          tracking,
          trackingReason || 'Updated via Product Edit form'
        );
        onSaved(editingProduct.id, 'Product master updated and audited.', trackRes.warnings[0]);
      } else {
        const res = createProduct({
          name,
          productCode,
          imageUrl,
          categoryId,
          brandId: db.settings.brandInputMode === 'MASTER' ? brandId || null : null,
          brandText: db.settings.brandInputMode === 'TEXT' ? brandText : '',
          description,
          status,
          productTypeId,
          baseUnitId,
          hsnSacCode,
          taxRateId,
          purchasePrice,
          sellingPrice,
          mrp,
          minSellingPrice,
          currency,
          defaultSku,
          defaultBarcode,
          enableVariants,
          variantOptions,
          variants,
          trackingConfig: tracking
        });
        onSaved(res.product.id, `Product "${res.product.name}" created with ${enableVariants ? variants.length + ' SKUs' : '1 default SKU'}.`, res.warnings[0]);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to save product.');
    }
  };

  const readiness = [
    { label: 'Product name entered', ok: Boolean(name.trim()) },
    { label: 'Unique product code', ok: Boolean(productCode.trim()) && codeCheck.isUnique },
    { label: 'Category & type selected', ok: Boolean(categoryId && productTypeId) },
    { label: 'Base unit configured', ok: Boolean(baseUnitId) },
    { label: 'HSN/SAC rule satisfied', ok: !db.settings.hsnRequired || Boolean(hsnSacCode.trim()) },
    { label: enableVariants ? `${variants.length} variant SKU(s) ready` : 'Default SKU ready', ok: !enableVariants || isEdit || variants.length > 0 }
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-5 pb-16">
      {/* Sticky Top Action Header */}
      <div className="bg-white border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 sticky top-16 z-20 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="p-2 border border-slate-200 hover:bg-slate-100 text-slate-600"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-sm font-black text-slate-900 tracking-tight">
              {isEdit ? `Edit Product — ${editingProduct?.name}` : 'Create New Product Master'}
            </h2>
            <p className="text-[11px] text-slate-500">
              Standardized ERP product creation · Stock quantities are posted via Opening Stock / GRN transactions only.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onCancel} className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700">
            Cancel
          </button>
          <button type="submit" className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5">
            <Save className="w-3.5 h-3.5" /> {isEdit ? 'Save Changes' : 'Create Product'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-300 text-rose-800 text-xs font-medium flex items-center justify-between gap-2">
          <span className="flex items-center gap-2"><AlertTriangle className="w-4 h-4 shrink-0" /> {error}</span>
          <button type="button" onClick={() => setError(null)}><X className="w-4 h-4" /></button>
        </div>
      )}
      {notice && (
        <div className="p-3.5 bg-blue-50 border border-blue-200 text-blue-900 text-xs font-medium flex items-center justify-between gap-2">
          <span className="flex items-center gap-2"><Info className="w-4 h-4 shrink-0 text-blue-600" /> {notice}</span>
          <button type="button" onClick={() => setNotice(null)}><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* MAIN FORM */}
        <div className="lg:col-span-8 space-y-5">
          {/* 1. BASIC DETAILS */}
          <SectionCard step="01" title="Basic Product Details" subtitle="Identity, image, category, brand & active status" id="sec-basic">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-3 flex flex-col items-center justify-center border border-dashed border-slate-300 bg-slate-50/70 p-4 text-center">
                <ProductThumb name={name || 'New Product'} imageUrl={imageUrl} size="lg" />
                <label className="mt-3 px-3 py-1.5 bg-white border border-slate-300 hover:border-blue-500 text-[11px] font-semibold text-slate-700 cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-3 h-3" /> {imageUrl ? 'Replace' : 'Upload Image'}
                  <input type="file" accept="image/*" className="hidden" onChange={handleImagePick} />
                </label>
                {imageUrl && (
                  <button type="button" onClick={() => setImageUrl(null)} className="text-[10px] text-rose-600 hover:underline mt-1">
                    Remove
                  </button>
                )}
              </div>

              <div className="md:col-span-9 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Product Name <span className="text-rose-500">*</span></label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Ginger Powder, Pulverizer Machine 5HP"
                    className="w-full px-3 py-2 border border-slate-300 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-700">Product Code</label>
                    {!isEdit && (
                      <button
                        type="button"
                        onClick={() => setProductCode(getNextProductCode(db))}
                        className="text-[10px] font-semibold text-blue-600 hover:underline flex items-center gap-1"
                      >
                        <Sparkles className="w-2.5 h-2.5" /> Auto-generate
                      </button>
                    )}
                  </div>
                  <input
                    value={productCode}
                    onChange={(e) => setProductCode(e.target.value)}
                    placeholder="PRD-00009"
                    className={`w-full px-3 py-2 border font-mono focus:outline-none ${!codeCheck.isUnique ? 'border-rose-500 bg-rose-50/40' : 'border-slate-300 focus:border-blue-600'}`}
                  />
                  {!codeCheck.isUnique && (
                    <p className="text-[10px] text-rose-600 mt-1">Already used by "{codeCheck.conflictLabel}"</p>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status</label>
                  <div className="grid grid-cols-2 border border-slate-300">
                    {(['ACTIVE', 'INACTIVE'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatus(st)}
                        className={`py-2 text-[11px] font-bold transition-colors ${
                          status === st
                            ? st === 'ACTIVE'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-800 text-white'
                            : 'bg-white text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category <span className="text-rose-500">*</span></label>
                  <select required value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 bg-white focus:outline-none focus:border-blue-600">
                    <option value="">Select category...</option>
                    {db.categories.filter((c) => c.status === 'ACTIVE').map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Brand <span className="text-slate-400 font-normal">(optional)</span></label>
                  {db.settings.brandInputMode === 'MASTER' ? (
                    <select value={brandId} onChange={(e) => setBrandId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 bg-white focus:outline-none focus:border-blue-600">
                      <option value="">No brand / Generic</option>
                      {db.brands.filter((b) => b.status === 'ACTIVE').map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  ) : (
                    <input value={brandText} onChange={(e) => setBrandText(e.target.value)} placeholder="Enter brand name" className="w-full px-3 py-2 border border-slate-300 focus:outline-none focus:border-blue-600" />
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Concise item specification, grade, application notes..."
                    className="w-full px-3 py-2 border border-slate-300 focus:outline-none focus:border-blue-600 resize-none"
                  />
                </div>
              </div>
            </div>
          </SectionCard>

          {/* 2. CLASSIFICATION */}
          <SectionCard step="02" title="Product Classification & Tax" subtitle="Select a standard type — controls remain configurable regardless of type" id="sec-class">
            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-2">Product Type <span className="text-rose-500">*</span></label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {db.productTypes.filter((t) => t.status === 'ACTIVE').map((pt) => {
                    const active = productTypeId === pt.id;
                    return (
                      <button
                        key={pt.id}
                        type="button"
                        onClick={() => handleProductTypeSelect(pt.id)}
                        className={`p-2.5 text-left border transition-all ${
                          active
                            ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                            : 'border-slate-200 bg-white hover:border-slate-400'
                        }`}
                      >
                        <p className={`text-[11px] font-bold ${active ? 'text-blue-900' : 'text-slate-800'}`}>{pt.name}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">{pt.defaultTrackInventory ? 'Stock item' : 'Non-stock'}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2 border-t border-slate-100">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Base Unit of Measurement <span className="text-rose-500">*</span></label>
                  <select required value={baseUnitId} onChange={(e) => setBaseUnitId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 bg-white focus:outline-none focus:border-blue-600">
                    {db.units.filter((u) => u.status === 'ACTIVE').map((u) => (
                      <option key={u.id} value={u.id}>{u.code} — {u.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    HSN / SAC Code {db.settings.hsnRequired && <span className="text-rose-500">*</span>}
                  </label>
                  <input
                    required={db.settings.hsnRequired}
                    value={hsnSacCode}
                    onChange={(e) => setHsnSacCode(e.target.value)}
                    placeholder={selectedType?.code === 'SERVICE' ? 'e.g. 998717 (SAC)' : 'e.g. 09101210 (HSN)'}
                    className="w-full px-3 py-2 border border-slate-300 font-mono focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">GST Rate</label>
                  <select value={taxRateId} onChange={(e) => setTaxRateId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 bg-white focus:outline-none focus:border-blue-600">
                    {db.taxRates.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                  {selectedTax && (
                    <p className="text-[10px] text-slate-400 mt-1 font-mono">
                      CGST {selectedTax.cgst}% · SGST {selectedTax.sgst}% · IGST {selectedTax.igst}%
                    </p>
                  )}
                </div>
              </div>
            </div>
          </SectionCard>

          {/* 3. PRICING */}
          <SectionCard step="03" title="Pricing Details" subtitle="Reference defaults — actual receipt costs belong to GRN transactions" id="sec-pricing">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Currency</label>
                <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 bg-white font-mono">
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Purchase Price</label>
                <input type="number" step="0.01" min="0" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 font-mono text-right" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Selling Price</label>
                <input type="number" step="0.01" min="0" value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 font-mono text-right" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">MRP</label>
                <input type="number" step="0.01" min="0" value={mrp} onChange={(e) => setMrp(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 font-mono text-right" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Min Selling Price</label>
                <input type="number" step="0.01" min="0" value={minSellingPrice} onChange={(e) => setMinSellingPrice(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 font-mono text-right" />
              </div>
            </div>
            <div className="mt-3 p-2.5 bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-600">
                Gross Reference Margin:{' '}
                <strong className={`font-mono ${marginInfo.profit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {fmtMoney(marginInfo.profit, currency)} ({marginInfo.pct.toFixed(1)}%)
                </strong>
              </span>
              <span className="text-slate-400">Override below Min Selling Price requires permission.</span>
            </div>
          </SectionCard>

          {/* 4. VARIANTS */}
          <SectionCard
            step="04"
            title="Product Variants & SKUs"
            subtitle="OFF = single default SKU · ON = child SKUs with unique barcode, pricing & stock"
            id="sec-variants"
            right={
              !isEdit && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-600">Enable Variants</span>
                  <ToggleSwitch checked={enableVariants} onChange={setEnableVariants} />
                </div>
              )
            }
          >
            {isEdit ? (
              <div className="p-3.5 bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center justify-between gap-3">
                <span>
                  {editingProduct?.enableVariants
                    ? `This product has ${db.variants.filter((v) => v.productId === editingProduct.id).length} child SKU variants. Manage SKUs, barcodes & pricing inside the Variants tab on the Product Detail page.`
                    : `Single default SKU: ${existingDefaultVar?.sku || '—'}. Toggling variants after creation uses a controlled migration workflow.`}
                </span>
              </div>
            ) : !enableVariants ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Default SKU <span className="text-slate-400 font-normal">(auto if blank)</span></label>
                  <input value={defaultSku} onChange={(e) => setDefaultSku(e.target.value)} placeholder={`${productCode || 'PRD'}-SKU`} className="w-full px-3 py-2 border border-slate-300 font-mono" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Barcode</label>
                  <input value={defaultBarcode} onChange={(e) => setDefaultBarcode(e.target.value)} placeholder="EAN-13 / UPC barcode" className="w-full px-3 py-2 border border-slate-300 font-mono" />
                </div>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                {/* Option builder */}
                <div className="space-y-2.5">
                  {variantOptions.map((opt, idx) => (
                    <div key={idx} className="p-3 bg-slate-50 border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800">{opt.name}</span>
                        <button type="button" onClick={() => setVariantOptions((prev) => prev.filter((_, i) => i !== idx))} className="text-slate-400 hover:text-rose-600">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 items-center">
                        {opt.values.map((val) => (
                          <span key={val} className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-slate-300 text-[11px] font-semibold">
                            {val}
                            <button type="button" onClick={() => removeOptionValue(idx, val)} className="text-slate-400 hover:text-rose-600">
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        ))}
                        <div className="inline-flex items-center">
                          <input
                            value={optionValueInputs[idx] || ''}
                            onChange={(e) => setOptionValueInputs((p) => ({ ...p, [idx]: e.target.value }))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                addOptionValue(idx);
                              }
                            }}
                            placeholder="Add value + Enter"
                            className="px-2 py-1 border border-slate-300 text-[11px] w-32 bg-white"
                          />
                          <button type="button" onClick={() => addOptionValue(idx)} className="px-2 py-1 bg-slate-800 text-white text-[11px]">+</button>
                        </div>
                      </div>
                    </div>
                  ))}
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={newOptionName}
                      onChange={(e) => setNewOptionName(e.target.value)}
                      placeholder="New option (e.g. Colour, Model, Capacity)"
                      className="px-3 py-1.5 border border-slate-300 text-xs flex-1 min-w-[200px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newOptionName.trim()) return;
                        setVariantOptions((p) => [...p, { name: newOptionName.trim(), values: [] }]);
                        setNewOptionName('');
                      }}
                      className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 font-semibold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Option
                    </button>
                    <button
                      type="button"
                      onClick={generateCombinations}
                      className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold inline-flex items-center gap-1.5"
                    >
                      <Wand2 className="w-3.5 h-3.5" /> Generate SKU Combinations
                    </button>
                  </div>
                </div>

                {/* Generated Variant Table */}
                {variants.length > 0 && (
                  <div className="border border-slate-200 overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead className="bg-slate-100 border-b border-slate-200 uppercase text-[10px] text-slate-600">
                        <tr>
                          <th className="p-2">Variant</th>
                          <th className="p-2">SKU *</th>
                          <th className="p-2">Barcode</th>
                          <th className="p-2 text-right">Purchase</th>
                          <th className="p-2 text-right">Selling</th>
                          <th className="p-2 text-right">MRP</th>
                          <th className="p-2 text-right">Reorder</th>
                          <th className="p-2"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {variants.map((v, idx) => (
                          <tr key={idx}>
                            <td className="p-2 font-bold text-slate-800 whitespace-nowrap">{v.name}</td>
                            <td className="p-2"><input value={v.sku} onChange={(e) => setVariants((p) => p.map((x, i) => (i === idx ? { ...x, sku: e.target.value } : x)))} className="w-28 px-1.5 py-1 border border-slate-300 font-mono" /></td>
                            <td className="p-2"><input value={v.barcode} onChange={(e) => setVariants((p) => p.map((x, i) => (i === idx ? { ...x, barcode: e.target.value } : x)))} placeholder="Optional" className="w-28 px-1.5 py-1 border border-slate-300 font-mono" /></td>
                            <td className="p-2"><input type="number" step="0.01" value={v.purchasePrice} onChange={(e) => setVariants((p) => p.map((x, i) => (i === idx ? { ...x, purchasePrice: e.target.value } : x)))} className="w-20 px-1.5 py-1 border border-slate-300 font-mono text-right" /></td>
                            <td className="p-2"><input type="number" step="0.01" value={v.sellingPrice} onChange={(e) => setVariants((p) => p.map((x, i) => (i === idx ? { ...x, sellingPrice: e.target.value } : x)))} className="w-20 px-1.5 py-1 border border-slate-300 font-mono text-right" /></td>
                            <td className="p-2"><input type="number" step="0.01" value={v.mrp} onChange={(e) => setVariants((p) => p.map((x, i) => (i === idx ? { ...x, mrp: e.target.value } : x)))} className="w-20 px-1.5 py-1 border border-slate-300 font-mono text-right" /></td>
                            <td className="p-2"><input type="number" step="1" value={v.reorderLevel} onChange={(e) => setVariants((p) => p.map((x, i) => (i === idx ? { ...x, reorderLevel: e.target.value } : x)))} className="w-16 px-1.5 py-1 border border-slate-300 font-mono text-right" /></td>
                            <td className="p-2 text-right">
                              <button type="button" onClick={() => setVariants((p) => p.filter((_, i) => i !== idx))} className="text-slate-400 hover:text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </SectionCard>

          {/* 5. INVENTORY TRACKING CONFIGURATION */}
          <SectionCard step="05" title="Inventory Tracking Configuration" subtitle="Independent control switches — changes are strictly audited with before/after values" id="sec-tracking">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {/* Track Inventory */}
              <div className={`p-3.5 border transition-colors ${tracking.trackInventory ? 'border-blue-300 bg-blue-50/30' : 'border-slate-200 bg-slate-50'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Boxes className="w-4 h-4 text-blue-600" />
                    <span className="font-bold text-slate-900">Track Inventory</span>
                  </div>
                  <ToggleSwitch size="sm" checked={tracking.trackInventory} onChange={(n) => handleTrackingToggle('trackInventory', n)} />
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">Maintain stock balances & allow inward/outward movements. Turn OFF for services/non-stock items.</p>
              </div>

              {/* Batch Tracking */}
              <div className={`p-3.5 border transition-colors ${tracking.batchTracking ? 'border-blue-300 bg-blue-50/30' : 'border-slate-200 bg-white'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-indigo-600" />
                    <span className="font-bold text-slate-900">Batch Tracking</span>
                    {hasBatches && <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1"><Lock className="w-2.5 h-2.5" /> Locked</span>}
                  </div>
                  <ToggleSwitch size="sm" checked={tracking.batchTracking} disabled={!tracking.trackInventory || (hasBatches && tracking.batchTracking)} onChange={(n) => handleTrackingToggle('batchTracking', n)} />
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">Capture batch/lot numbers on inward and track accepted, rejected, issued & available quantities.</p>
              </div>

              {/* Expiry Tracking */}
              <div className={`p-3.5 border transition-colors ${tracking.expiryTracking ? 'border-amber-300 bg-amber-50/30' : 'border-slate-200 bg-white'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-amber-600" />
                    <span className="font-bold text-slate-900">Expiry Tracking</span>
                    {hasExpiryBatches && <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1"><Lock className="w-2.5 h-2.5" /> Locked</span>}
                  </div>
                  <ToggleSwitch size="sm" checked={tracking.expiryTracking} disabled={!tracking.trackInventory || (hasExpiryBatches && tracking.expiryTracking)} onChange={(n) => handleTrackingToggle('expiryTracking', n)} />
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">Requires Batch Tracking. Mfg & expiry dates are captured per batch receipt, never one universal date.</p>
                {tracking.expiryTracking && (
                  <div className="grid grid-cols-2 gap-2 mt-3 pt-2.5 border-t border-amber-200/70">
                    <div>
                      <label className="text-[10px] font-bold text-slate-600">Default Shelf Life (days)</label>
                      <input type="number" value={tracking.defaultShelfLifeDays ?? ''} onChange={(e) => setTracking((t) => ({ ...t, defaultShelfLifeDays: Number(e.target.value) || null }))} className="w-full px-2 py-1 border border-slate-300 bg-white font-mono mt-0.5" />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-600">Near-Expiry Warning (days)</label>
                      <input type="number" value={tracking.nearExpiryWarningDays ?? ''} onChange={(e) => setTracking((t) => ({ ...t, nearExpiryWarningDays: Number(e.target.value) || null }))} className="w-full px-2 py-1 border border-slate-300 bg-white font-mono mt-0.5" />
                    </div>
                  </div>
                )}
              </div>

              {/* Serial Tracking */}
              <div className={`p-3.5 border transition-colors ${tracking.serialTracking ? 'border-indigo-300 bg-indigo-50/30' : 'border-slate-200 bg-white'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Hash className="w-4 h-4 text-indigo-600" />
                    <span className="font-bold text-slate-900">Serial Number Tracking</span>
                    {hasSerials && <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1"><Lock className="w-2.5 h-2.5" /> Locked</span>}
                  </div>
                  <ToggleSwitch size="sm" checked={tracking.serialTracking} disabled={!tracking.trackInventory || (hasSerials && tracking.serialTracking)} onChange={(n) => handleTrackingToggle('serialTracking', n)} />
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">Unique serial numbers per unit on inward/outward. Prevents duplicate dispatch. Can coexist with Batch.</p>
              </div>

              {/* Low Stock Alert */}
              <div className={`p-3.5 border transition-colors ${tracking.lowStockAlert ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200 bg-white'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BellRing className="w-4 h-4 text-rose-600" />
                    <span className="font-bold text-slate-900">Low Stock Alert</span>
                  </div>
                  <ToggleSwitch size="sm" checked={tracking.lowStockAlert} disabled={!tracking.trackInventory} onChange={(n) => handleTrackingToggle('lowStockAlert', n)} />
                </div>
                {tracking.lowStockAlert ? (
                  <div className="grid grid-cols-2 gap-2 mt-3 pt-2.5 border-t border-rose-200/70">
                    <div>
                      <label className="text-[10px] font-bold text-slate-600">Reorder Level *</label>
                      <input type="number" step="0.001" value={tracking.reorderLevel || ''} onChange={(e) => setTracking((t) => ({ ...t, reorderLevel: e.target.value }))} className="w-full px-2 py-1 border border-slate-300 bg-white font-mono mt-0.5" />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-600">Reorder Qty</label>
                      <input type="number" step="0.001" value={tracking.reorderQuantity || ''} onChange={(e) => setTracking((t) => ({ ...t, reorderQuantity: e.target.value }))} className="w-full px-2 py-1 border border-slate-300 bg-white font-mono mt-0.5" />
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 mt-1.5">Configure reorder level, recommended quantity & alert recipients.</p>
                )}
              </div>

              {/* Warranty Tracking */}
              <div className={`p-3.5 border transition-colors ${tracking.warrantyTracking ? 'border-teal-300 bg-teal-50/30' : 'border-slate-200 bg-white'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-teal-600" />
                    <span className="font-bold text-slate-900">Warranty Tracking</span>
                  </div>
                  <ToggleSwitch size="sm" checked={tracking.warrantyTracking} onChange={(n) => handleTrackingToggle('warrantyTracking', n)} />
                </div>
                {tracking.warrantyTracking ? (
                  <div className="grid grid-cols-3 gap-2 mt-3 pt-2.5 border-t border-teal-200/70">
                    <div>
                      <label className="text-[10px] font-bold text-slate-600">Duration</label>
                      <input type="number" value={tracking.defaultWarrantyDuration ?? ''} onChange={(e) => setTracking((t) => ({ ...t, defaultWarrantyDuration: Number(e.target.value) || null }))} className="w-full px-2 py-1 border border-slate-300 bg-white font-mono mt-0.5" />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-600">Unit</label>
                      <select value={tracking.warrantyDurationUnit || 'MONTHS'} onChange={(e) => setTracking((t) => ({ ...t, warrantyDurationUnit: e.target.value as any }))} className="w-full px-1.5 py-1 border border-slate-300 bg-white mt-0.5">
                        <option value="DAYS">Days</option>
                        <option value="MONTHS">Months</option>
                        <option value="YEARS">Years</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-600">Starts</label>
                      <select value={tracking.warrantyStartRule || 'ON_DISPATCH'} onChange={(e) => setTracking((t) => ({ ...t, warrantyStartRule: e.target.value as any }))} className="w-full px-1.5 py-1 border border-slate-300 bg-white mt-0.5">
                        <option value="ON_DISPATCH">On Dispatch</option>
                        <option value="ON_SALE">On Sale</option>
                        <option value="ON_DELIVERY">On Delivery</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 mt-1.5">Independent of expiry. Start/end dates are computed at sale or dispatch event.</p>
                )}
              </div>
            </div>

            {isEdit && (
              <div className="mt-4 pt-3 border-t border-slate-100 text-xs">
                <label className="block font-bold text-slate-700 mb-1">Audit Reason (for tracking config changes)</label>
                <input
                  value={trackingReason}
                  onChange={(e) => setTrackingReason(e.target.value)}
                  placeholder="e.g. Enabled expiry traceability per compliance audit"
                  className="w-full px-3 py-2 border border-slate-300"
                />
              </div>
            )}
          </SectionCard>
        </div>

        {/* STICKY RIGHT SUMMARY PANEL */}
        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-36">
          <div className="bg-slate-900 text-white p-5 border border-slate-800 space-y-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-blue-400">Live Master Preview</p>
            <div className="flex items-center gap-3">
              <ProductThumb name={name || 'Product'} imageUrl={imageUrl} size="md" />
              <div className="min-w-0">
                <p className="text-sm font-black truncate">{name || 'Untitled Product'}</p>
                <p className="text-[11px] font-mono text-slate-400">{productCode || 'AUTO-CODE'} · {selectedUnit?.code || 'PCS'}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs pt-3 border-t border-slate-700">
              <div>
                <p className="text-[10px] text-slate-400 uppercase">Type</p>
                <p className="font-semibold truncate">{selectedType?.name || '—'}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase">GST</p>
                <p className="font-semibold">{selectedTax?.name || '—'}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase">Selling</p>
                <p className="font-mono font-bold text-emerald-400">{fmtMoney(sellingPrice, currency)}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase">SKUs</p>
                <p className="font-mono font-bold">{enableVariants ? variants.length : 1}</p>
              </div>
            </div>
            <div className="pt-3 border-t border-slate-700 space-y-1.5">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Readiness Checklist</p>
              {readiness.map((r) => (
                <div key={r.label} className="flex items-center gap-2 text-[11px]">
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${r.ok ? 'text-emerald-400' : 'text-slate-600'}`} />
                  <span className={r.ok ? 'text-slate-200' : 'text-slate-500'}>{r.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-amber-600" /> Stock Quantity Policy
            </p>
            <p className="text-[11px] leading-relaxed text-amber-800">
              Opening stock and balance corrections are intentionally excluded from the product form. After saving, post initial stock using <strong>Opening Stock</strong> or a <strong>GRN Inward</strong> transaction so the immutable stock ledger stays 100% auditable.
            </p>
          </div>
        </aside>
      </div>
    </form>
  );
};
