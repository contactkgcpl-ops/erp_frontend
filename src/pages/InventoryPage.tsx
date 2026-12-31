import React, { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Boxes,
  Package,
  CalendarClock,
  Hash,
  ArrowDownLeft,
  ArrowUpRight,
  ClipboardList,
  ArrowLeftRight,
  AlertTriangle,
  FileSpreadsheet,
  Database,
  Settings2,
  Plus
} from 'lucide-react';
import {
  loadInventoryDb,
  resetInventoryDb,
  restoreProduct
} from '../modules/inventory/inventoryService';
import { InventoryDatabase, Product } from '../modules/inventory/types';
import { ToastBar } from '../modules/inventory/components/InventoryUI';
import { InventoryDashboardTab } from '../modules/inventory/components/InventoryDashboardTab';
import { ProductListTab } from '../modules/inventory/components/ProductListTab';
import { ProductFormView } from '../modules/inventory/components/ProductFormView';
import { ProductDetailView } from '../modules/inventory/components/ProductDetailView';
import { BatchesTab, SerialsTab } from '../modules/inventory/components/BatchesSerialsTab';
import {
  AdjustmentsTab,
  AlertsTab,
  InwardTab,
  LedgerTab,
  OutwardTab,
  ReportsTab
} from '../modules/inventory/components/OperationsTabs';
import { InventorySettingsTab, MastersTab } from '../modules/inventory/components/MastersSettingsTabs';
import { StockActionModals } from '../modules/inventory/components/StockActionModals';

const TABS = [
  { key: 'dashboard', label: 'Dashboard', icon: Boxes },
  { key: 'products', label: 'Products', icon: Package },
  { key: 'batches', label: 'Batches', icon: CalendarClock },
  { key: 'serials', label: 'Serials', icon: Hash },
  { key: 'inward', label: 'Inward', icon: ArrowDownLeft },
  { key: 'outward', label: 'Outward', icon: ArrowUpRight },
  { key: 'ledger', label: 'Ledger', icon: ClipboardList },
  { key: 'adjustments', label: 'Adjust', icon: ArrowLeftRight },
  { key: 'alerts', label: 'Alerts', icon: AlertTriangle },
  { key: 'reports', label: 'Reports', icon: FileSpreadsheet },
  { key: 'masters', label: 'Masters', icon: Database },
  { key: 'settings', label: 'Settings', icon: Settings2 }
] as const;

