import { createInitialInventoryDatabase } from './mockData';
import {
  AuditLogEntry,
  BatchStatus,
  BrandItem,
  InventoryDatabase,
  InventorySettings,
  LedgerTxnType,
  Product,
  ProductCategory,
  ProductTrackingConfig,
  ProductTypeItem,
  ProductVariant,
  SerialStatus,
  StockBatch,
  StockStatus,
  UnitConversion,
  UnitItem,
  VariantOption,
  VariantStatus,
  WarehouseItem
} from './types';

const STORAGE_KEY = 'salvin_inventory_db_v2';

// Decimal-safe helpers using scaled integer math (avoiding float drift)
export function toScaled(val: string | number | null | undefined, scale = 3): number {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * Math.pow(10, scale));
}

export function decAdd(a: string | number, b: string | number, scale = 3): string {
  return ((toScaled(a, scale) + toScaled(b, scale)) / Math.pow(10, scale)).toFixed(scale);
}

export function decSub(a: string | number, b: string | number, scale = 3): string {
  return ((toScaled(a, scale) - toScaled(b, scale)) / Math.pow(10, scale)).toFixed(scale);
}

export function decMul(a: string | number, b: string | number, scale = 2): string {
  const res = (toScaled(a, 3) * toScaled(b, 2)) / 100000;
  return res.toFixed(scale);
}

