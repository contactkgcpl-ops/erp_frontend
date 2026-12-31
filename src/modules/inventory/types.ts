export type EntityStatus = 'ACTIVE' | 'INACTIVE';
export type VariantStatus = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
export type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'NON_STOCK';
export type BatchStatus = 'ACTIVE' | 'NEAR_EXPIRY' | 'EXPIRED' | 'QUARANTINED' | 'DEPLETED';
export type SerialStatus =
  | 'IN_STOCK'
  | 'RESERVED'
  | 'ISSUED'
  | 'SOLD'
  | 'RETURNED'
  | 'DAMAGED'
  | 'SCRAPPED';
export type LedgerTxnType =
  | 'OPENING_STOCK'
  | 'INWARD'
  | 'OUTWARD'
  | 'ADJUSTMENT_IN'
  | 'ADJUSTMENT_OUT'
  | 'TRANSFER_IN'
  | 'TRANSFER_OUT'
  | 'RETURN_IN';

export interface InventorySettings {
  productCodeMode: 'AUTO' | 'MANUAL';
  productCodePrefix: string;
  productCodePadding: number;
  productCodeUniquenessScope: 'TENANT' | 'CATEGORY';
  barcodeUniquenessEnforced: boolean;
  brandInputMode: 'MASTER' | 'TEXT';
  hsnRequired: boolean;
  defaultCurrency: string;
  defaultProductStatus: EntityStatus;
  autoEnableBatchOnExpiry: boolean;
  allowVariantTrackingOverride: boolean;
  nearExpiryWarningDays: number;
  allowDispatchExpiredStock: boolean;
  allowDispatchQuarantinedBatch: boolean;
  serialUniquenessScope: 'TENANT' | 'PRODUCT' | 'VARIANT';
  requireReorderQuantity: boolean;
  allowCustomProductTypes: boolean;
}

export interface ProductCategory {
  id: string;
  name: string;
  code: string;
  parentId: string | null;
  description: string;
  status: EntityStatus;
  createdAt: string;
}

export interface ProductTypeItem {
  id: string;
  code: string;
  name: string;
  description: string;
  defaultTrackInventory: boolean;
  isSystem: boolean;
  status: EntityStatus;
}

export interface BrandItem {
  id: string;
  name: string;
  code: string;
  status: EntityStatus;
}

export interface UnitItem {
  id: string;
  code: string;
  name: string;
  allowDecimal: boolean;
  decimalPrecision: number;
  status: EntityStatus;
}

export interface UnitConversion {
  id: string;
  productId: string | null;
  fromUnitId: string;
  toUnitId: string;
  conversionFactor: string; // decimal string
}

export interface TaxRateItem {
  id: string;
  name: string;
  rate: string;
  cgst: string;
  sgst: string;
  igst: string;
  status: EntityStatus;
}

export interface WarehouseItem {
  id: string;
  name: string;
  code: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
  status: EntityStatus;
}

export interface VariantOption {
  name: string;
  values: string[];
}

export interface ProductTrackingConfig {
  trackInventory: boolean;
  batchTracking: boolean;
  expiryTracking: boolean;
  defaultShelfLifeDays: number | null;
  nearExpiryWarningDays: number | null;
  blockExpiredDispatch: boolean;
  serialTracking: boolean;
  lowStockAlert: boolean;
  reorderLevel: string | null;
  reorderQuantity: string | null;
  reorderUnitId: string | null;
  alertRecipientNames: string[];
  warrantyTracking: boolean;
  defaultWarrantyDuration: number | null;
  warrantyDurationUnit: 'DAYS' | 'MONTHS' | 'YEARS' | null;
  warrantyStartRule: 'ON_SALE' | 'ON_DISPATCH' | 'ON_DELIVERY' | null;
}

export interface ProductVariant {
  id: string;
  productId: string;
  name: string;
  sku: string;
  barcode: string;
  isDefault: boolean;
  attributes: Record<string, string>;
  purchasePrice: string;
  sellingPrice: string;
  mrp: string;
  minSellingPrice: string;
  reorderLevel: string;
  reorderQuantity: string;
  status: VariantStatus;
  hasPostedTransactions: boolean;
  allowDuplicateBarcode?: boolean;
  barcodeExceptionReason?: string;
}

