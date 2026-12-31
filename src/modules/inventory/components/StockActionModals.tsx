import React, { useEffect, useState } from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import { InventoryDatabase, Product } from '../types';
import {
  archiveProduct,
  postAdjustment,
  postDispatch,
  postInwardGrn,
  postOpeningStock,
  postTransfer
} from '../inventoryService';
import { ModalShell } from './InventoryUI';

export const StockActionModals: React.FC<{
  db: InventoryDatabase;
  activeModal: null | 'opening' | 'inward' | 'dispatch' | 'adjustment' | 'transfer';
  preselectedProductId?: string | null;
  archiveTarget: Product | null;
  onClose: () => void;
  onCloseArchive: () => void;
  onSuccess: (msg: string) => void;
}> = ({ db, activeModal, preselectedProductId, archiveTarget, onClose, onCloseArchive, onSuccess }) => {
  const eligibleProducts = db.products.filter((p) => !p.isArchived && p.trackingConfig.trackInventory);
  const defaultProductId = preselectedProductId || eligibleProducts[0]?.id || '';
  const defaultWarehouseId = db.warehouses.find((w) => w.isDefault)?.id || db.warehouses[0]?.id || '';

  const [productId, setProductId] = useState(defaultProductId);
  const [variantId, setVariantId] = useState('');
  const [warehouseId, setWarehouseId] = useState(defaultWarehouseId);
  const [toWarehouseId, setToWarehouseId] = useState(db.warehouses[1]?.id || defaultWarehouseId);
  const [qty, setQty] = useState('10');
  const [acceptedQty, setAcceptedQty] = useState('10');
  const [rejectedQty, setRejectedQty] = useState('0');
  const [unitCost, setUnitCost] = useState('0');
  const [batchNumber, setBatchNumber] = useState('');
  const [supplierBatchRef, setSupplierBatchRef] = useState('');
  const [mfgDate, setMfgDate] = useState(new Date().toISOString().split('T')[0]);
  const [expiryDate, setExpiryDate] = useState('');
  const [serialInput, setSerialInput] = useState('');
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [refNo, setRefNo] = useState('');
  const [partyName, setPartyName] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [carrier, setCarrier] = useState('');
  const [adjType, setAdjType] = useState<'POSITIVE' | 'NEGATIVE'>('POSITIVE');
  const [reason, setReason] = useState('PHYSICAL_AUDIT');
  const [exceptionReason, setExceptionReason] = useState('');
  const [notes, setNotes] = useState('');
  const [archiveReason, setArchiveReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selectedProduct = db.products.find((p) => p.id === productId);
  const productVariants = db.variants.filter((v) => v.productId === productId && v.status !== 'ARCHIVED');
  const availableBatches = db.batches.filter(
    (b) => b.productId === productId && b.variantId === variantId && b.warehouseId === warehouseId && Number(b.availableQty) > 0
  );
  const availableSerials = db.serials.filter(
    (s) => s.productId === productId && s.variantId === variantId && (s.status === 'IN_STOCK' || s.status === 'RESERVED')
  );

  useEffect(() => {
    if (activeModal) {
      setError(null);
      const pid = preselectedProductId || eligibleProducts[0]?.id || '';
      setProductId(pid);
      setWarehouseId(defaultWarehouseId);
      setBatchNumber('');
      setExpiryDate('');
      setSerialInput('');
      setExceptionReason('');
      setNotes('');
    }
  }, [activeModal, preselectedProductId]);

  useEffect(() => {
    const firstVar = db.variants.find((v) => v.productId === productId && v.status !== 'ARCHIVED');
    setVariantId(firstVar?.id || '');
    setUnitCost(firstVar?.purchasePrice || '0');
    setSelectedBatchId('');
  }, [productId, db.variants]);

  const parseSerials = () =>
    serialInput
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (activeModal === 'opening') {
        postOpeningStock({
          productId,
          variantId,
          warehouseId,
          quantity: qty,
          unitCost,
          batchNumber,
          manufacturingDate: mfgDate,
          expiryDate: expiryDate || undefined,
          serialNumbers: parseSerials(),
          notes
        });
        onSuccess('Opening stock posted to immutable stock ledger.');
      } else if (activeModal === 'inward') {
        postInwardGrn({
          grnNumber: refNo,
          poReference: 'PO-2026-DIRECT',
          supplierName: partyName || 'Vendor',
          challanNumber: 'DC-' + Math.floor(1000 + Math.random() * 9000),
          warehouseId,
          receivedDate: new Date().toISOString().split('T')[0],
          productId,
          variantId,
          receivedQty: qty,
          acceptedQty,
          rejectedQty,
          unitCost,
          batchNumber,
          supplierBatchRef,
          manufacturingDate: mfgDate,
          expiryDate: expiryDate || undefined,
          serialNumbers: parseSerials(),
          notes
        });
        onSuccess('GRN Inward recorded! Balances, batches, serials & ledger updated.');
      } else if (activeModal === 'dispatch') {
        postDispatch({
          salesOrderRef: refNo || 'SO-DIRECT',
          customerName: partyName || 'Customer',
          warehouseId,
          dispatchDate: new Date().toISOString().split('T')[0],
          vehicleNumber: vehicle,
          carrierName: carrier,
          trackingNumber: '',
          productId,
          variantId,
          dispatchQty: qty,
          batchId: selectedBatchId || undefined,
          serialNumbers: parseSerials(),
          exceptionReason: exceptionReason || undefined,
          notes
        });
        onSuccess('Dispatch recorded! Stock & warranty records updated.');
      } else if (activeModal === 'adjustment') {
        postAdjustment({ productId, variantId, warehouseId, type: adjType, quantity: qty, unitCost, reason, notes });
        onSuccess('Audit adjustment posted to ledger.');
      } else if (activeModal === 'transfer') {
        postTransfer({ productId, variantId, fromWarehouseId: warehouseId, toWarehouseId, quantity: qty, notes });
        onSuccess('Inter-warehouse stock transfer posted.');
      }
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Transaction failed validation.');
    }
  };

  const titleMap: Record<string, string> = {
    opening: 'Post Controlled Opening Stock',
    inward: 'Record Stock Inward (GRN)',
    dispatch: 'Record Stock Outward (Dispatch)',
    adjustment: 'Physical Audit Stock Adjustment',
    transfer: 'Inter-Warehouse Stock Transfer'
  };

  return (
    <>
      <ModalShell
        open={Boolean(activeModal)}
        onClose={onClose}
        title={activeModal ? titleMap[activeModal] : ''}
        subtitle="Enforces BRD rules: non-tracked & archived items blocked, batch/expiry/serial validations active."
        widthClass="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-300 text-rose-800 flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="font-bold text-slate-700 block mb-1">Product *</label>
              <select required value={productId} onChange={(e) => setProductId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 bg-white">
                {eligibleProducts.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.productCode})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">SKU / Variant *</label>
              <select required value={variantId} onChange={(e) => setVariantId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 bg-white font-mono">
                {productVariants.map((v) => (
                  <option key={v.id} value={v.id}>{v.sku} — {v.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">{activeModal === 'transfer' ? 'From Warehouse *' : 'Warehouse *'}</label>
              <select required value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 bg-white">
                {db.warehouses.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>

            {activeModal === 'transfer' && (
              <div className="sm:col-span-2">
                <label className="font-bold text-slate-700 block mb-1">To Destination Warehouse *</label>
                <select required value={toWarehouseId} onChange={(e) => setToWarehouseId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 bg-white">
                  {db.warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
            )}

            {activeModal === 'inward' && (
              <>
                <div><label className="font-bold text-slate-700 block mb-1">GRN Number (auto if blank)</label><input value={refNo} onChange={(e) => setRefNo(e.target.value)} placeholder="GRN-2026-0120" className="w-full px-3 py-2 border border-slate-300 font-mono" /></div>
                <div><label className="font-bold text-slate-700 block mb-1">Supplier Name *</label><input required value={partyName} onChange={(e) => setPartyName(e.target.value)} placeholder="Supplier / Vendor" className="w-full px-3 py-2 border border-slate-300" /></div>
                <div><label className="font-bold text-slate-700 block mb-1">Received Qty *</label><input type="number" step="0.001" required value={qty} onChange={(e) => { setQty(e.target.value); setAcceptedQty(e.target.value); }} className="w-full px-3 py-2 border border-slate-300 font-mono" /></div>
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="font-bold text-emerald-700 block mb-1">Accepted *</label><input type="number" step="0.001" required value={acceptedQty} onChange={(e) => setAcceptedQty(e.target.value)} className="w-full px-2 py-2 border border-slate-300 font-mono" /></div>
                  <div><label className="font-bold text-rose-700 block mb-1">Rejected</label><input type="number" step="0.001" value={rejectedQty} onChange={(e) => setRejectedQty(e.target.value)} className="w-full px-2 py-2 border border-slate-300 font-mono" /></div>
                </div>
              </>
            )}

            {activeModal === 'dispatch' && (
              <>
                <div><label className="font-bold text-slate-700 block mb-1">Sales Order Ref</label><input value={refNo} onChange={(e) => setRefNo(e.target.value)} placeholder="SO-2026-0901" className="w-full px-3 py-2 border border-slate-300 font-mono" /></div>
                <div><label className="font-bold text-slate-700 block mb-1">Customer Name *</label><input required value={partyName} onChange={(e) => setPartyName(e.target.value)} placeholder="Customer" className="w-full px-3 py-2 border border-slate-300" /></div>
                <div><label className="font-bold text-slate-700 block mb-1">Vehicle #</label><input value={vehicle} onChange={(e) => setVehicle(e.target.value)} placeholder="GJ-01-XX-1234" className="w-full px-3 py-2 border border-slate-300 font-mono" /></div>
                <div><label className="font-bold text-slate-700 block mb-1">Carrier</label><input value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder="BlueDart / VRL" className="w-full px-3 py-2 border border-slate-300" /></div>
              </>
            )}

            {activeModal === 'adjustment' && (
              <>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Adjustment Direction</label>
                  <select value={adjType} onChange={(e) => setAdjType(e.target.value as any)} className="w-full px-3 py-2 border border-slate-300 bg-white">
                    <option value="POSITIVE">POSITIVE (+ Add stock)</option>
                    <option value="NEGATIVE">NEGATIVE (− Deduct stock)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Audit Reason</label>
                  <select value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-2 border border-slate-300 bg-white">
                    <option value="PHYSICAL_AUDIT">Physical Audit Count</option>
                    <option value="DAMAGE">Damage / Breakage</option>
                    <option value="SHRINKAGE">Moisture / Shrinkage</option>
                    <option value="EXPIRY_WRITEOFF">Expiry Write-Off</option>
                  </select>
                </div>
              </>
            )}

            {activeModal !== 'inward' && (
              <div><label className="font-bold text-slate-700 block mb-1">Quantity *</label><input type="number" step="0.001" required value={qty} onChange={(e) => setQty(e.target.value)} className="w-full px-3 py-2 border border-slate-300 font-mono" /></div>
            )}

            {(activeModal === 'opening' || activeModal === 'inward' || activeModal === 'adjustment') && (
              <div><label className="font-bold text-slate-700 block mb-1">Unit Cost</label><input type="number" step="0.01" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className="w-full px-3 py-2 border border-slate-300 font-mono" /></div>
            )}
          </div>

          {/* Batch / Expiry inputs */}
          {selectedProduct?.trackingConfig.batchTracking && (activeModal === 'opening' || activeModal === 'inward') && (
            <div className="p-3 bg-blue-50/50 border border-blue-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2 flex items-center gap-1.5 text-[11px] font-bold text-blue-900">
                <Info className="w-3.5 h-3.5" /> Batch & Expiry Tracking Required
              </div>
              <div><label className="font-bold text-slate-700 block mb-1">Batch / Lot Number *</label><input required value={batchNumber} onChange={(e) => setBatchNumber(e.target.value)} placeholder="B-2026-1299" className="w-full px-2.5 py-1.5 border border-slate-300 bg-white font-mono" /></div>
              {activeModal === 'inward' && (
                <div><label className="font-bold text-slate-700 block mb-1">Supplier Batch Ref</label><input value={supplierBatchRef} onChange={(e) => setSupplierBatchRef(e.target.value)} placeholder="Optional" className="w-full px-2.5 py-1.5 border border-slate-300 bg-white font-mono" /></div>
              )}
              {selectedProduct.trackingConfig.expiryTracking && (
                <>
                  <div><label className="font-bold text-slate-700 block mb-1">Mfg Date</label><input type="date" value={mfgDate} onChange={(e) => setMfgDate(e.target.value)} className="w-full px-2.5 py-1.5 border border-slate-300 bg-white font-mono" /></div>
                  <div><label className="font-bold text-slate-700 block mb-1">Expiry Date *</label><input type="date" required value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="w-full px-2.5 py-1.5 border border-slate-300 bg-white font-mono" /></div>
                </>
              )}
            </div>
          )}

          {selectedProduct?.trackingConfig.batchTracking && activeModal === 'dispatch' && (
            <div className="p-3 bg-blue-50/50 border border-blue-200 space-y-2">
              <label className="font-bold text-slate-700 block">Select Batch to Dispatch *</label>
              <select required value={selectedBatchId} onChange={(e) => setSelectedBatchId(e.target.value)} className="w-full px-2.5 py-1.5 border border-slate-300 bg-white font-mono">
                <option value="">Choose batch...</option>
                {availableBatches.map((b) => (
                  <option key={b.id} value={b.id}>{b.batchNumber} — Avail: {b.availableQty} · {b.status}{b.expiryDate ? ` · Exp: ${b.expiryDate}` : ''}</option>
                ))}
              </select>
              <input value={exceptionReason} onChange={(e) => setExceptionReason(e.target.value)} placeholder="Authorized exception reason (only if policy allows expired/quarantined batch)" className="w-full px-2.5 py-1.5 border border-slate-300 bg-white text-[11px]" />
            </div>
          )}

          {selectedProduct?.trackingConfig.serialTracking && (activeModal === 'opening' || activeModal === 'inward' || activeModal === 'dispatch') && (
            <div className="p-3 bg-indigo-50/50 border border-indigo-200 space-y-1.5">
              <label className="font-bold text-indigo-900 block">Serial Numbers * (comma or newline separated)</label>
              <textarea rows={2} required value={serialInput} onChange={(e) => setSerialInput(e.target.value)} placeholder={activeModal === 'dispatch' ? `Available: ${availableSerials.map((s) => s.serialNumber).slice(0, 4).join(', ')}` : 'SN-001, SN-002...'} className="w-full px-2.5 py-1.5 border border-slate-300 bg-white font-mono" />
              {activeModal === 'dispatch' && availableSerials.length > 0 && (
                <p className="text-[10px] text-indigo-700">Available: {availableSerials.map((s) => s.serialNumber).join(', ')}</p>
              )}
            </div>
          )}

          <div>
            <label className="font-bold text-slate-700 block mb-1">Notes</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional remarks..." className="w-full px-3 py-2 border border-slate-300" />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={onClose} className="px-4 py-2 border border-slate-300 font-semibold text-slate-700">Cancel</button>
            <button type="submit" className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold">Post Transaction</button>
          </div>
        </form>
      </ModalShell>

      <ModalShell open={Boolean(archiveTarget)} onClose={onCloseArchive} title={`Archive Product — ${archiveTarget?.name}`} widthClass="max-w-md">
        <div className="space-y-3 text-xs">
          <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900">
            Archived products cannot be selected for new PO/SO/stock transactions, while all historical ledger entries & snapshots remain fully preserved.
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1">Archive Reason *</label>
            <input value={archiveReason} onChange={(e) => setArchiveReason(e.target.value)} placeholder="e.g. Discontinued seasonal line" className="w-full px-3 py-2 border border-slate-300" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={onCloseArchive} className="px-4 py-2 border border-slate-300 font-semibold">Cancel</button>
            <button
              onClick={() => {
                if (!archiveTarget) return;
                archiveProduct(archiveTarget.id, archiveReason || 'Archived by user');
                setArchiveReason('');
                onCloseArchive();
                onSuccess(`Product "${archiveTarget.name}" archived.`);
              }}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold"
            >
              Archive Product
            </button>
          </div>
        </div>
      </ModalShell>
    </>
  );
};