export function fmtMoney(val: string | number | null | undefined, currency = 'INR'): string {
  const sym = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₹';
  const n = Number(val ?? 0);
  if (!Number.isFinite(n)) return `${sym}0.00`;
  return `${sym}${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function fmtQty(val: string | number | null | undefined): string {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString('en-IN', { maximumFractionDigits: 3 });
}

export function daysUntil(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + 'T00:00:00');
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function diffObjects(before: Record<string, unknown>, after: Record<string, unknown>) {
  const changes: Record<string, { before: unknown; after: unknown }> = {};
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  keys.forEach((k) => {
    const b = before[k] ?? null;
    const a = after[k] ?? null;
    if (JSON.stringify(b) !== JSON.stringify(a)) {
      changes[k] = { before: b, after: a };
    }
  });
  return changes;
}

export function loadInventoryDb(): InventoryDatabase {
  try {
    localStorage.removeItem('salvin_inventory_demo_db_v1');
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = createInitialInventoryDatabase();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    return JSON.parse(raw) as InventoryDatabase;
  } catch {
    const fresh = createInitialInventoryDatabase();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    return fresh;
  }
}

export function saveInventoryDb(db: InventoryDatabase): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export function resetInventoryDb(): InventoryDatabase {
  const fresh = createInitialInventoryDatabase();
  saveInventoryDb(fresh);
  return fresh;
}

// Compute aggregated stock for a product or variant
export function getVariantStockTotals(db: InventoryDatabase, variantId: string) {
  const rows = db.stockBalances.filter((b) => b.variantId === variantId);
  let onHand = '0.000';
  let reserved = '0.000';
  let quarantined = '0.000';
  rows.forEach((r) => {
    onHand = decAdd(onHand, r.onHand, 3);
    reserved = decAdd(reserved, r.reserved, 3);
    quarantined = decAdd(quarantined, r.quarantined, 3);
  });
  const available = decSub(decSub(onHand, reserved, 3), quarantined, 3);
  return { onHand, reserved, quarantined, available: Number(available) < 0 ? '0.000' : available };
}

export function getProductStockTotals(db: InventoryDatabase, productId: string) {
  const rows = db.stockBalances.filter((b) => b.productId === productId);
  let onHand = '0.000';
  let reserved = '0.000';
  let quarantined = '0.000';
  rows.forEach((r) => {
    onHand = decAdd(onHand, r.onHand, 3);
    reserved = decAdd(reserved, r.reserved, 3);
    quarantined = decAdd(quarantined, r.quarantined, 3);
  });
  const available = decSub(decSub(onHand, reserved, 3), quarantined, 3);
  return { onHand, reserved, quarantined, available: Number(available) < 0 ? '0.000' : available };
}

export function computeProductStockStatus(db: InventoryDatabase, product: Product): StockStatus {
  if (!product.trackingConfig.trackInventory) return 'NON_STOCK';
  const totals = getProductStockTotals(db, product.id);
  const avail = Number(totals.available);
  if (avail <= 0) return 'OUT_OF_STOCK';
  if (product.enableVariants) {
    const vars = db.variants.filter((v) => v.productId === product.id && v.status === 'ACTIVE');
    const anyLow = vars.some((v) => {
      const vt = getVariantStockTotals(db, v.id);
      return Number(v.reorderLevel || 0) > 0 && Number(vt.available) <= Number(v.reorderLevel);
    });
    if (anyLow) return 'LOW_STOCK';
  }
  const reorder = Number(product.trackingConfig.reorderLevel || 0);
  if (product.trackingConfig.lowStockAlert && reorder > 0 && avail <= reorder) return 'LOW_STOCK';
  return 'IN_STOCK';
}

export function getNextProductCode(db: InventoryDatabase): string {
  const s = db.settings;
  return `${s.productCodePrefix}${String(db.nextCodeSeq).padStart(s.productCodePadding, '0')}`;
}

export function checkUniqueness(
  db: InventoryDatabase,
  field: 'productCode' | 'sku' | 'barcode',
  value: string,
  excludeId?: string,
  categoryId?: string
): { isUnique: boolean; conflictLabel?: string } {
  const v = value.trim().toLowerCase();
  if (!v) return { isUnique: true };

  if (field === 'productCode') {
    const hit = db.products.find((p) => {
      if (p.id === excludeId) return false;
      if (db.settings.productCodeUniquenessScope === 'CATEGORY' && categoryId && p.categoryId !== categoryId) {
        return false;
      }
      return p.productCode.trim().toLowerCase() === v;
    });
    return hit ? { isUnique: false, conflictLabel: hit.name } : { isUnique: true };
  }

  if (field === 'sku') {
    const hit = db.variants.find((vr) => vr.id !== excludeId && vr.sku.trim().toLowerCase() === v);
    return hit ? { isUnique: false, conflictLabel: hit.sku } : { isUnique: true };
  }

  const hit = db.variants.find(
    (vr) => vr.id !== excludeId && vr.barcode && vr.barcode.trim().toLowerCase() === v
  );
  return hit ? { isUnique: false, conflictLabel: hit.sku } : { isUnique: true };
}

function addAudit(
  db: InventoryDatabase,
  entry: Omit<AuditLogEntry, 'id' | 'createdAt' | 'performedBy'>,
  actor = 'Current User'
) {
  db.auditLogs.unshift({
    ...entry,
    id: uid('aud'),
    performedBy: actor,
    createdAt: nowIso()
  });
}

function upsertBalance(
  db: InventoryDatabase,
  productId: string,
  variantId: string,
  warehouseId: string,
  deltaOnHand: string,
  deltaQuarantined = '0.000'
) {
  let bal = db.stockBalances.find(
    (b) => b.productId === productId && b.variantId === variantId && b.warehouseId === warehouseId
  );
  if (!bal) {
    bal = {
      id: uid('sb'),
      productId,
      variantId,
      warehouseId,
      onHand: '0.000',
      reserved: '0.000',
      quarantined: '0.000'
    };
    db.stockBalances.push(bal);
  }
  bal.onHand = decAdd(bal.onHand, deltaOnHand, 3);
  bal.quarantined = decAdd(bal.quarantined, deltaQuarantined, 3);
  if (Number(bal.onHand) < 0) bal.onHand = '0.000';
  if (Number(bal.quarantined) < 0) bal.quarantined = '0.000';
  return bal.onHand;
}

function pushLedger(
  db: InventoryDatabase,
  params: {
    transactionType: LedgerTxnType;
    product: Product;
    variant: ProductVariant;
    warehouseId: string;
    batchNumber: string | null;
    serialNumbers: string[];
    quantityIn: string;
    quantityOut: string;
    balanceAfter: string;
    unitCost: string;
    sourceDocType: string;
    sourceDocNumber: string;
    notes: string;
  }
) {
  const unit = db.units.find((u) => u.id === params.product.baseUnitId);
  const tax = db.taxRates.find((t) => t.id === params.product.taxRateId);
  db.ledger.unshift({
    id: uid('ldg'),
    transactionDate: nowIso(),
    transactionType: params.transactionType,
    productId: params.product.id,
    variantId: params.variant.id,
    productNameSnapshot: params.variant.isDefault
      ? params.product.name
      : `${params.product.name} - ${params.variant.name}`,
    skuSnapshot: params.variant.sku,
    unitSnapshot: unit?.code || 'PCS',
    hsnSacSnapshot: params.product.hsnSacCode,
    gstRateSnapshot: tax?.rate || '0.00',
    warehouseId: params.warehouseId,
    batchNumber: params.batchNumber,
    serialNumbers: params.serialNumbers,
    quantityIn: params.quantityIn,
    quantityOut: params.quantityOut,
    balanceAfter: params.balanceAfter,
    unitCost: params.unitCost,
    sourceDocType: params.sourceDocType,
    sourceDocNumber: params.sourceDocNumber,
    notes: params.notes,
    createdBy: 'Current User'
  });
}

function calcWarrantyEnd(
  startDate: string,
  cfg: ProductTrackingConfig
): string | null {
  if (!cfg.warrantyTracking || !cfg.defaultWarrantyDuration || !cfg.warrantyDurationUnit) return null;
  const d = new Date(startDate + 'T00:00:00');
  if (cfg.warrantyDurationUnit === 'DAYS') d.setDate(d.getDate() + cfg.defaultWarrantyDuration);
  if (cfg.warrantyDurationUnit === 'MONTHS') d.setMonth(d.getMonth() + cfg.defaultWarrantyDuration);
  if (cfg.warrantyDurationUnit === 'YEARS') d.setFullYear(d.getFullYear() + cfg.defaultWarrantyDuration);
  return d.toISOString().split('T')[0];
}

// ============================================================================
// PRODUCT CRUD & LIFECYCLE
// ============================================================================

export interface CreateProductPayload {
  name: string;
  productCode: string;
  imageUrl: string | null;
  categoryId: string;
  brandId: string | null;
  brandText: string;
  description: string;
  status: 'ACTIVE' | 'INACTIVE';
  productTypeId: string;
  baseUnitId: string;
  hsnSacCode: string;
  taxRateId: string;
  purchasePrice: string;
  sellingPrice: string;
  mrp: string;
  minSellingPrice: string;
  currency: string;
  defaultSku: string;
  defaultBarcode: string;
  enableVariants: boolean;
  variantOptions: VariantOption[];
  variants: Array<Omit<ProductVariant, 'id' | 'productId' | 'hasPostedTransactions' | 'isDefault'>>;
  trackingConfig: ProductTrackingConfig;
}

export function createProduct(payload: CreateProductPayload): { product: Product; warnings: string[] } {
  const db = loadInventoryDb();
  const warnings: string[] = [];

  if (!payload.name.trim()) throw new Error('Product name is required.');
  if (!payload.categoryId) throw new Error('Category is required.');
  if (!payload.productTypeId) throw new Error('Product type is required.');
  if (!payload.baseUnitId) throw new Error('Base unit of measurement is required.');
  if (db.settings.hsnRequired && !payload.hsnSacCode.trim()) {
    throw new Error('HSN/SAC code is required by tenant tax configuration.');
  }

  const finalCode = payload.productCode.trim() || getNextProductCode(db);
  const codeCheck = checkUniqueness(db, 'productCode', finalCode, undefined, payload.categoryId);
  if (!codeCheck.isUnique) {
    throw new Error(`Product code "${finalCode}" is already used by "${codeCheck.conflictLabel}".`);
  }

  // Tracking validation (AC-05, AC-09, AC-10)
  const tc: ProductTrackingConfig = { ...payload.trackingConfig };
  if (!tc.trackInventory) {
    if (tc.lowStockAlert) {
      tc.lowStockAlert = false;
      warnings.push('Low Stock Alert was disabled because Track Inventory is OFF.');
    }
    tc.batchTracking = false;
    tc.expiryTracking = false;
    tc.serialTracking = false;
  } else {
    if (tc.expiryTracking && !tc.batchTracking) {
      if (db.settings.autoEnableBatchOnExpiry) {
        tc.batchTracking = true;
        warnings.push('Batch Tracking was automatically enabled because Expiry Tracking requires it.');
      } else {
        throw new Error('Expiry tracking requires batch tracking to be enabled first.');
      }
    }
    if (tc.lowStockAlert && (!tc.reorderLevel || Number(tc.reorderLevel) <= 0 || !tc.reorderUnitId)) {
      throw new Error('Low Stock Alert requires a reorder level greater than 0 and a reorder unit.');
    }
  }

  const productId = uid('prd');
  const now = nowIso();
  const product: Product = {
    id: productId,
    name: payload.name.trim(),
    productCode: finalCode,
    imageUrl: payload.imageUrl,
    categoryId: payload.categoryId,
    brandId: payload.brandId,
    brandText: payload.brandText.trim(),
    description: payload.description.trim(),
    status: payload.status,
    isArchived: false,
    archivedAt: null,
    archivedReason: null,
    productTypeId: payload.productTypeId,
    baseUnitId: payload.baseUnitId,
    hsnSacCode: payload.hsnSacCode.trim(),
    taxRateId: payload.taxRateId,
    purchasePrice: Number(payload.purchasePrice || 0).toFixed(2),
    sellingPrice: Number(payload.sellingPrice || 0).toFixed(2),
    mrp: Number(payload.mrp || 0).toFixed(2),
    minSellingPrice: Number(payload.minSellingPrice || 0).toFixed(2),
    currency: payload.currency || db.settings.defaultCurrency,
    enableVariants: payload.enableVariants,
    variantOptions: payload.enableVariants ? payload.variantOptions : [],
    trackingConfig: tc,
    hasPostedTransactions: false,
    createdBy: 'Current User',
    updatedBy: 'Current User',
    createdAt: now,
    updatedAt: now
  };

  if (payload.enableVariants) {
    if (!payload.variants.length) {
      throw new Error('Add at least one variant SKU when Enable Variants is turned ON.');
    }
    const seenSkus = new Set<string>();
    const seenBarcodes = new Set<string>();
    payload.variants.forEach((v) => {
      const sku = v.sku.trim();
      if (!sku) throw new Error('Every variant must have a unique SKU.');
      if (seenSkus.has(sku.toLowerCase())) throw new Error(`Duplicate SKU "${sku}" in form.`);
      seenSkus.add(sku.toLowerCase());
      if (!checkUniqueness(db, 'sku', sku).isUnique) {
        throw new Error(`SKU "${sku}" already exists in this tenant.`);
      }
      const bc = (v.barcode || '').trim();
      if (bc && db.settings.barcodeUniquenessEnforced && !v.allowDuplicateBarcode) {
        if (seenBarcodes.has(bc.toLowerCase())) throw new Error(`Duplicate barcode "${bc}" in form.`);
        seenBarcodes.add(bc.toLowerCase());
        if (!checkUniqueness(db, 'barcode', bc).isUnique) {
          throw new Error(`Barcode "${bc}" already exists. Enable controlled exception if intended.`);
        }
      }
    });

    payload.variants.forEach((v) => {
      db.variants.push({
        id: uid('var'),
        productId,
        name: v.name.trim() || v.sku.trim(),
        sku: v.sku.trim(),
        barcode: (v.barcode || '').trim(),
        isDefault: false,
        attributes: v.attributes || {},
        purchasePrice: Number(v.purchasePrice || 0).toFixed(2),
        sellingPrice: Number(v.sellingPrice || 0).toFixed(2),
        mrp: Number(v.mrp || 0).toFixed(2),
        minSellingPrice: Number(v.minSellingPrice || 0).toFixed(2),
        reorderLevel: Number(v.reorderLevel || 0).toFixed(3),
        reorderQuantity: Number(v.reorderQuantity || 0).toFixed(3),
        status: v.status || 'ACTIVE',
        hasPostedTransactions: false,
        allowDuplicateBarcode: v.allowDuplicateBarcode,
        barcodeExceptionReason: v.barcodeExceptionReason
      });
    });
  } else {
    const sku = payload.defaultSku.trim() || `${finalCode}-SKU`;
    if (!checkUniqueness(db, 'sku', sku).isUnique) {
      throw new Error(`Default SKU "${sku}" already exists.`);
    }
    const bc = payload.defaultBarcode.trim();
    if (bc && db.settings.barcodeUniquenessEnforced && !checkUniqueness(db, 'barcode', bc).isUnique) {
      throw new Error(`Barcode "${bc}" already exists.`);
    }
    db.variants.push({
      id: uid('var'),
      productId,
      name: 'Default',
      sku,
      barcode: bc,
      isDefault: true,
      attributes: {},
      purchasePrice: product.purchasePrice,
      sellingPrice: product.sellingPrice,
      mrp: product.mrp,
      minSellingPrice: product.minSellingPrice,
      reorderLevel: Number(tc.reorderLevel || 0).toFixed(3),
      reorderQuantity: Number(tc.reorderQuantity || 0).toFixed(3),
      status: 'ACTIVE',
      hasPostedTransactions: false
    });
  }

  db.products.unshift(product);
  if (finalCode === getNextProductCode(db)) db.nextCodeSeq += 1;

  addAudit(db, {
    entityType: 'PRODUCT',
    entityId: productId,
    productId,
    action: 'CREATE',
    changes: {
      name: { before: null, after: product.name },
      productCode: { before: null, after: product.productCode },
      enableVariants: { before: null, after: product.enableVariants },
      trackInventory: { before: null, after: tc.trackInventory }
    },
    reason: 'Created product master record'
  });

  saveInventoryDb(db);
  return { product, warnings };
}

export function updateProduct(
  productId: string,
  payload: Partial<
    Pick<
      Product,
      | 'name'
      | 'productCode'
      | 'imageUrl'
      | 'categoryId'
      | 'brandId'
      | 'brandText'
      | 'description'
      | 'status'
      | 'productTypeId'
      | 'baseUnitId'
      | 'hsnSacCode'
      | 'taxRateId'
      | 'purchasePrice'
      | 'sellingPrice'
      | 'mrp'
      | 'minSellingPrice'
      | 'currency'
    >
  >,
  reason = 'Updated product master details'
): Product {
  const db = loadInventoryDb();
  const product = db.products.find((p) => p.id === productId);
  if (!product) throw new Error('Product not found.');

  if (payload.productCode && payload.productCode !== product.productCode) {
    const check = checkUniqueness(db, 'productCode', payload.productCode, product.id, payload.categoryId || product.categoryId);
    if (!check.isUnique) throw new Error(`Product code "${payload.productCode}" is already used.`);
  }

  const before = { ...product } as Record<string, unknown>;
  Object.assign(product, {
    ...payload,
    purchasePrice: payload.purchasePrice !== undefined ? Number(payload.purchasePrice || 0).toFixed(2) : product.purchasePrice,
    sellingPrice: payload.sellingPrice !== undefined ? Number(payload.sellingPrice || 0).toFixed(2) : product.sellingPrice,
    mrp: payload.mrp !== undefined ? Number(payload.mrp || 0).toFixed(2) : product.mrp,
    minSellingPrice: payload.minSellingPrice !== undefined ? Number(payload.minSellingPrice || 0).toFixed(2) : product.minSellingPrice,
    updatedBy: 'Current User',
    updatedAt: nowIso()
  });

  // Keep default SKU pricing synced when non-variant product updated
  if (!product.enableVariants) {
    const defVar = db.variants.find((v) => v.productId === product.id && v.isDefault);
    if (defVar) {
      defVar.purchasePrice = product.purchasePrice;
      defVar.sellingPrice = product.sellingPrice;
      defVar.mrp = product.mrp;
      defVar.minSellingPrice = product.minSellingPrice;
    }
  }

  const changes = diffObjects(before, { ...product } as Record<string, unknown>);
  delete changes.updatedAt;
  delete changes.updatedBy;
  if (Object.keys(changes).length > 0) {
    addAudit(db, { entityType: 'PRODUCT', entityId: product.id, productId: product.id, action: 'UPDATE', changes, reason });
  }

  saveInventoryDb(db);
  return product;
}

export function updateTrackingConfig(
  productId: string,
  nextCfg: ProductTrackingConfig,
  reason: string
): { product: Product; warnings: string[] } {
  const db = loadInventoryDb();
  const product = db.products.find((p) => p.id === productId);
  if (!product) throw new Error('Product not found.');
  const warnings: string[] = [];

  const prev = { ...product.trackingConfig };
  const updated = { ...nextCfg };

  if (prev.trackInventory && !updated.trackInventory && product.hasPostedTransactions) {
    warnings.push('Historical posted stock ledger entries remain readable while new movements are blocked.');
  }
  if (!updated.trackInventory && updated.lowStockAlert) {
    updated.lowStockAlert = false;
    warnings.push('Low Stock Alert was turned off because Track Inventory is OFF.');
  }
  if (updated.expiryTracking && !updated.batchTracking) {
    if (db.settings.autoEnableBatchOnExpiry) {
      updated.batchTracking = true;
      warnings.push('Batch Tracking was automatically enabled because Expiry Tracking requires it.');
    } else {
      throw new Error('Expiry tracking requires batch tracking to be enabled.');
    }
  }
  if (updated.lowStockAlert && (!updated.reorderLevel || Number(updated.reorderLevel) <= 0 || !updated.reorderUnitId)) {
    throw new Error('Low Stock Alert ON requires a valid reorder level and unit.');
  }

  // Block turning off tracking after relevant transactions exist (BRD §5.1)
  if (prev.batchTracking && !updated.batchTracking && db.batches.some((b) => b.productId === productId)) {
    throw new Error('Cannot disable Batch Tracking after batch records exist. Perform an authorized migration instead.');
  }
  if (prev.expiryTracking && !updated.expiryTracking && db.batches.some((b) => b.productId === productId && b.expiryDate)) {
    throw new Error('Cannot disable Expiry Tracking after expiry-dated batches exist.');
  }
  if (prev.serialTracking && !updated.serialTracking && db.serials.some((s) => s.productId === productId)) {
    throw new Error('Cannot disable Serial Number Tracking after serial records exist.');
  }

  product.trackingConfig = updated;
  product.updatedAt = nowIso();
  product.updatedBy = 'Current User';

  const changes = diffObjects(prev as unknown as Record<string, unknown>, updated as unknown as Record<string, unknown>);
  if (Object.keys(changes).length > 0) {
    addAudit(db, {
      entityType: 'TRACKING_CONFIG',
      entityId: product.id,
      productId: product.id,
      action: 'UPDATE',
      changes,
      reason: reason.trim() || 'Updated inventory tracking configuration'
    });
  }

  saveInventoryDb(db);
  return { product, warnings };
}

export function archiveProduct(productId: string, reason: string): Product {
  const db = loadInventoryDb();
  const product = db.products.find((p) => p.id === productId);
  if (!product) throw new Error('Product not found.');
  product.isArchived = true;
  product.status = 'INACTIVE';
  product.archivedAt = nowIso();
  product.archivedReason = reason.trim() || 'Archived by user';
  product.updatedAt = nowIso();
  db.variants.filter((v) => v.productId === productId).forEach((v) => {
    v.status = 'ARCHIVED';
  });
  addAudit(db, {
    entityType: 'PRODUCT',
    entityId: productId,
    productId,
    action: 'ARCHIVE',
    changes: { isArchived: { before: false, after: true }, status: { before: 'ACTIVE', after: 'INACTIVE' } },
    reason: product.archivedReason
  });
  saveInventoryDb(db);
  return product;
}

export function restoreProduct(productId: string): Product {
  const db = loadInventoryDb();
  const product = db.products.find((p) => p.id === productId);
  if (!product) throw new Error('Product not found.');
  product.isArchived = false;
  product.status = 'INACTIVE';
  product.archivedAt = null;
  product.archivedReason = null;
  product.updatedAt = nowIso();
  db.variants.filter((v) => v.productId === productId && v.status === 'ARCHIVED').forEach((v) => {
    v.status = 'ACTIVE';
  });
  addAudit(db, {
    entityType: 'PRODUCT',
    entityId: productId,
    productId,
    action: 'RESTORE',
    changes: { isArchived: { before: true, after: false } },
    reason: 'Restored from archive as Inactive'
  });
  saveInventoryDb(db);
  return product;
}

export function deleteProduct(productId: string): void {
  const db = loadInventoryDb();
  const product = db.products.find((p) => p.id === productId);
  if (!product) throw new Error('Product not found.');
  if (product.hasPostedTransactions) {
    throw new Error('Cannot delete a product with posted stock transactions. Archive it instead to preserve history.');
  }
  db.products = db.products.filter((p) => p.id !== productId);
  db.variants = db.variants.filter((v) => v.productId !== productId);
  db.stockBalances = db.stockBalances.filter((b) => b.productId !== productId);
  saveInventoryDb(db);
}

// ============================================================================
// VARIANTS
// ============================================================================

export function addVariant(
  productId: string,
  payload: Omit<ProductVariant, 'id' | 'productId' | 'hasPostedTransactions' | 'isDefault'>
): ProductVariant {
  const db = loadInventoryDb();
  const product = db.products.find((p) => p.id === productId);
  if (!product) throw new Error('Product not found.');
  if (!checkUniqueness(db, 'sku', payload.sku).isUnique) {
    throw new Error(`SKU "${payload.sku}" already exists.`);
  }
  if (payload.barcode && db.settings.barcodeUniquenessEnforced && !payload.allowDuplicateBarcode) {
    if (!checkUniqueness(db, 'barcode', payload.barcode).isUnique) {
      throw new Error(`Barcode "${payload.barcode}" already exists.`);
    }
  }
  const variant: ProductVariant = {
    ...payload,
    id: uid('var'),
    productId,
    sku: payload.sku.trim(),
    barcode: payload.barcode.trim(),
    isDefault: false,
    purchasePrice: Number(payload.purchasePrice || 0).toFixed(2),
    sellingPrice: Number(payload.sellingPrice || 0).toFixed(2),
    mrp: Number(payload.mrp || 0).toFixed(2),
    minSellingPrice: Number(payload.minSellingPrice || 0).toFixed(2),
    reorderLevel: Number(payload.reorderLevel || 0).toFixed(3),
    reorderQuantity: Number(payload.reorderQuantity || 0).toFixed(3),
    hasPostedTransactions: false
  };
  db.variants.push(variant);
  product.enableVariants = true;
  addAudit(db, {
    entityType: 'VARIANT',
    entityId: variant.id,
    productId,
    action: 'CREATE',
    changes: { sku: { before: null, after: variant.sku }, name: { before: null, after: variant.name } },
    reason: 'Added new SKU variant'
  });
  saveInventoryDb(db);
  return variant;
}

export function updateVariant(
  variantId: string,
  patch: Partial<Pick<ProductVariant, 'name' | 'sku' | 'barcode' | 'purchasePrice' | 'sellingPrice' | 'mrp' | 'minSellingPrice' | 'reorderLevel' | 'reorderQuantity' | 'status'>>
): ProductVariant {
  const db = loadInventoryDb();
  const variant = db.variants.find((v) => v.id === variantId);
  if (!variant) throw new Error('Variant not found.');
  if (patch.sku && patch.sku !== variant.sku && !checkUniqueness(db, 'sku', patch.sku, variant.id).isUnique) {
    throw new Error(`SKU "${patch.sku}" already exists.`);
  }
  if (patch.barcode && patch.barcode !== variant.barcode && db.settings.barcodeUniquenessEnforced && !checkUniqueness(db, 'barcode', patch.barcode, variant.id).isUnique) {
    throw new Error(`Barcode "${patch.barcode}" already exists.`);
  }
  const before = { ...variant } as Record<string, unknown>;
  Object.assign(variant, patch);
  const changes = diffObjects(before, { ...variant } as Record<string, unknown>);
  if (Object.keys(changes).length > 0) {
    addAudit(db, {
      entityType: 'VARIANT',
      entityId: variant.id,
      productId: variant.productId,
      action: 'UPDATE',
      changes,
      reason: `Updated variant SKU ${variant.sku}`
    });
  }
  saveInventoryDb(db);
  return variant;
}

export function setVariantStatus(variantId: string, status: VariantStatus): void {
  updateVariant(variantId, { status });
}

// ============================================================================
// STOCK OPERATIONS (OPENING, INWARD, DISPATCH, RETURN, ADJUSTMENT, TRANSFER)
// ============================================================================

export function postOpeningStock(payload: {
  productId: string;
  variantId: string;
  warehouseId: string;
  quantity: string;
  unitCost: string;
  batchNumber?: string;
  manufacturingDate?: string;
  expiryDate?: string;
  serialNumbers?: string[];
  notes?: string;
}): void {
  const db = loadInventoryDb();
  const product = db.products.find((p) => p.id === payload.productId);
  const variant = db.variants.find((v) => v.id === payload.variantId);
  if (!product || !variant) throw new Error('Product or SKU not found.');
  if (product.isArchived) throw new Error('Archived products cannot accept new stock transactions.');
  if (!product.trackingConfig.trackInventory) {
    throw new Error('Inventory tracking is OFF for this item. Stock movements are blocked.');
  }
  const qty = Number(payload.quantity);
  if (!Number.isFinite(qty) || qty <= 0) throw new Error('Quantity must be greater than zero.');

  const tc = product.trackingConfig;
  if (tc.batchTracking && !payload.batchNumber?.trim()) {
    throw new Error('Batch number is required for batch-tracked products.');
  }
  if (tc.expiryTracking && !payload.expiryDate) {
    throw new Error('Expiry date is required for expiry-tracked products.');
  }
  if (payload.manufacturingDate && payload.expiryDate && payload.expiryDate <= payload.manufacturingDate) {
    throw new Error('Expiry date must be later than manufacturing date.');
  }
  const serials = (payload.serialNumbers || []).map((s) => s.trim()).filter(Boolean);
  if (tc.serialTracking && serials.length !== Math.round(qty)) {
    throw new Error(`Enter exactly ${Math.round(qty)} unique serial number(s).`);
  }
  serials.forEach((sn) => {
    if (db.serials.some((s) => s.serialNumber.toLowerCase() === sn.toLowerCase())) {
      throw new Error(`Duplicate serial number "${sn}" already exists.`);
    }
  });

  const docNum = `OPEN-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
  let batchId: string | null = null;
  if (tc.batchTracking && payload.batchNumber) {
    batchId = uid('bat');
    const days = daysUntil(payload.expiryDate || null);
    const warnDays = tc.nearExpiryWarningDays ?? db.settings.nearExpiryWarningDays;
    const status: BatchStatus =
      days !== null && days < 0 ? 'EXPIRED' : days !== null && days <= warnDays ? 'NEAR_EXPIRY' : 'ACTIVE';
    db.batches.unshift({
      id: batchId,
      batchNumber: payload.batchNumber.trim(),
      supplierBatchRef: 'OPENING',
      productId: product.id,
      variantId: variant.id,
      warehouseId: payload.warehouseId,
      manufacturingDate: payload.manufacturingDate || null,
      expiryDate: payload.expiryDate || null,
      batchCost: Number(payload.unitCost || 0).toFixed(2),
      receivedQty: qty.toFixed(3),
      acceptedQty: qty.toFixed(3),
      rejectedQty: '0.000',
      issuedQty: '0.000',
      availableQty: qty.toFixed(3),
      status,
      grnReference: docNum,
      createdAt: nowIso()
    });
  }

  serials.forEach((sn) => {
    db.serials.unshift({
      id: uid('ser'),
      serialNumber: sn,
      productId: product.id,
      variantId: variant.id,
      batchId,
      warehouseId: payload.warehouseId,
      status: 'IN_STOCK',
      inwardReference: docNum,
      outwardReference: null,
      warrantyStartDate: null,
      warrantyEndDate: null,
      inspectionDisposition: null,
      updatedAt: nowIso()
    });
  });

  const balAfter = upsertBalance(db, product.id, variant.id, payload.warehouseId, qty.toFixed(3));
  product.hasPostedTransactions = true;
  variant.hasPostedTransactions = true;

  pushLedger(db, {
    transactionType: 'OPENING_STOCK',
    product,
    variant,
    warehouseId: payload.warehouseId,
    batchNumber: payload.batchNumber?.trim() || null,
    serialNumbers: serials,
    quantityIn: qty.toFixed(3),
    quantityOut: '0.000',
    balanceAfter: balAfter,
    unitCost: Number(payload.unitCost || 0).toFixed(2),
    sourceDocType: 'OPENING_STOCK',
    sourceDocNumber: docNum,
    notes: payload.notes || 'Controlled opening stock entry'
  });

  saveInventoryDb(db);
}