export interface Product {
  id: string;
  name: string;
  productCode: string;
  imageUrl: string | null;
  categoryId: string;
  brandId: string | null;
  brandText: string;
  description: string;
  status: EntityStatus;
  isArchived: boolean;
  archivedAt: string | null;
  archivedReason: string | null;
  productTypeId: string;
  baseUnitId: string;
  hsnSacCode: string;
  taxRateId: string;
  purchasePrice: string;
  sellingPrice: string;
  mrp: string;
  minSellingPrice: string;
  currency: string;
  enableVariants: boolean;
  variantOptions: VariantOption[];
  trackingConfig: ProductTrackingConfig;
  hasPostedTransactions: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface StockBalance {
  id: string;
  productId: string;
  variantId: string;
  warehouseId: string;
  onHand: string;
  reserved: string;
  quarantined: string;
}

export interface StockBatch {
  id: string;
  batchNumber: string;
  supplierBatchRef: string;
  productId: string;
  variantId: string;
  warehouseId: string;
  manufacturingDate: string | null;
  expiryDate: string | null;
  batchCost: string;
  receivedQty: string;
  acceptedQty: string;
  rejectedQty: string;
  issuedQty: string;
  availableQty: string;
  status: BatchStatus;
  grnReference: string;
  statusReason?: string;
  createdAt: string;
}

export interface StockSerial {
  id: string;
  serialNumber: string;
  productId: string;
  variantId: string;
  batchId: string | null;
  warehouseId: string;
  status: SerialStatus;
  inwardReference: string;
  outwardReference: string | null;
  warrantyStartDate: string | null;
  warrantyEndDate: string | null;
  inspectionDisposition: string | null;
  notes?: string;
  updatedAt: string;
}

export interface StockLedgerEntry {
  id: string;
  transactionDate: string;
  transactionType: LedgerTxnType;
  productId: string;
  variantId: string;
  productNameSnapshot: string;
  skuSnapshot: string;
  unitSnapshot: string;
  hsnSacSnapshot: string;
  gstRateSnapshot: string;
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
  createdBy: string;
}

export interface AuditLogEntry {
  id: string;
  entityType: 'PRODUCT' | 'VARIANT' | 'TRACKING_CONFIG' | 'BATCH' | 'SERIAL' | 'SETTINGS';
  entityId: string;
  productId: string;
  action: 'CREATE' | 'UPDATE' | 'STATUS_CHANGE' | 'ARCHIVE' | 'RESTORE' | 'MIGRATE' | 'EXCEPTION';
  changes: Record<string, { before: unknown; after: unknown }>;
  reason: string;
  performedBy: string;
  createdAt: string;
}

export interface InwardRecord {
  id: string;
  grnNumber: string;
  poReference: string;
  supplierName: string;
  challanNumber: string;
  warehouseId: string;
  receivedDate: string;
  totalAcceptedQty: string;
  totalAcceptedValue: string;
  status: 'ACCEPTED' | 'PARTIAL';
  notes: string;
  items: Array<{
    productId: string;
    variantId: string;
    productName: string;
    sku: string;
    receivedQty: string;
    acceptedQty: string;
    rejectedQty: string;
    unitCost: string;
    batchNumber: string | null;
    manufacturingDate: string | null;
    expiryDate: string | null;
    serialNumbers: string[];
  }>;
}

export interface DispatchRecord {
  id: string;
  dispatchNumber: string;
  salesOrderRef: string;
  customerName: string;
  warehouseId: string;
  dispatchDate: string;
  vehicleNumber: string;
  carrierName: string;
  trackingNumber: string;
  totalQty: string;
  status: 'DISPATCHED' | 'DELIVERED';
  notes: string;
  exceptionReason?: string | null;
  items: Array<{
    productId: string;
    variantId: string;
    productName: string;
    sku: string;
    dispatchQty: string;
    batchNumber: string | null;
    serialNumbers: string[];
    warrantyEndDate?: string | null;
  }>;
}

export interface InventoryDatabase {
  settings: InventorySettings;
  categories: ProductCategory[];
  productTypes: ProductTypeItem[];
  brands: BrandItem[];
  units: UnitItem[];
  unitConversions: UnitConversion[];
  taxRates: TaxRateItem[];
  warehouses: WarehouseItem[];
  products: Product[];
  variants: ProductVariant[];
  stockBalances: StockBalance[];
  batches: StockBatch[];
  serials: StockSerial[];
  ledger: StockLedgerEntry[];
  auditLogs: AuditLogEntry[];
  inwards: InwardRecord[];
  dispatches: DispatchRecord[];
  nextCodeSeq: number;
}
