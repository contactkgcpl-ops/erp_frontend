import { InventoryDatabase } from './types';

/**
 * Clean empty-state initial database (all transactional & business records start at 0).
 * Keeps only standard system reference lists required by the BRD v1.0 forms:
 * 8 Product Types, standard Units of Measure, GST Tax Rates, and default tenant policies.
 */
export function createInitialInventoryDatabase(): InventoryDatabase {
  return {
    nextCodeSeq: 1,
    settings: {
      productCodeMode: 'AUTO',
      productCodePrefix: 'PRD-',
      productCodePadding: 5,
      productCodeUniquenessScope: 'TENANT',
      barcodeUniquenessEnforced: true,
      brandInputMode: 'MASTER',
      hsnRequired: false,
      defaultCurrency: 'INR',
      defaultProductStatus: 'ACTIVE',
      autoEnableBatchOnExpiry: true,
      allowVariantTrackingOverride: true,
      nearExpiryWarningDays: 30,
      allowDispatchExpiredStock: false,
      allowDispatchQuarantinedBatch: false,
      serialUniquenessScope: 'TENANT',
      requireReorderQuantity: false,
      allowCustomProductTypes: true
    },
    categories: [],
    productTypes: [
      { id: 'pt_raw', code: 'RAW_MATERIAL', name: 'Raw Material', description: 'Unprocessed materials used in production', defaultTrackInventory: true, isSystem: true, status: 'ACTIVE' },
      { id: 'pt_fg', code: 'FINISHED_GOODS', name: 'Finished Goods', description: 'Packed items ready to sell', defaultTrackInventory: true, isSystem: true, status: 'ACTIVE' },
      { id: 'pt_sfg', code: 'SEMI_FINISHED_GOODS', name: 'Semi-Finished Goods', description: 'Partially processed work-in-progress', defaultTrackInventory: true, isSystem: true, status: 'ACTIVE' },
      { id: 'pt_cons', code: 'CONSUMABLES', name: 'Consumables', description: 'Operational supplies consumed on site', defaultTrackInventory: true, isSystem: true, status: 'ACTIVE' },
      { id: 'pt_pack', code: 'PACKAGING_MATERIAL', name: 'Packaging Material', description: 'Empty pouches, bottles, labels, cartons', defaultTrackInventory: true, isSystem: true, status: 'ACTIVE' },
      { id: 'pt_spare', code: 'SPARE_PARTS', name: 'Spare Parts', description: 'Replacement components for machinery', defaultTrackInventory: true, isSystem: true, status: 'ACTIVE' },
      { id: 'pt_trade', code: 'TRADING_GOODS', name: 'Trading Goods', description: 'Items bought and resold without manufacture', defaultTrackInventory: true, isSystem: true, status: 'ACTIVE' },
      { id: 'pt_srv', code: 'SERVICE', name: 'Service', description: 'Non-stock services & AMC fees', defaultTrackInventory: false, isSystem: true, status: 'ACTIVE' }
    ],
    brands: [],
    units: [
      { id: 'uom_pcs', code: 'PCS', name: 'Pieces', allowDecimal: false, decimalPrecision: 0, status: 'ACTIVE' },
      { id: 'uom_kg', code: 'KG', name: 'Kilogram', allowDecimal: true, decimalPrecision: 3, status: 'ACTIVE' },
      { id: 'uom_gm', code: 'GM', name: 'Gram', allowDecimal: true, decimalPrecision: 2, status: 'ACTIVE' },
      { id: 'uom_ltr', code: 'LTR', name: 'Litre', allowDecimal: true, decimalPrecision: 3, status: 'ACTIVE' },
      { id: 'uom_ml', code: 'ML', name: 'Millilitre', allowDecimal: true, decimalPrecision: 2, status: 'ACTIVE' },
      { id: 'uom_mtr', code: 'MTR', name: 'Meter', allowDecimal: true, decimalPrecision: 2, status: 'ACTIVE' },
      { id: 'uom_box', code: 'BOX', name: 'Box', allowDecimal: false, decimalPrecision: 0, status: 'ACTIVE' },
      { id: 'uom_set', code: 'SET', name: 'Set', allowDecimal: false, decimalPrecision: 0, status: 'ACTIVE' }
    ],
    unitConversions: [],
    taxRates: [
      { id: 'tax_0', name: 'GST 0% (Exempt)', rate: '0.00', cgst: '0.00', sgst: '0.00', igst: '0.00', status: 'ACTIVE' },
      { id: 'tax_5', name: 'GST 5%', rate: '5.00', cgst: '2.50', sgst: '2.50', igst: '5.00', status: 'ACTIVE' },
      { id: 'tax_12', name: 'GST 12%', rate: '12.00', cgst: '6.00', sgst: '6.00', igst: '12.00', status: 'ACTIVE' },
      { id: 'tax_18', name: 'GST 18%', rate: '18.00', cgst: '9.00', sgst: '9.00', igst: '18.00', status: 'ACTIVE' },
      { id: 'tax_28', name: 'GST 28%', rate: '28.00', cgst: '14.00', sgst: '14.00', igst: '28.00', status: 'ACTIVE' }
    ],
    warehouses: [],
    products: [],
    variants: [],
    stockBalances: [],
    batches: [],
    serials: [],
    ledger: [],
    auditLogs: [],
    inwards: [],
    dispatches: []
  };
}