export function postInwardGrn(payload: {
  grnNumber: string;
  poReference: string;
  supplierName: string;
  challanNumber: string;
  warehouseId: string;
  receivedDate: string;
  productId: string;
  variantId: string;
  receivedQty: string;
  acceptedQty: string;
  rejectedQty: string;
  unitCost: string;
  batchNumber?: string;
  supplierBatchRef?: string;
  manufacturingDate?: string;
  expiryDate?: string;
  serialNumbers?: string[];
  notes?: string;
}): void {
  const db = loadInventoryDb();
  const product = db.products.find((p) => p.id === payload.productId);
  const variant = db.variants.find((v) => v.id === payload.variantId);
  if (!product || !variant) throw new Error('Select a valid product and SKU.');
  if (product.isArchived) throw new Error('Archived products cannot be received.');
  if (!product.trackingConfig.trackInventory) throw new Error('Inventory tracking is OFF for this item.');

  const accepted = Number(payload.acceptedQty);
  const received = Number(payload.receivedQty);
  const rejected = Number(payload.rejectedQty || 0);
  if (accepted <= 0) throw new Error('Accepted quantity must be greater than zero.');

  const tc = product.trackingConfig;
  if (tc.batchTracking && !payload.batchNumber?.trim()) {
    throw new Error('Batch / lot number is required for inward on batch-tracked items.');
  }
  if (tc.expiryTracking && !payload.expiryDate) {
    throw new Error('Expiry date is required per batch/receipt when Expiry Tracking is ON.');
  }
  if (payload.manufacturingDate && payload.expiryDate && payload.expiryDate <= payload.manufacturingDate) {
    throw new Error('Expiry date must be strictly later than manufacturing date.');
  }
  const serials = (payload.serialNumbers || []).map((s) => s.trim()).filter(Boolean);
  if (tc.serialTracking && serials.length !== Math.round(accepted)) {
    throw new Error(`Enter exactly ${Math.round(accepted)} unique serial number(s) for accepted quantity.`);
  }
  serials.forEach((sn) => {
    if (db.serials.some((s) => s.serialNumber.toLowerCase() === sn.toLowerCase())) {
      throw new Error(`Serial number "${sn}" already exists in the system.`);
    }
  });

  const grnNo = payload.grnNumber.trim() || `GRN-${new Date().getFullYear()}-${String(120 + db.inwards.length)}`;
  let batchId: string | null = null;
  if (tc.batchTracking && payload.batchNumber) {
    batchId = uid('bat');
    const days = daysUntil(payload.expiryDate || null);
    const warnDays = tc.nearExpiryWarningDays ?? db.settings.nearExpiryWarningDays;
    const status: BatchStatus =
      days !== null && days < 0 ? 'EXPIRED' : days !== null && days <= warnDays ? 'NEAR_EXPIRY' : 'ACTIVE';
    db.batches.unshift({
      id: batchId,
      batchNumber: payload.batchNumber.trim(),
      supplierBatchRef: payload.supplierBatchRef?.trim() || '',
      productId: product.id,
      variantId: variant.id,
      warehouseId: payload.warehouseId,
      manufacturingDate: payload.manufacturingDate || null,
      expiryDate: payload.expiryDate || null,
      batchCost: Number(payload.unitCost || 0).toFixed(2),
      receivedQty: received.toFixed(3),
      acceptedQty: accepted.toFixed(3),
      rejectedQty: rejected.toFixed(3),
      issuedQty: '0.000',
      availableQty: accepted.toFixed(3),
      status,
      grnReference: grnNo,
      createdAt: nowIso()
    });
  }

  serials.forEach((sn) => {
    db.serials.unshift({
      id: uid('ser'),
      serialNumber: sn,
      productId: product.id,
      variantId: variant.id,
      batchId,
      warehouseId: payload.warehouseId,
      status: 'IN_STOCK',
      inwardReference: grnNo,
      outwardReference: null,
      warrantyStartDate: null,
      warrantyEndDate: null,
      inspectionDisposition: null,
      updatedAt: nowIso()
    });
  });

  const balAfter = upsertBalance(db, product.id, variant.id, payload.warehouseId, accepted.toFixed(3));
  product.hasPostedTransactions = true;
  variant.hasPostedTransactions = true;

  pushLedger(db, {
    transactionType: 'INWARD',
    product,
    variant,
    warehouseId: payload.warehouseId,
    batchNumber: payload.batchNumber?.trim() || null,
    serialNumbers: serials,
    quantityIn: accepted.toFixed(3),
    quantityOut: '0.000',
    balanceAfter: balAfter,
    unitCost: Number(payload.unitCost || 0).toFixed(2),
    sourceDocType: 'GRN',
    sourceDocNumber: grnNo,
    notes: payload.notes || `GRN received from ${payload.supplierName}`
  });

  db.inwards.unshift({
    id: uid('inw'),
    grnNumber: grnNo,
    poReference: payload.poReference || 'DIRECT',
    supplierName: payload.supplierName || 'Vendor',
    challanNumber: payload.challanNumber || '-',
    warehouseId: payload.warehouseId,
    receivedDate: payload.receivedDate,
    totalAcceptedQty: accepted.toFixed(3),
    totalAcceptedValue: decMul(accepted, payload.unitCost || 0, 2),
    status: rejected > 0 ? 'PARTIAL' : 'ACCEPTED',
    notes: payload.notes || '',
    items: [
      {
        productId: product.id,
        variantId: variant.id,
        productName: variant.isDefault ? product.name : `${product.name} - ${variant.name}`,
        sku: variant.sku,
        receivedQty: received.toFixed(3),
        acceptedQty: accepted.toFixed(3),
        rejectedQty: rejected.toFixed(3),
        unitCost: Number(payload.unitCost || 0).toFixed(2),
        batchNumber: payload.batchNumber?.trim() || null,
        manufacturingDate: payload.manufacturingDate || null,
        expiryDate: payload.expiryDate || null,
        serialNumbers: serials
      }
    ]
  });

  saveInventoryDb(db);
}