export const InventoryPage: React.FC = () => {
  const { tab, productId, mode } = useParams<{ tab?: string; productId?: string; mode?: string }>();
  const navigate = useNavigate();

  const [db, setDb] = useState<InventoryDatabase>(() => loadInventoryDb());
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [activeModal, setActiveModal] = useState<null | 'opening' | 'inward' | 'dispatch' | 'adjustment' | 'transfer'>(null);
  const [modalProductId, setModalProductId] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Product | null>(null);

  const showToast = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast((cur) => (cur?.message === message ? null : cur)), 4500);
  }, []);

  const refresh = useCallback(
    (msg?: string, type: 'success' | 'error' | 'info' = 'success') => {
      setDb(loadInventoryDb());
      if (msg) showToast(type, msg);
    },
    [showToast]
  );

  // Nested Product Create / Detail / Edit views
  const isCreateRoute = tab === 'products' && productId === 'new';
  const isEditRoute = Boolean(productId && productId !== 'new' && mode === 'edit');
  const isDetailRoute = Boolean(productId && productId !== 'new' && !mode);
  const activeTab = TABS.some((t) => t.key === tab) ? (tab as string) : 'dashboard';
  const currentProduct = productId && productId !== 'new' ? db.products.find((p) => p.id === productId) : undefined;

  const lowStockBadge = db.products.filter(
    (p) => !p.isArchived && p.trackingConfig.trackInventory && p.trackingConfig.lowStockAlert
  ).length;

  const expiredBadge = db.batches.filter(
    (b) => Number(b.availableQty) > 0 && (b.status === 'EXPIRED' || b.status === 'NEAR_EXPIRY')
  ).length;

  if (isCreateRoute) {
    return (
      <>
        <ProductFormView
          db={db}
          onCancel={() => navigate('/inventory/products')}
          onSaved={(newId, msg, warn) => {
            refresh(warn ? `${msg} (${warn})` : msg);
            navigate(`/inventory/products/${newId}`);
          }}
        />
        <ToastBar toast={toast} onClose={() => setToast(null)} />
      </>
    );
  }

  if (isEditRoute && currentProduct) {
    return (
      <>
        <ProductFormView
          db={db}
          editingProduct={currentProduct}
          onCancel={() => navigate(`/inventory/products/${currentProduct.id}`)}
          onSaved={(id, msg, warn) => {
            refresh(warn ? `${msg} (${warn})` : msg);
            navigate(`/inventory/products/${id}`);
          }}
        />
        <ToastBar toast={toast} onClose={() => setToast(null)} />
      </>
    );
  }

  if (isDetailRoute && currentProduct) {
    return (
      <>
        <ProductDetailView
          db={db}
          product={currentProduct}
          onBack={() => navigate('/inventory/products')}
          onEdit={() => navigate(`/inventory/products/${currentProduct.id}/edit`)}
          onArchive={() => setArchiveTarget(currentProduct)}
          onRestore={() => {
            restoreProduct(currentProduct.id);
            refresh(`"${currentProduct.name}" restored as Inactive.`);
          }}
          onOpeningStock={(pid) => {
            setModalProductId(pid);
            setActiveModal('opening');
          }}
          onDbChange={(msg) => refresh(msg)}
          onError={(msg) => showToast('error', msg)}
        />
        <StockActionModals
          db={db}
          activeModal={activeModal}
          preselectedProductId={modalProductId}
          archiveTarget={archiveTarget}
          onClose={() => {
            setActiveModal(null);
            setModalProductId(null);
          }}
          onCloseArchive={() => setArchiveTarget(null)}
          onSuccess={(msg) => refresh(msg)}
        />
        <ToastBar toast={toast} onClose={() => setToast(null)} />
      </>
    );
  }

  return (
    <div className="space-y-5 pb-12">
      {/* Module Header Strip */}
      <div className="bg-white border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Boxes className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-black tracking-tight text-slate-900">Inventory & Product Master</h1>
              <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-300">
                Awaiting API Integration
              </span>
            </div>
            <p className="text-[11px] text-slate-500">Salvin CRM BRD v1.0 · Ready for /api/v1/inventory backend integration</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => { setModalProductId(null); setActiveModal('inward'); }}
            className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5"
          >
            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" /> Inward (GRN)
          </button>
          <button
            onClick={() => { setModalProductId(null); setActiveModal('dispatch'); }}
            className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5"
          >
            <ArrowUpRight className="w-3.5 h-3.5 text-blue-600" /> Dispatch
          </button>
          <button
            onClick={() => navigate('/inventory/products/new')}
            className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> New Product
          </button>
        </div>
      </div>

      {/* Horizontal Tab Rail */}
      <div className="bg-white border border-slate-200 overflow-x-auto">
        <div className="flex flex-wrap xl:flex-nowrap">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            const badge =
              t.key === 'batches' && expiredBadge > 0
                ? { val: expiredBadge, cls: 'bg-rose-600 text-white' }
                : t.key === 'alerts' && lowStockBadge > 0
                ? { val: lowStockBadge, cls: 'bg-amber-500 text-white' }
                : null;
            return (
              <button
                key={t.key}
                onClick={() => navigate(`/inventory/${t.key}`)}
                className={`flex items-center gap-1.5 px-3 py-2.5 text-[11px] font-bold border-b-2 transition-colors whitespace-nowrap ${
                  active
                    ? 'border-blue-600 text-blue-700 bg-blue-50/50'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                <span>{t.label}</span>
                {badge && (
                  <span className={`px-1 py-0.5 text-[9px] font-mono leading-none ${badge.cls}`}>{badge.val}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active View */}
      {activeTab === 'dashboard' && (
        <InventoryDashboardTab
          db={db}
          onNavigateTab={(t) => navigate(`/inventory/${t}`)}
          onOpenProduct={(id) => navigate(`/inventory/products/${id}`)}
          onNewProduct={() => navigate('/inventory/products/new')}
          onOpenInward={() => { setModalProductId(null); setActiveModal('inward'); }}
          onOpenDispatch={() => { setModalProductId(null); setActiveModal('dispatch'); }}
        />
      )}

      {activeTab === 'products' && (
        <ProductListTab
          db={db}
          onNewProduct={() => navigate('/inventory/products/new')}
          onViewProduct={(id) => navigate(`/inventory/products/${id}`)}
          onEditProduct={(id) => navigate(`/inventory/products/${id}/edit`)}
          onArchiveProduct={(p) => setArchiveTarget(p)}
          onRestoreProduct={(id) => {
            restoreProduct(id);
            refresh('Product restored as Inactive.');
          }}
        />
      )}

      {activeTab === 'batches' && (
        <BatchesTab
          db={db}
          onOpenProduct={(id) => navigate(`/inventory/products/${id}`)}
          onChanged={(msg) => refresh(msg)}
        />
      )}

      {activeTab === 'serials' && (
        <SerialsTab
          db={db}
          onOpenProduct={(id) => navigate(`/inventory/products/${id}`)}
          onChanged={(msg) => refresh(msg)}
        />
      )}

      {activeTab === 'inward' && (
        <InwardTab
          db={db}
          onOpenInward={() => { setModalProductId(null); setActiveModal('inward'); }}
        />
      )}

      {activeTab === 'outward' && (
        <OutwardTab
          db={db}
          onOpenDispatch={() => { setModalProductId(null); setActiveModal('dispatch'); }}
          onChanged={(msg) => refresh(msg)}
        />
      )}

      {activeTab === 'ledger' && <LedgerTab db={db} />}

      {activeTab === 'adjustments' && (
        <AdjustmentsTab
          onOpenOpening={() => { setModalProductId(null); setActiveModal('opening'); }}
          onOpenAdjustment={() => { setModalProductId(null); setActiveModal('adjustment'); }}
          onOpenTransfer={() => { setModalProductId(null); setActiveModal('transfer'); }}
        />
      )}

      {activeTab === 'alerts' && (
        <AlertsTab
          db={db}
          onOpenProduct={(id) => navigate(`/inventory/products/${id}`)}
          onOpenInward={() => { setModalProductId(null); setActiveModal('inward'); }}
        />
      )}

      {activeTab === 'reports' && <ReportsTab db={db} onExported={(msg) => showToast('info', msg)} />}

      {activeTab === 'masters' && <MastersTab db={db} onChanged={(msg) => refresh(msg)} />}

      {activeTab === 'settings' && (
        <InventorySettingsTab
          db={db}
          onChanged={(msg) => refresh(msg)}
          onResetDemo={() => {
            setDb(resetInventoryDb());
            showToast('info', 'Demo inventory data reset to initial state.');
          }}
        />
      )}

      <StockActionModals
        db={db}
        activeModal={activeModal}
        preselectedProductId={modalProductId}
        archiveTarget={archiveTarget}
        onClose={() => {
          setActiveModal(null);
          setModalProductId(null);
        }}
        onCloseArchive={() => setArchiveTarget(null)}
        onSuccess={(msg) => refresh(msg)}
      />

      <ToastBar toast={toast} onClose={() => setToast(null)} />
    </div>
  );
};
