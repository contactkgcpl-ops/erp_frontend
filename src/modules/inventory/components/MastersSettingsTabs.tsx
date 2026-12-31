import React, { useState } from 'react';
import { Plus, Trash2, Save, RotateCcw, Settings2, Database } from 'lucide-react';
import { InventoryDatabase, InventorySettings } from '../types';
import {
  addBrand,
  addCategory,
  addProductType,
  addUnit,
  addUnitConversion,
  addWarehouse,
  deleteUnitConversion,
  saveSettings
} from '../inventoryService';
import { SectionCard, ToggleSwitch } from './InventoryUI';

type MasterSection = 'categories' | 'types' | 'brands' | 'units' | 'conversions' | 'taxes' | 'warehouses';

export const MastersTab: React.FC<{
  db: InventoryDatabase;
  onChanged: (msg: string) => void;
}> = ({ db, onChanged }) => {
  const [sec, setSec] = useState<MasterSection>('categories');
  const [catForm, setCatForm] = useState({ name: '', code: '', description: '' });
  const [typeForm, setTypeForm] = useState({ name: '', code: '', description: '', defaultTrackInventory: true });
  const [brandForm, setBrandForm] = useState({ name: '', code: '' });
  const [unitForm, setUnitForm] = useState({ code: '', name: '', allowDecimal: true, decimalPrecision: 2 });
  const [convForm, setConvForm] = useState({ fromUnitId: db.units[0]?.id || '', toUnitId: db.units[1]?.id || '', conversionFactor: '1000' });
  const [whForm, setWhForm] = useState({ name: '', code: '', city: '', state: '', address: '', pincode: '', isDefault: false });

  const sections: Array<{ id: MasterSection; label: string; count: number }> = [
    { id: 'categories', label: 'Categories', count: db.categories.length },
    { id: 'types', label: 'Product Types', count: db.productTypes.length },
    { id: 'brands', label: 'Brands', count: db.brands.length },
    { id: 'units', label: 'Units (UOM)', count: db.units.length },
    { id: 'conversions', label: 'Conversions', count: db.unitConversions.length },
    { id: 'taxes', label: 'GST Rates', count: db.taxRates.length },
    { id: 'warehouses', label: 'Warehouses', count: db.warehouses.length }
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <div className="lg:col-span-3 bg-white border border-slate-200 divide-y divide-slate-100">
        {sections.map((s) => (
          <button
            key={s.id}
            onClick={() => setSec(s.id)}
            className={`w-full px-4 py-3 flex items-center justify-between text-xs font-bold transition-colors ${
              sec === s.id ? 'bg-blue-600 text-white' : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span>{s.label}</span>
            <span className={`px-1.5 py-0.5 text-[10px] font-mono ${sec === s.id ? 'bg-blue-500 text-white' : 'bg-slate-100 text-slate-600'}`}>{s.count}</span>
          </button>
        ))}
      </div>

      <div className="lg:col-span-9 bg-white border border-slate-200 p-5 space-y-4">
        {sec === 'categories' && (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!catForm.name.trim()) return;
                addCategory({ name: catForm.name, code: catForm.code || catForm.name.slice(0, 4).toUpperCase(), parentId: null, description: catForm.description, status: 'ACTIVE' });
                setCatForm({ name: '', code: '', description: '' });
                onChanged('Category created.');
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs pb-4 border-b border-slate-100"
            >
              <input required value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} placeholder="Category name *" className="px-3 py-2 border border-slate-300" />
              <input value={catForm.code} onChange={(e) => setCatForm({ ...catForm, code: e.target.value })} placeholder="Code (e.g. SPICE)" className="px-3 py-2 border border-slate-300 font-mono" />
              <input value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} placeholder="Description" className="px-3 py-2 border border-slate-300" />
              <button type="submit" className="px-4 py-2 bg-blue-600 text-white font-bold flex items-center justify-center gap-1"><Plus className="w-3.5 h-3.5" /> Add Category</button>
            </form>
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase text-slate-500">
                <tr><th className="p-2.5">Name</th><th className="p-2.5">Code</th><th className="p-2.5">Description</th><th className="p-2.5 text-center">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.categories.map((c) => (
                  <tr key={c.id}><td className="p-2.5 font-bold text-slate-900">{c.name}</td><td className="p-2.5 font-mono text-slate-600">{c.code}</td><td className="p-2.5 text-slate-500">{c.description}</td><td className="p-2.5 text-center"><span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">{c.status}</span></td></tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {sec === 'types' && (
          <>
            {db.settings.allowCustomProductTypes && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!typeForm.name.trim()) return;
                  addProductType({ name: typeForm.name, code: (typeForm.code || typeForm.name).toUpperCase().replace(/\s+/g, '_'), description: typeForm.description, defaultTrackInventory: typeForm.defaultTrackInventory, status: 'ACTIVE' });
                  setTypeForm({ name: '', code: '', description: '', defaultTrackInventory: true });
                  onChanged('Custom product type added.');
                }}
                className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs pb-4 border-b border-slate-100"
              >
                <input required value={typeForm.name} onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })} placeholder="Custom type name *" className="px-3 py-2 border border-slate-300" />
                <input value={typeForm.description} onChange={(e) => setTypeForm({ ...typeForm, description: e.target.value })} placeholder="Description" className="px-3 py-2 border border-slate-300" />
                <label className="flex items-center gap-2 px-2"><input type="checkbox" checked={typeForm.defaultTrackInventory} onChange={(e) => setTypeForm({ ...typeForm, defaultTrackInventory: e.target.checked })} /> Track stock by default</label>
                <button type="submit" className="px-4 py-2 bg-blue-600 text-white font-bold flex items-center justify-center gap-1"><Plus className="w-3.5 h-3.5" /> Add Type</button>
              </form>
            )}
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase text-slate-500">
                <tr><th className="p-2.5">Type</th><th className="p-2.5">Code</th><th className="p-2.5">Default Tracking</th><th className="p-2.5">Source</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.productTypes.map((t) => (
                  <tr key={t.id}><td className="p-2.5 font-bold text-slate-900">{t.name}</td><td className="p-2.5 font-mono text-slate-500">{t.code}</td><td className="p-2.5">{t.defaultTrackInventory ? 'ON' : 'OFF (Service)'}</td><td className="p-2.5"><span className={`px-1.5 py-0.5 text-[9px] font-bold uppercase border ${t.isSystem ? 'bg-slate-100 text-slate-600 border-slate-200' : 'bg-blue-50 text-blue-700 border-blue-200'}`}>{t.isSystem ? 'Standard' : 'Custom'}</span></td></tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {sec === 'brands' && (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!brandForm.name.trim()) return;
                addBrand({ name: brandForm.name, code: brandForm.code || brandForm.name.slice(0, 3).toUpperCase(), status: 'ACTIVE' });
                setBrandForm({ name: '', code: '' });
                onChanged('Brand added.');
              }}
              className="flex flex-wrap gap-2 text-xs pb-4 border-b border-slate-100"
            >
              <input required value={brandForm.name} onChange={(e) => setBrandForm({ ...brandForm, name: e.target.value })} placeholder="Brand name *" className="px-3 py-2 border border-slate-300 flex-1" />
              <input value={brandForm.code} onChange={(e) => setBrandForm({ ...brandForm, code: e.target.value })} placeholder="Code" className="px-3 py-2 border border-slate-300 font-mono w-32" />
              <button type="submit" className="px-4 py-2 bg-blue-600 text-white font-bold flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Add Brand</button>
            </form>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {db.brands.map((b) => (
                <div key={b.id} className="p-3 border border-slate-200 bg-slate-50">
                  <p className="font-bold text-xs text-slate-900">{b.name}</p>
                  <p className="text-[10px] font-mono text-slate-500 mt-0.5">{b.code}</p>
                </div>
              ))}
            </div>
          </>
        )}

        {sec === 'units' && (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!unitForm.code.trim() || !unitForm.name.trim()) return;
                addUnit({ code: unitForm.code.toUpperCase(), name: unitForm.name, allowDecimal: unitForm.allowDecimal, decimalPrecision: unitForm.decimalPrecision, status: 'ACTIVE' });
                setUnitForm({ code: '', name: '', allowDecimal: true, decimalPrecision: 2 });
                onChanged('Unit of measure added.');
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs pb-4 border-b border-slate-100"
            >
              <input required value={unitForm.code} onChange={(e) => setUnitForm({ ...unitForm, code: e.target.value })} placeholder="Code (e.g. BAG)" className="px-3 py-2 border border-slate-300 font-mono" />
              <input required value={unitForm.name} onChange={(e) => setUnitForm({ ...unitForm, name: e.target.value })} placeholder="Name (e.g. Bag)" className="px-3 py-2 border border-slate-300" />
              <label className="flex items-center gap-2 px-2"><input type="checkbox" checked={unitForm.allowDecimal} onChange={(e) => setUnitForm({ ...unitForm, allowDecimal: e.target.checked })} /> Allow decimals</label>
              <button type="submit" className="px-4 py-2 bg-blue-600 text-white font-bold flex items-center justify-center gap-1"><Plus className="w-3.5 h-3.5" /> Add Unit</button>
            </form>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {db.units.map((u) => (
                <div key={u.id} className="p-3 border border-slate-200">
                  <p className="font-mono font-black text-sm text-blue-700">{u.code}</p>
                  <p className="text-xs text-slate-700">{u.name}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">{u.allowDecimal ? `Decimal (${u.decimalPrecision}dp)` : 'Whole numbers'}</p>
                </div>
              ))}
            </div>
          </>
        )}

        {sec === 'conversions' && (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addUnitConversion({ productId: null, fromUnitId: convForm.fromUnitId, toUnitId: convForm.toUnitId, conversionFactor: Number(convForm.conversionFactor).toFixed(6) });
                onChanged('Unit conversion saved.');
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs pb-4 border-b border-slate-100"
            >
              <select value={convForm.fromUnitId} onChange={(e) => setConvForm({ ...convForm, fromUnitId: e.target.value })} className="px-3 py-2 border border-slate-300 bg-white">
                {db.units.map((u) => <option key={u.id} value={u.id}>1 {u.code}</option>)}
              </select>
              <input type="number" step="0.001" value={convForm.conversionFactor} onChange={(e) => setConvForm({ ...convForm, conversionFactor: e.target.value })} placeholder="Factor" className="px-3 py-2 border border-slate-300 font-mono" />
              <select value={convForm.toUnitId} onChange={(e) => setConvForm({ ...convForm, toUnitId: e.target.value })} className="px-3 py-2 border border-slate-300 bg-white">
                {db.units.map((u) => <option key={u.id} value={u.id}>{u.code}</option>)}
              </select>
              <button type="submit" className="px-4 py-2 bg-blue-600 text-white font-bold">Add Rule</button>
            </form>
            <div className="divide-y divide-slate-100">
              {db.unitConversions.map((c) => {
                const from = db.units.find((u) => u.id === c.fromUnitId)?.code;
                const to = db.units.find((u) => u.id === c.toUnitId)?.code;
                return (
                  <div key={c.id} className="py-2.5 flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-slate-900">1 {from} = {Number(c.conversionFactor)} {to}</span>
                    <button onClick={() => { deleteUnitConversion(c.id); onChanged('Conversion removed.'); }} className="text-slate-400 hover:text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {sec === 'taxes' && (
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase text-slate-500">
              <tr><th className="p-2.5">Tax Label</th><th className="p-2.5 text-right">Total %</th><th className="p-2.5 text-right">CGST</th><th className="p-2.5 text-right">SGST</th><th className="p-2.5 text-right">IGST</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {db.taxRates.map((t) => (
                <tr key={t.id}><td className="p-2.5 font-sans font-bold text-slate-900">{t.name}</td><td className="p-2.5 text-right">{t.rate}%</td><td className="p-2.5 text-right">{t.cgst}%</td><td className="p-2.5 text-right">{t.sgst}%</td><td className="p-2.5 text-right">{t.igst}%</td></tr>
              ))}
            </tbody>
          </table>
        )}

        {sec === 'warehouses' && (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!whForm.name.trim()) return;
                addWarehouse({ ...whForm, status: 'ACTIVE' });
                setWhForm({ name: '', code: '', city: '', state: '', address: '', pincode: '', isDefault: false });
                onChanged('Warehouse added.');
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs pb-4 border-b border-slate-100"
            >
              <input required value={whForm.name} onChange={(e) => setWhForm({ ...whForm, name: e.target.value })} placeholder="Warehouse name *" className="px-3 py-2 border border-slate-300" />
              <input required value={whForm.code} onChange={(e) => setWhForm({ ...whForm, code: e.target.value })} placeholder="Code (WH-DEL-04) *" className="px-3 py-2 border border-slate-300 font-mono" />
              <input value={whForm.city} onChange={(e) => setWhForm({ ...whForm, city: e.target.value })} placeholder="City" className="px-3 py-2 border border-slate-300" />
              <button type="submit" className="px-4 py-2 bg-blue-600 text-white font-bold flex items-center justify-center gap-1"><Plus className="w-3.5 h-3.5" /> Add Site</button>
            </form>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {db.warehouses.map((w) => (
                <div key={w.id} className="p-3.5 border border-slate-200 bg-slate-50">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-xs text-slate-900">{w.name}</p>
                    {w.isDefault && <span className="px-1.5 py-0.5 text-[9px] font-bold bg-blue-600 text-white">DEFAULT</span>}
                  </div>
                  <p className="text-[10px] font-mono text-slate-500 mt-1">{w.code} · {w.city}, {w.state}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export const InventorySettingsTab: React.FC<{
  db: InventoryDatabase;
  onChanged: (msg: string) => void;
  onResetDemo: () => void;
}> = ({ db, onChanged, onResetDemo }) => {
  const [form, setForm] = useState<InventorySettings>({ ...db.settings });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveSettings(form);
    onChanged('Tenant inventory policies saved.');
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <SectionCard
        icon={Settings2}
        title="Tenant Product & Inventory Policies (BRD §11 Open Decisions)"
        subtitle="Configure how product codes, barcodes, expiry rules, variants, and exceptions behave across your company"
        right={
          <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5">
            <Save className="w-3.5 h-3.5" /> Save Settings
          </button>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-3.5 border border-slate-200 space-y-2">
            <p className="font-bold text-slate-900">Product Code Mode</p>
            <div className="grid grid-cols-2 gap-2">
              <select value={form.productCodeMode} onChange={(e) => setForm({ ...form, productCodeMode: e.target.value as any })} className="px-2.5 py-2 border border-slate-300 bg-white">
                <option value="AUTO">Auto-generate</option>
                <option value="MANUAL">Manual entry</option>
              </select>
              <input value={form.productCodePrefix} onChange={(e) => setForm({ ...form, productCodePrefix: e.target.value })} placeholder="Prefix" className="px-2.5 py-2 border border-slate-300 font-mono" />
            </div>
          </div>

          <div className="p-3.5 border border-slate-200 space-y-2">
            <p className="font-bold text-slate-900">Product Code Uniqueness Scope</p>
            <select value={form.productCodeUniquenessScope} onChange={(e) => setForm({ ...form, productCodeUniquenessScope: e.target.value as any })} className="w-full px-2.5 py-2 border border-slate-300 bg-white">
              <option value="TENANT">Globally unique per tenant (Recommended)</option>
              <option value="CATEGORY">Unique within product category</option>
            </select>
          </div>

          <div className="p-3.5 border border-slate-200 space-y-2">
            <p className="font-bold text-slate-900">Brand Input Mode & Near-Expiry Days</p>
            <div className="grid grid-cols-2 gap-2">
              <select value={form.brandInputMode} onChange={(e) => setForm({ ...form, brandInputMode: e.target.value as any })} className="px-2.5 py-2 border border-slate-300 bg-white">
                <option value="MASTER">Brand dropdown</option>
                <option value="TEXT">Free-text input</option>
              </select>
              <input type="number" value={form.nearExpiryWarningDays} onChange={(e) => setForm({ ...form, nearExpiryWarningDays: Number(e.target.value) || 30 })} className="px-2.5 py-2 border border-slate-300 font-mono" />
            </div>
          </div>

          <div className="p-3.5 border border-slate-200 space-y-2">
            <p className="font-bold text-slate-900">Serial Uniqueness Scope</p>
            <select value={form.serialUniquenessScope} onChange={(e) => setForm({ ...form, serialUniquenessScope: e.target.value as any })} className="w-full px-2.5 py-2 border border-slate-300 bg-white">
              <option value="TENANT">Unique per tenant</option>
              <option value="PRODUCT">Unique per product</option>
              <option value="VARIANT">Unique per SKU</option>
            </select>
          </div>

          {[
            { key: 'autoEnableBatchOnExpiry', label: 'Auto-enable Batch when Expiry is ON', desc: 'Automatically enables Batch Tracking with a visible notice (Recommended).' },
            { key: 'barcodeUniquenessEnforced', label: 'Enforce Barcode Uniqueness', desc: 'Rejects duplicate barcodes unless controlled exception is explicitly supplied.' },
            { key: 'hsnRequired', label: 'Require HSN / SAC Code', desc: 'Makes HSN/SAC mandatory during product creation.' },
            { key: 'allowCustomProductTypes', label: 'Allow Custom Product Types', desc: 'Lets tenant admins add custom classifications beyond the 8 defaults.' },
            { key: 'allowVariantTrackingOverride', label: 'Allow Variant Tracking Override', desc: 'Variants inherit parent tracking by default; allow SKU-level overrides.' },
            { key: 'allowDispatchExpiredStock', label: 'Allow Expired Stock Dispatch Exception', desc: 'Permits dispatch of expired batches ONLY with an explicit audited exception reason.' },
            { key: 'allowDispatchQuarantinedBatch', label: 'Allow Quarantined Batch Exception', desc: 'Permits dispatch of quarantined lots ONLY with an explicit audited exception reason.' }
          ].map((sw) => (
            <div key={sw.key} className="p-3.5 border border-slate-200 flex items-start justify-between gap-3">
              <div>
                <p className="font-bold text-slate-900">{sw.label}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{sw.desc}</p>
              </div>
              <ToggleSwitch
                size="sm"
                checked={Boolean(form[sw.key as keyof InventorySettings])}
                onChange={(n) => setForm({ ...form, [sw.key]: n })}
              />
            </div>
          ))}
        </div>
      </SectionCard>

      <div className="bg-slate-50 border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-600">
          <Database className="w-4 h-4 text-slate-500" />
          <span>Running in <strong>Local Mode (Zero Initial Data)</strong>. Connect /api/v1/inventory endpoints when the backend is ready.</span>
        </div>
        <button type="button" onClick={onResetDemo} className="px-3.5 py-2 border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 font-bold flex items-center gap-1.5">
          <RotateCcw className="w-3.5 h-3.5" /> Reset to Zero
        </button>
      </div>
    </form>
  );
};