export function postDispatch(payload: {
  salesOrderRef: string;
  customerName: string;
  warehouseId: string;
  dispatchDate: string;
  vehicleNumber: string;
  carrierName: string;
  trackingNumber: string;
  productId: string;
  variantId: string;
  dispatchQty: string;
  batchId?: string;
  serialNumbers?: string[];
  exceptionReason?: string;
  notes?: string;
}): void {
  const db = loadInventoryDb();
  const product = db.products.find((p) => p.id === payload.productId);
  const variant = db.variants.find((v) => v.id === payload.variantId);
  if (!product || !variant) throw new Error('Select a valid product and SKU.');
  if (product.isArchived) throw new Error('Archived products cannot be dispatched.');
  if (!product.trackingConfig.trackInventory) {
    throw new Error('Inventory tracking is OFF for this item. Dispatch movement is blocked.');
  }
  const qty = Number(payload.dispatchQty);
  if (qty <= 0) throw new Error('Dispatch quantity must be greater than zero.');

  const bal = db.stockBalances.find(
    (b) => b.productId === product.id && b.variantId === variant.id && b.warehouseId === payload.warehouseId
  );
  const available = bal ? Number(decSub(decSub(bal.onHand, bal.reserved, 3), bal.quarantined, 3)) : 0;
  if (available < qty && !(payload.exceptionReason && (db.settings.allowDispatchExpiredStock || db.settings.allowDispatchQuarantinedBatch))) {
    throw new Error(`Insufficient usable stock in selected warehouse. Available: ${available.toFixed(3)}`);
  }

  let selectedBatch: StockBatch | undefined;
  if (product.trackingConfig.batchTracking) {
    selectedBatch = db.batches.find((b) => b.id === payload.batchId);
    if (!selectedBatch) throw new Error('Select a batch to dispatch from for batch-tracked items.');
    if (selectedBatch.status === 'EXPIRED' && (!db.settings.allowDispatchExpiredStock || !payload.exceptionReason?.trim())) {
      throw new Error('Dispatch from EXPIRED batch is blocked by policy.');
    }
    if (selectedBatch.status === 'QUARANTINED' && (!db.settings.allowDispatchQuarantinedBatch || !payload.exceptionReason?.trim())) {
      throw new Error('Dispatch from QUARANTINED batch is blocked by policy.');
    }
    if (Number(selectedBatch.availableQty) < qty) {
      throw new Error(`Batch ${selectedBatch.batchNumber} has only ${selectedBatch.availableQty} available.`);
    }
  }

  const serials = (payload.serialNumbers || []).map((s) => s.trim()).filter(Boolean);
  if (product.trackingConfig.serialTracking) {
    if (serials.length !== Math.round(qty)) {
      throw new Error(`Select/enter exactly ${Math.round(qty)} serial number(s).`);
    }
    serials.forEach((sn) => {
      const rec = db.serials.find((s) => s.serialNumber.toLowerCase() === sn.toLowerCase());
      if (!rec) throw new Error(`Serial number "${sn}" not found.`);
      if (rec.status === 'ISSUED' || rec.status === 'SOLD') {
        throw new Error(`Serial number "${sn}" has already been issued/sold and cannot be dispatched twice.`);
      }
      if (rec.status !== 'IN_STOCK' && rec.status !== 'RESERVED') {
        throw new Error(`Serial number "${sn}" is in status ${rec.status} and cannot be dispatched.`);
      }
    });
  }

  const dspNo = `DSP-${new Date().getFullYear()}-${String(30 + db.dispatches.length).padStart(4, '0')}`;
  const warrantyEnd =
    product.trackingConfig.warrantyTracking && product.trackingConfig.warrantyStartRule === 'ON_DISPATCH'
      ? calcWarrantyEnd(payload.dispatchDate, product.trackingConfig)
      : null;

  if (selectedBatch) {
    selectedBatch.issuedQty = decAdd(selectedBatch.issuedQty, qty.toFixed(3), 3);
    selectedBatch.availableQty = decSub(selectedBatch.availableQty, qty.toFixed(3), 3);
    if (Number(selectedBatch.availableQty) <= 0) selectedBatch.status = 'DEPLETED';
  }

  serials.forEach((sn) => {
    const rec = db.serials.find((s) => s.serialNumber.toLowerCase() === sn.toLowerCase());
    if (rec) {
      rec.status = 'SOLD';
      rec.outwardReference = dspNo;
      if (warrantyEnd) {
        rec.warrantyStartDate = payload.dispatchDate;
        rec.warrantyEndDate = warrantyEnd;
      }
      rec.updatedAt = nowIso();
    }
  });

  const balAfter = upsertBalance(db, product.id, variant.id, payload.warehouseId, (-qty).toFixed(3));
  product.hasPostedTransactions = true;
  variant.hasPostedTransactions = true;

  pushLedger(db, {
    transactionType: 'OUTWARD',
    product,
    variant,
    warehouseId: payload.warehouseId,
    batchNumber: selectedBatch?.batchNumber || null,
    serialNumbers: serials,
    quantityIn: '0.000',
    quantityOut: qty.toFixed(3),
    balanceAfter: balAfter,
    unitCost: selectedBatch?.batchCost || variant.purchasePrice,
    sourceDocType: 'DISPATCH',
    sourceDocNumber: dspNo,
    notes: payload.exceptionReason ? `EXCEPTION: ${payload.exceptionReason}` : payload.notes || `Dispatched to ${payload.customerName}`
  });

  if (payload.exceptionReason) {
    addAudit(db, {
      entityType: 'BATCH',
      entityId: selectedBatch?.id || product.id,
      productId: product.id,
      action: 'EXCEPTION',
      changes: { exceptionReason: { before: null, after: payload.exceptionReason } },
      reason: `Authorized exception dispatch ${dspNo}`
    });
  }

  db.dispatches.unshift({
    id: uid('dsp'),
    dispatchNumber: dspNo,
    salesOrderRef: payload.salesOrderRef || 'DIRECT',
    customerName: payload.customerName || 'Customer',
    warehouseId: payload.warehouseId,
    dispatchDate: payload.dispatchDate,
    vehicleNumber: payload.vehicleNumber || '-',
    carrierName: payload.carrierName || '-',
    trackingNumber: payload.trackingNumber || '-',
    totalQty: qty.toFixed(3),
    status: 'DISPATCHED',
    notes: payload.notes || '',
    exceptionReason: payload.exceptionReason || null,
    items: [
      {
        productId: product.id,
        variantId: variant.id,
        productName: variant.isDefault ? product.name : `${product.name} - ${variant.name}`,
        sku: variant.sku,
        dispatchQty: qty.toFixed(3),
        batchNumber: selectedBatch?.batchNumber || null,
        serialNumbers: serials,
        warrantyEndDate: warrantyEnd
      }
    ]
  });

  saveInventoryDb(db);
}

export function markDispatchDelivered(dispatchId: string): void {
  const db = loadInventoryDb();
  const dsp = db.dispatches.find((d) => d.id === dispatchId);
  if (dsp) dsp.status = 'DELIVERED';
  saveInventoryDb(db);
}

export function postAdjustment(payload: {
  productId: string;
  variantId: string;
  warehouseId: string;
  type: 'POSITIVE' | 'NEGATIVE';
  quantity: string;
  unitCost: string;
  reason: string;
  notes?: string;
}): void {
  const db = loadInventoryDb();
  const product = db.products.find((p) => p.id === payload.productId);
  const variant = db.variants.find((v) => v.id === payload.variantId);
  if (!product || !variant) throw new Error('Product/SKU not found.');
  if (product.isArchived) throw new Error('Archived products cannot be adjusted.');
  if (!product.trackingConfig.trackInventory) throw new Error('Inventory tracking is OFF for this item.');
  const qty = Number(payload.quantity);
  if (qty <= 0) throw new Error('Quantity must be greater than zero.');

  const delta = payload.type === 'POSITIVE' ? qty.toFixed(3) : (-qty).toFixed(3);
  const balAfter = upsertBalance(db, product.id, variant.id, payload.warehouseId, delta);
  product.hasPostedTransactions = true;
  variant.hasPostedTransactions = true;

  pushLedger(db, {
    transactionType: payload.type === 'POSITIVE' ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT',
    product,
    variant,
    warehouseId: payload.warehouseId,
    batchNumber: null,
    serialNumbers: [],
    quantityIn: payload.type === 'POSITIVE' ? qty.toFixed(3) : '0.000',
    quantityOut: payload.type === 'NEGATIVE' ? qty.toFixed(3) : '0.000',
    balanceAfter: balAfter,
    unitCost: Number(payload.unitCost || variant.purchasePrice).toFixed(2),
    sourceDocType: 'ADJUSTMENT',
    sourceDocNumber: `ADJ-${new Date().getFullYear()}-${String(10 + Math.floor(Math.random() * 900))}`,
    notes: `${payload.reason}: ${payload.notes || ''}`.trim()
  });

  saveInventoryDb(db);
}

export function postTransfer(payload: {
  productId: string;
  variantId: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  quantity: string;
  notes?: string;
}): void {
  const db = loadInventoryDb();
  if (payload.fromWarehouseId === payload.toWarehouseId) {
    throw new Error('Source and destination warehouses must be different.');
  }
  const product = db.products.find((p) => p.id === payload.productId);
  const variant = db.variants.find((v) => v.id === payload.variantId);
  if (!product || !variant) throw new Error('Product/SKU not found.');
  if (!product.trackingConfig.trackInventory) throw new Error('Inventory tracking is OFF for this item.');
  const qty = Number(payload.quantity);
  if (qty <= 0) throw new Error('Quantity must be greater than zero.');

  const fromBal = db.stockBalances.find(
    (b) => b.productId === product.id && b.variantId === variant.id && b.warehouseId === payload.fromWarehouseId
  );
  const avail = fromBal ? Number(decSub(decSub(fromBal.onHand, fromBal.reserved, 3), fromBal.quarantined, 3)) : 0;
  if (avail < qty) throw new Error(`Insufficient stock at source warehouse (Available: ${avail.toFixed(3)}).`);

  const doc = `TRF-${new Date().getFullYear()}-${String(10 + Math.floor(Math.random() * 900))}`;
  const outAfter = upsertBalance(db, product.id, variant.id, payload.fromWarehouseId, (-qty).toFixed(3));
  const inAfter = upsertBalance(db, product.id, variant.id, payload.toWarehouseId, qty.toFixed(3));
  product.hasPostedTransactions = true;
  variant.hasPostedTransactions = true;

  pushLedger(db, {
    transactionType: 'TRANSFER_OUT',
    product,
    variant,
    warehouseId: payload.fromWarehouseId,
    batchNumber: null,
    serialNumbers: [],
    quantityIn: '0.000',
    quantityOut: qty.toFixed(3),
    balanceAfter: outAfter,
    unitCost: variant.purchasePrice,
    sourceDocType: 'TRANSFER',
    sourceDocNumber: doc,
    notes: payload.notes || 'Inter-warehouse transfer out'
  });
  pushLedger(db, {
    transactionType: 'TRANSFER_IN',
    product,
    variant,
    warehouseId: payload.toWarehouseId,
    batchNumber: null,
    serialNumbers: [],
    quantityIn: qty.toFixed(3),
    quantityOut: '0.000',
    balanceAfter: inAfter,
    unitCost: variant.purchasePrice,
    sourceDocType: 'TRANSFER',
    sourceDocNumber: doc,
    notes: payload.notes || 'Inter-warehouse transfer in'
  });

  saveInventoryDb(db);
}

export function updateBatchStatus(batchId: string, status: BatchStatus, reason: string): void {
  const db = loadInventoryDb();
  const batch = db.batches.find((b) => b.id === batchId);
  if (!batch) throw new Error('Batch not found.');
  const prev = batch.status;
  if (prev !== 'QUARANTINED' && status === 'QUARANTINED') {
    upsertBalance(db, batch.productId, batch.variantId, batch.warehouseId, '0.000', batch.availableQty);
  } else if (prev === 'QUARANTINED' && status !== 'QUARANTINED') {
    upsertBalance(db, batch.productId, batch.variantId, batch.warehouseId, '0.000', (-Number(batch.availableQty)).toFixed(3));
  }
  batch.status = status;
  batch.statusReason = reason;
  addAudit(db, {
    entityType: 'BATCH',
    entityId: batch.id,
    productId: batch.productId,
    action: 'STATUS_CHANGE',
    changes: { status: { before: prev, after: status } },
    reason: reason || `Batch marked ${status}`
  });
  saveInventoryDb(db);
}

export function updateSerialDisposition(
  serialId: string,
  targetStatus: SerialStatus,
  disposition: string,
  notes: string
): void {
  const db = loadInventoryDb();
  const serial = db.serials.find((s) => s.id === serialId);
  if (!serial) throw new Error('Serial not found.');
  const prev = serial.status;
  serial.status = targetStatus;
  serial.inspectionDisposition = disposition;
  serial.notes = notes;
  serial.updatedAt = nowIso();
  addAudit(db, {
    entityType: 'SERIAL',
    entityId: serial.id,
    productId: serial.productId,
    action: 'STATUS_CHANGE',
    changes: { status: { before: prev, after: targetStatus }, inspectionDisposition: { before: null, after: disposition } },
    reason: notes || `Serial inspection disposition: ${disposition}`
  });
  saveInventoryDb(db);
}

// ============================================================================
// MASTERS & SETTINGS MUTATIONS
// ============================================================================

export function saveSettings(patch: Partial<InventorySettings>): InventorySettings {
  const db = loadInventoryDb();
  db.settings = { ...db.settings, ...patch };
  saveInventoryDb(db);
  return db.settings;
}

export function addCategory(item: Omit<ProductCategory, 'id' | 'createdAt'>): ProductCategory {
  const db = loadInventoryDb();
  const c: ProductCategory = { ...item, id: uid('cat'), createdAt: nowIso() };
  db.categories.push(c);
  saveInventoryDb(db);
  return c;
}

export function addProductType(item: Omit<ProductTypeItem, 'id' | 'isSystem'>): ProductTypeItem {
  const db = loadInventoryDb();
  const pt: ProductTypeItem = { ...item, id: uid('pt'), isSystem: false };
  db.productTypes.push(pt);
  saveInventoryDb(db);
  return pt;
}

export function addBrand(item: Omit<BrandItem, 'id'>): BrandItem {
  const db = loadInventoryDb();
  const br: BrandItem = { ...item, id: uid('br') };
  db.brands.push(br);
  saveInventoryDb(db);
  return br;
}

export function addUnit(item: Omit<UnitItem, 'id'>): UnitItem {
  const db = loadInventoryDb();
  const u: UnitItem = { ...item, id: uid('uom') };
  db.units.push(u);
  saveInventoryDb(db);
  return u;
}

export function addUnitConversion(item: Omit<UnitConversion, 'id'>): UnitConversion {
  const db = loadInventoryDb();
  const c: UnitConversion = { ...item, id: uid('conv') };
  db.unitConversions.push(c);
  saveInventoryDb(db);
  return c;
}

export function deleteUnitConversion(id: string): void {
  const db = loadInventoryDb();
  db.unitConversions = db.unitConversions.filter((c) => c.id !== id);
  saveInventoryDb(db);
}

export function addWarehouse(item: Omit<WarehouseItem, 'id'>): WarehouseItem {
  const db = loadInventoryDb();
  if (item.isDefault) db.warehouses.forEach((w) => (w.isDefault = false));
  const wh: WarehouseItem = { ...item, id: uid('wh') };
  db.warehouses.push(wh);
  saveInventoryDb(db);
  return wh;
}

export function exportCsv(filename: string, rows: Array<Record<string, unknown>>): void {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(','))
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
