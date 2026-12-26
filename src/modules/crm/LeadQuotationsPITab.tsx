import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Plus,
  Send,
  Download,
  CheckCircle2,
  Receipt,
  ShoppingBag,
  Trash2,
  Loader2,
  Mail,
  FilePlus2,
  CreditCard,
  Copy,
  AlertCircle
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Lead } from './types';

interface LineItemDraft {
  productName: string;
  productCode: string;
  hsnCode: string;
  quantity: number | string;
  unit: string;
  unitRate: number | string;
  discountPercent: number | string;
  taxRate: number | string;
}

interface LeadQuotationsPITabProps {
  lead: Lead;
  onRefreshLead: () => void;
}

const UNIT_OPTIONS = [
  { value: 'KG', label: 'KG (Kilogram)' },
  { value: 'GM', label: 'Gram (GM)' },
  { value: 'LTR', label: 'Liter (LTR)' },
  { value: 'ML', label: 'Milliliter (ML)' },
  { value: 'PCS', label: 'Piece (PCS)' },
  { value: 'BAG', label: 'Bag' },
  { value: 'BOX', label: 'Box' },
  { value: 'PACK', label: 'Pack' },
  { value: 'DOZEN', label: 'Dozen' },
  { value: 'TON', label: 'Ton' },
  { value: 'DRUM', label: 'Drum' }
];

const EMPTY_ITEM: LineItemDraft = {
  productName: '',
  productCode: '',
  hsnCode: '',
  quantity: 1,
  unit: 'KG',
  unitRate: 0,
  discountPercent: 0,
  taxRate: 18
};

export const LeadQuotationsPITab: React.FC<LeadQuotationsPITabProps> = ({ lead, onRefreshLead }) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const canCreateQuoteOrPi = hasPermission('CRM', 'CREATE');
  const canEditLeadFlow = hasPermission('CRM', 'EDIT');
  const canConvertOrder = hasPermission('CRM', 'EDIT') && hasPermission('ORDERS', 'CREATE');

  // Queries
  const { data: quoteRes, isLoading: loadingQuotes, refetch: refetchQuotes } = useQuery({
    queryKey: ['leadQuotations', lead.id],
    queryFn: async () => (await api.get(`/crm/leads/${lead.id}/quotations`)).data.data
  });

  const { data: pis = [], isLoading: loadingPIs, refetch: refetchPIs } = useQuery({
    queryKey: ['leadPIs', lead.id],
    queryFn: async () => (await api.get(`/crm/leads/${lead.id}/proforma-invoices`)).data.data
  });

  const quotations = quoteRes?.quotations || [];
  const emailLogs = quoteRes?.emailLogs || [];

  const refreshAll = () => {
    refetchQuotes();
    refetchPIs();
    onRefreshLead();
    queryClient.invalidateQueries({ queryKey: ['leads'] });
  };

  // ==========================================
  // QUOTATION BUILDER MODAL STATE
  // ==========================================
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [parentQuoteId, setParentQuoteId] = useState<string | undefined>(undefined);
  const [quoteForm, setQuoteForm] = useState({
    validUntil: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
    paymentTerms: '50% Advance, 50% Before Dispatch',
    deliveryTerms: 'Within 7-10 Working Days',
    termsAndConditions: '1. Prices are Ex-Works unless specified.\n2. GST extra as applicable.',
    notes: '',
    discountAmount: 0
  });
  const [quoteItems, setQuoteItems] = useState<LineItemDraft[]>([{ ...EMPTY_ITEM }]);

  const openCreateQuoteModal = (sourceQuote?: any) => {
    if (sourceQuote) {
      setParentQuoteId(sourceQuote.id);
      setQuoteForm({
        validUntil: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
        paymentTerms: sourceQuote.paymentTerms || '50% Advance, 50% Before Dispatch',
        deliveryTerms: sourceQuote.deliveryTerms || 'Within 7-10 Working Days',
        termsAndConditions: sourceQuote.termsAndConditions || '',
        notes: sourceQuote.notes || '',
        discountAmount: Number(sourceQuote.discountAmount || 0)
      });
      setQuoteItems(
        (sourceQuote.items || []).map((it: any) => ({
          productName: it.productName || '',
          productCode: it.productCode || '',
          hsnCode: it.hsnCode || '',
          quantity: Number(it.quantity || 1),
          unit: it.unit || 'KG',
          unitRate: Number(it.unitRate || 0),
          discountPercent: Number(it.discountPercent || 0),
          taxRate: Number(it.taxRate !== undefined ? it.taxRate : 18)
        }))
      );
    } else {
      setParentQuoteId(undefined);
      setQuoteForm({
        validUntil: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
        paymentTerms: '50% Advance, 50% Before Dispatch',
        deliveryTerms: 'Within 7-10 Working Days',
        termsAndConditions: '1. Prices are Ex-Works unless specified.\n2. GST extra as applicable.',
        notes: '',
        discountAmount: 0
      });
      const requirementLines = (lead.requirementDetails || '')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      setQuoteItems(
        requirementLines.length > 0
          ? requirementLines.map((line) => ({
              ...EMPTY_ITEM,
              productName: line.slice(0, 120)
            }))
          : [{ ...EMPTY_ITEM }]
      );
    }
    setQuoteModalOpen(true);
  };

  const createQuoteMutation = useMutation({
    mutationFn: async (payload: any) => (await api.post(`/crm/leads/${lead.id}/quotations`, payload)).data,
    onSuccess: () => {
      setQuoteModalOpen(false);
      refreshAll();
    },
    onError: (err: any) => alert(err.response?.data?.message || 'Failed to create quotation')
  });

  // ==========================================
  // SEND EMAIL MODAL STATE (QUOTATION / PI)
  // ==========================================
  const [emailModal, setEmailModal] = useState<{
    type: 'QUOTATION' | 'PI';
    id: string;
    refNo: string;
  } | null>(null);
  const [mailForm, setMailForm] = useState({
    toEmail: '',
    ccEmail: '',
    subject: '',
    message: '',
    includeConfirmButtons: true
  });

  const openSendMailModal = (type: 'QUOTATION' | 'PI', doc: any) => {
    const refNo = type === 'QUOTATION' ? doc.quotationNumber : doc.piNumber;
    const total = Number(type === 'QUOTATION' ? doc.totalAmount : doc.grandTotal);
    setMailForm({
      toEmail: lead.email || doc.customerEmail || '',
      ccEmail: '',
      subject:
        type === 'QUOTATION'
          ? `Quotation ${refNo} — ${lead.companyName}`
          : `Proforma Invoice ${refNo} — ${lead.companyName}`,
      message:
        type === 'QUOTATION'
          ? `Dear ${lead.contactPerson || lead.companyName},\n\nPlease find attached our Sales Quotation ${refNo} for ₹${total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}.\n\nKindly review and confirm so we can proceed further.`
          : `Dear ${lead.contactPerson || lead.companyName},\n\nPlease find attached Proforma Invoice ${refNo} (Grand Total: ₹${total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}, Advance Payable: ₹${Number(doc.advanceAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}).\n\nKindly share payment details once processed.`,
      includeConfirmButtons: true
    });
    setEmailModal({ type, id: doc.id, refNo });
  };

  const sendMailMutation = useMutation({
    mutationFn: async () => {
      if (!emailModal) return;
      const endpoint =
        emailModal.type === 'QUOTATION'
          ? `/crm/quotations/${emailModal.id}/send-email`
          : `/crm/proforma-invoices/${emailModal.id}/send-email`;
      return (
        await api.post(endpoint, {
          ...mailForm,
          frontendOrigin: window.location.origin
        })
      ).data;
    },
    onSuccess: (res: any) => {
      alert(res?.message || 'Email sent successfully!');
      setEmailModal(null);
      refreshAll();
    },
    onError: (err: any) => alert(err.response?.data?.message || 'Failed to send email')
  });

  // ==========================================
  // MANUAL CONFIRMATION & OPTIONAL CUSTOMER PO MODAL
  // ==========================================
  const [confirmModal, setConfirmModal] = useState<{ mode: 'CONFIRM' | 'PO'; quote: any } | null>(null);
  const [poForm, setPoForm] = useState({
    customerPoNumber: '',
    customerPoDate: new Date().toISOString().split('T')[0],
    remarks: ''
  });

  const confirmPoMutation = useMutation({
    mutationFn: async () => {
      if (!confirmModal) return;
      if (confirmModal.mode === 'CONFIRM') {
        return (await api.post(`/crm/quotations/${confirmModal.quote.id}/confirm`, poForm)).data;
      }
      return (await api.patch(`/crm/quotations/${confirmModal.quote.id}/po`, poForm)).data;
    },
    onSuccess: (res: any) => {
      alert(res?.message || 'Updated successfully!');
      setConfirmModal(null);
      refreshAll();
    },
    onError: (err: any) => alert(err.response?.data?.message || 'Operation failed')
  });

  // ==========================================
  // GENERATE PI MODAL & RECORD PAYMENT MODAL
  // ==========================================
  const [piModal, setPiModal] = useState<{ quote?: any } | null>(null);
  const [piForm, setPiForm] = useState({
    advancePercent: 50,
    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
    customerPoNumber: '',
    customerPoDate: '',
    bankDetails: '',
    notes: ''
  });

  const createPiMutation = useMutation({
    mutationFn: async () => {
      if (!piModal) return;
      return (
        await api.post('/crm/proforma-invoices', {
          leadId: lead.id,
          quotationId: piModal.quote?.id,
          advancePercent: Number(piForm.advancePercent),
          dueDate: piForm.dueDate || undefined,
          customerPoNumber: piForm.customerPoNumber.trim() || undefined,
          customerPoDate: piForm.customerPoDate || undefined,
          bankDetails: piForm.bankDetails.trim() || undefined,
          notes: piForm.notes.trim() || undefined
        })
      ).data;
    },
    onSuccess: () => {
      setPiModal(null);
      refreshAll();
    },
    onError: (err: any) => alert(err.response?.data?.message || 'Failed to generate Proforma Invoice')
  });

  const [payModal, setPayModal] = useState<any | null>(null);
  const [payForm, setPayForm] = useState({ amount: '', remarks: '' });

  const recordPayMutation = useMutation({
    mutationFn: async () => {
      if (!payModal) return;
      return (
        await api.patch(`/crm/proforma-invoices/${payModal.id}/payment`, {
          amount: Number(payForm.amount),
          remarks: payForm.remarks
        })
      ).data;
    },
    onSuccess: () => {
      setPayModal(null);
      refreshAll();
    },
    onError: (err: any) => alert(err.response?.data?.message || 'Failed to record payment')
  });

  const convertOrderMutation = useMutation({
    mutationFn: async (opts: { quotationId?: string; proformaInvoiceId?: string }) => {
      const endpoint = opts.proformaInvoiceId
        ? `/crm/proforma-invoices/${opts.proformaInvoiceId}/convert-to-order`
        : `/crm/quotations/${opts.quotationId}/convert-to-order`;
      return (await api.post(endpoint, {})).data;
    },
    onSuccess: (res: any) => {
      alert(res?.message || 'Sales Order created!');
      refreshAll();
      if (res?.data?.id) {
        navigate(`/orders/${res.data.id}`);
      }
    },
    onError: (err: any) => alert(err.response?.data?.message || 'Failed to convert to Sales Order')
  });

  const downloadBlob = async (url: string, filename: string) => {
    try {
      const response = await api.get(url, { responseType: 'blob' });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const link = document.createElement('a');
      link.href = window.URL.createObjectURL(blob);
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      alert('Failed to download PDF');
    }
  };

  const calculateQuoteDraftTotal = () => {
    let sub = 0;
    let tax = 0;
    quoteItems.forEach((it) => {
      const gross = (Number(it.quantity) || 0) * (Number(it.unitRate) || 0);
      const disc = gross * ((Number(it.discountPercent) || 0) / 100);
      const taxable = Math.max(0, gross - disc);
      sub += taxable;
      tax += taxable * ((Number(it.taxRate) || 0) / 100);
    });
    return Math.max(0, sub + tax - (Number(quoteForm.discountAmount) || 0));
  };

  return (
    <div className="space-y-6 text-xs">
      {/* 1. SALES QUOTATIONS SECTION */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
              <FileText className="w-4 h-4 text-blue-600" />
              <span>Sales Quotations &amp; Mail Confirmation</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Create quotation, email PDF directly to customer, confirm via Email Link or Manual, and attach optional PO.
            </p>
          </div>
          {lead.status !== 'CONVERTED' && canCreateQuoteOrPi && (
            <button
              type="button"
              onClick={() => openCreateQuoteModal()}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Quotation</span>
            </button>
          )}
        </div>

        {loadingQuotes ? (
          <div className="py-8 text-center text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1" /> Loading quotations...
          </div>
        ) : quotations.length === 0 ? (
          <div className="p-6 bg-slate-50 border border-slate-200 rounded-xl text-center text-slate-500">
            No quotations created yet. Click <strong>&quot;Create Quotation&quot;</strong> above to prepare an offer for this lead.
          </div>
        ) : (
          <div className="space-y-3">
            {quotations.map((q: any) => (
              <div key={q.id} className="p-4 border border-slate-200 rounded-xl bg-slate-50/50 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-sm text-blue-700">{q.quotationNumber}</span>
                      {q.revisionNo > 1 && (
                        <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                          Rev {q.revisionNo}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase border ${
                          q.status === 'ACCEPTED' || q.status === 'CONVERTED'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : q.status === 'SENT'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : q.status === 'REVISION_REQUESTED'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        {q.status}
                      </span>
                      {q.confirmationType && (
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-semibold">
                          Confirmed via {q.confirmationType === 'EMAIL_LINK' ? 'Customer Email Link' : 'Manual Entry'}
                        </span>
                      )}
                      {q.customerPoNumber && (
                        <span className="px-2 py-0.5 bg-purple-50 text-purple-800 border border-purple-200 font-mono text-[10px] font-bold">
                          PO: {q.customerPoNumber}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Date: {new Date(q.quotationDate).toLocaleDateString('en-IN')} • Valid Until:{' '}
                      {new Date(q.validUntil).toLocaleDateString('en-IN')}
                      {q.sentToEmail && ` • Last mailed to: ${q.sentToEmail}`}
                    </p>
                    {q.confirmationRemarks && (
                      <p className="text-[11px] text-slate-700 mt-1 italic">
                        Remarks: &quot;{q.confirmationRemarks}&quot;
                      </p>
                    )}
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Grand Total</span>
                    <span className="text-base font-black font-mono text-slate-900">
                      ₹{Number(q.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                {/* Items summary pills */}
                <div className="flex flex-wrap gap-1.5">
                  {(q.items || []).map((it: any) => (
                    <span
                      key={it.id}
                      className="px-2 py-0.5 bg-white border border-slate-200 text-[11px] text-slate-700"
                    >
                      {it.productName} — <strong>{it.quantity} {it.unit}</strong> @ ₹{Number(it.unitRate).toFixed(2)}
                    </span>
                  ))}
                </div>

                {/* Action buttons */}
                <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadBlob(`/crm/quotations/${q.id}/pdf`, `${q.quotationNumber}.pdf`)}
                    className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold rounded-md"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>PDF</span>
                  </button>

                  {q.confirmationToken && (
                    <button
                      type="button"
                      onClick={() => {
                        const url = `${window.location.origin}/quotation-confirm/${q.confirmationToken}`;
                        navigator.clipboard?.writeText(url);
                        alert(`Customer confirmation link copied:\n${url}`);
                      }}
                      className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold rounded-md"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Confirm Link</span>
                    </button>
                  )}

                  {q.status !== 'CONVERTED' && (
                    <>
                      {canEditLeadFlow && (
                        <button
                          type="button"
                          onClick={() => openSendMailModal('QUOTATION', q)}
                          className="inline-flex items-center space-x-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-md"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Send Mail</span>
                        </button>
                      )}

                      {q.status !== 'ACCEPTED' && canEditLeadFlow && (
                        <button
                          type="button"
                          onClick={() => {
                            setPoForm({
                              customerPoNumber: q.customerPoNumber || '',
                              customerPoDate: new Date().toISOString().split('T')[0],
                              remarks: ''
                            });
                            setConfirmModal({ mode: 'CONFIRM', quote: q });
                          }}
                          className="inline-flex items-center space-x-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-md"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Manual Confirm</span>
                        </button>
                      )}

                      {canEditLeadFlow && (
                        <button
                          type="button"
                          onClick={() => {
                            setPoForm({
                              customerPoNumber: q.customerPoNumber || '',
                              customerPoDate: q.customerPoDate
                                ? new Date(q.customerPoDate).toISOString().split('T')[0]
                                : new Date().toISOString().split('T')[0],
                              remarks: ''
                            });
                            setConfirmModal({ mode: 'PO', quote: q });
                          }}
                          className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-purple-50 border border-purple-200 hover:bg-purple-100 text-purple-800 font-semibold rounded-md"
                        >
                          <FilePlus2 className="w-3.5 h-3.5" />
                          <span>{q.customerPoNumber ? 'Update PO' : 'Add PO (Optional)'}</span>
                        </button>
                      )}

                      {canCreateQuoteOrPi && (
                        <button
                          type="button"
                          onClick={() => openCreateQuoteModal(q)}
                          className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold rounded-md"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>New Revision</span>
                        </button>
                      )}

                      {canCreateQuoteOrPi && (
                        <button
                          type="button"
                          onClick={() => {
                            setPiForm({
                              advancePercent: 50,
                              dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
                              customerPoNumber: q.customerPoNumber || '',
                              customerPoDate: q.customerPoDate
                                ? new Date(q.customerPoDate).toISOString().split('T')[0]
                                : '',
                              bankDetails: '',
                              notes: ''
                            });
                            setPiModal({ quote: q });
                          }}
                          className="inline-flex items-center space-x-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-md"
                        >
                          <Receipt className="w-3.5 h-3.5" />
                          <span>Generate PI</span>
                        </button>
                      )}

                      {q.status === 'ACCEPTED' && canConvertOrder && (
                        <button
                          type="button"
                          disabled={convertOrderMutation.isPending}
                          onClick={() => {
                            if (confirm(`Convert Quotation ${q.quotationNumber} directly into a Sales Order?`)) {
                              convertOrderMutation.mutate({ quotationId: q.id });
                            }
                          }}
                          className="inline-flex items-center space-x-1 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-md"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>Convert to Order</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. PROFORMA INVOICES (PI) SECTION */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center space-x-2">
              <Receipt className="w-4 h-4 text-indigo-600" />
              <span>Proforma Invoices (PI) &amp; Advance Payments</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Send PI via Mail (with or without Customer PO), record Advance payment, and convert directly into Sales Order.
            </p>
          </div>
        </div>

        {loadingPIs ? (
          <div className="py-6 text-center text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin mx-auto" />
          </div>
        ) : pis.length === 0 ? (
          <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl text-center text-slate-500">
            No Proforma Invoices generated yet. Click <strong>&quot;Generate PI&quot;</strong> on a Quotation above.
          </div>
        ) : (
          <div className="space-y-3">
            {pis.map((pi: any) => (
              <div key={pi.id} className="p-4 border border-slate-200 rounded-xl bg-slate-50/50 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-sm text-indigo-700">{pi.piNumber}</span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase border ${
                          pi.status === 'PAID' || pi.status === 'CONVERTED'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : pi.status === 'PARTIAL_PAID'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        {pi.status}
                      </span>
                      {pi.quotation?.quotationNumber && (
                        <span className="text-[10px] font-mono text-slate-500">
                          From: {pi.quotation.quotationNumber}
                        </span>
                      )}
                      {pi.customerPoNumber && (
                        <span className="px-2 py-0.5 bg-purple-50 text-purple-800 border border-purple-200 font-mono text-[10px] font-bold">
                          PO: {pi.customerPoNumber}
                        </span>
                      )}
                      {pi.salesOrder?.orderNumber && (
                        <span
                          onClick={() => navigate(`/orders/${pi.salesOrder.id}`)}
                          className="cursor-pointer px-2 py-0.5 bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold"
                        >
                          Order: {pi.salesOrder.orderNumber}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      PI Date: {new Date(pi.piDate).toLocaleDateString('en-IN')} • Advance: {pi.advancePercent}% (₹
                      {Number(pi.advanceAmount).toLocaleString('en-IN')}) • Paid: ₹
                      {Number(pi.paidAmount).toLocaleString('en-IN')} • Balance: ₹
                      {Math.max(0, Number(pi.grandTotal) - Number(pi.paidAmount || 0)).toLocaleString('en-IN')}
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Grand Total</span>
                    <span className="text-base font-black font-mono text-slate-900">
                      ₹{Number(pi.grandTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadBlob(`/crm/proforma-invoices/${pi.id}/pdf`, `${pi.piNumber}.pdf`)}
                    className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold rounded-md"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>PI PDF</span>
                  </button>

                  {pi.status !== 'CONVERTED' && lead.status !== 'CONVERTED' ? (
                    <>
                      {canEditLeadFlow && (
                        <button
                          type="button"
                          onClick={() => openSendMailModal('PI', pi)}
                          className="inline-flex items-center space-x-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-md"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Send PI Mail</span>
                        </button>
                      )}

                      {Number(pi.paidAmount || 0) < Number(pi.grandTotal || 0) && canEditLeadFlow && (
                        <button
                          type="button"
                          onClick={() => {
                            const advBal = Math.max(0, Number(pi.advanceAmount || 0) - Number(pi.paidAmount || 0));
                            const fullBal = Math.max(0, Number(pi.grandTotal || 0) - Number(pi.paidAmount || 0));
                            const suggested = advBal > 0 ? advBal : fullBal;
                            setPayForm({ amount: String(Number(suggested.toFixed(2))), remarks: '' });
                            setPayModal(pi);
                          }}
                          className="inline-flex items-center space-x-1 px-3 py-1.5 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 font-semibold rounded-md"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>Record Advance Payment</span>
                        </button>
                      )}

                      {canConvertOrder && (
                        <button
                          type="button"
                          disabled={convertOrderMutation.isPending}
                          onClick={() => {
                            if (confirm(`Convert Proforma Invoice ${pi.piNumber} into a Confirmed Sales Order?`)) {
                              convertOrderMutation.mutate({ proformaInvoiceId: pi.id });
                            }
                          }}
                          className="inline-flex items-center space-x-1 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-md"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>Convert to Sales Order</span>
                        </button>
                      )}
                    </>
                  ) : (
                    (pi.salesOrder?.id || lead.order?.id || lead.orderId) && (
                      <button
                        type="button"
                        onClick={() => navigate(`/orders/${pi.salesOrder?.id || lead.order?.id || lead.orderId}`)}
                        className="inline-flex items-center space-x-1 px-3 py-1.5 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 font-semibold rounded-md"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Manage Payment in Order</span>
                      </button>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. SENT EMAIL LOGS */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-2">
          <Mail className="w-4 h-4 text-slate-600" />
          <span>Email Dispatch History ({emailLogs.length})</span>
        </h3>
        {emailLogs.length === 0 ? (
          <p className="text-slate-400 text-[11px]">No emails sent yet for this lead.</p>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
            {emailLogs.map((log: any) => (
              <div key={log.id} className="p-3 bg-white flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center space-x-2">
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        log.status === 'SENT' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {log.status}
                    </span>
                    <span className="font-semibold text-slate-800">{log.subject}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    To: {log.toEmail} {log.ccEmail ? `• CC: ${log.ccEmail}` : ''}
                  </p>
                  {log.errorMessage && (
                    <p className="text-[11px] text-rose-600 mt-0.5 flex items-center space-x-1">
                      <AlertCircle className="w-3 h-3" />
                      <span>{log.errorMessage}</span>
                    </p>
                  )}
                </div>
                <span className="text-[11px] text-slate-400">
                  {new Date(log.sentAt).toLocaleString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* MODAL: CREATE QUOTATION / REVISION */}
      {quoteModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-4xl border border-slate-300 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">
                {parentQuoteId ? 'Create Quotation Revision' : 'Create Sales Quotation'} — {lead.companyName}
              </h3>
              <button onClick={() => setQuoteModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                ✕
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createQuoteMutation.mutate({
                  ...quoteForm,
                  parentQuotationId: parentQuoteId,
                  items: quoteItems
                });
              }}
              className="flex-1 overflow-y-auto p-5 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Valid Until *</label>
                  <input
                    type="date"
                    required
                    value={quoteForm.validUntil}
                    onChange={(e) => setQuoteForm({ ...quoteForm, validUntil: e.target.value })}
                    className="w-full p-2 border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Payment Terms</label>
                  <input
                    type="text"
                    value={quoteForm.paymentTerms}
                    onChange={(e) => setQuoteForm({ ...quoteForm, paymentTerms: e.target.value })}
                    className="w-full p-2 border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Delivery Terms</label>
                  <input
                    type="text"
                    value={quoteForm.deliveryTerms}
                    onChange={(e) => setQuoteForm({ ...quoteForm, deliveryTerms: e.target.value })}
                    className="w-full p-2 border border-slate-300"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                    Quotation Items ({quoteItems.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuoteItems([...quoteItems, { ...EMPTY_ITEM }])}
                    className="inline-flex items-center space-x-1 px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add More Item</span>
                  </button>
                </div>

                <div className="border border-slate-200 overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-100 text-slate-700 text-[10px] uppercase font-bold border-b border-slate-200">
                      <tr>
                        <th className="p-2 w-8 text-center">#</th>
                        <th className="p-2 min-w-[200px]">Item / Description *</th>
                        <th className="p-2 w-24">Code</th>
                        <th className="p-2 w-20 text-right">Qty *</th>
                        <th className="p-2 w-28">Unit *</th>
                        <th className="p-2 w-24 text-right">Rate (₹) *</th>
                        <th className="p-2 w-16 text-right">GST%</th>
                        <th className="p-2 w-24 text-right">Total (₹)</th>
                        <th className="p-2 w-16 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {quoteItems.map((it, idx) => {
                        const rowGross = (Number(it.quantity) || 0) * (Number(it.unitRate) || 0);
                        const rowDisc = rowGross * ((Number(it.discountPercent) || 0) / 100);
                        const rowTaxable = Math.max(0, rowGross - rowDisc);
                        const rowTotal = rowTaxable * (1 + (Number(it.taxRate) || 0) / 100);
                        return (
                          <tr key={idx}>
                            <td className="p-1.5 text-center text-[11px] font-mono text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="p-1.5">
                              <input
                                type="text"
                                required
                                placeholder="Item / Product name..."
                                value={it.productName}
                                onChange={(e) => {
                                  const next = [...quoteItems];
                                  next[idx].productName = e.target.value;
                                  setQuoteItems(next);
                                }}
                                className="w-full p-1.5 border border-slate-300"
                              />
                            </td>
                            <td className="p-1.5">
                              <input
                                type="text"
                                placeholder="SKU"
                                value={it.productCode}
                                onChange={(e) => {
                                  const next = [...quoteItems];
                                  next[idx].productCode = e.target.value;
                                  setQuoteItems(next);
                                }}
                                className="w-full p-1.5 border border-slate-300 font-mono"
                              />
                            </td>
                            <td className="p-1.5">
                              <input
                                type="number"
                                min="0.001"
                                step="any"
                                required
                                value={it.quantity}
                                onChange={(e) => {
                                  const next = [...quoteItems];
                                  next[idx].quantity = e.target.value;
                                  setQuoteItems(next);
                                }}
                                className="w-full p-1.5 border border-slate-300 text-right font-mono"
                              />
                            </td>
                            <td className="p-1.5">
                              <select
                                value={it.unit || 'KG'}
                                onChange={(e) => {
                                  const next = [...quoteItems];
                                  next[idx].unit = e.target.value;
                                  setQuoteItems(next);
                                }}
                                className="w-full p-1.5 border border-slate-300 bg-white text-slate-800 font-medium"
                              >
                                {UNIT_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                                {it.unit && !UNIT_OPTIONS.some((u) => u.value === it.unit) && (
                                  <option value={it.unit}>{it.unit}</option>
                                )}
                              </select>
                            </td>
                            <td className="p-1.5">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                required
                                value={it.unitRate}
                                onChange={(e) => {
                                  const next = [...quoteItems];
                                  next[idx].unitRate = e.target.value;
                                  setQuoteItems(next);
                                }}
                                className="w-full p-1.5 border border-slate-300 text-right font-mono"
                              />
                            </td>
                            <td className="p-1.5">
                              <input
                                type="number"
                                min="0"
                                max="28"
                                step="any"
                                value={it.taxRate}
                                onChange={(e) => {
                                  const next = [...quoteItems];
                                  next[idx].taxRate = e.target.value;
                                  setQuoteItems(next);
                                }}
                                className="w-full p-1.5 border border-slate-300 text-right font-mono"
                              />
                            </td>
                            <td className="p-1.5 text-right font-mono text-[11px] font-semibold text-slate-700 whitespace-nowrap">
                              ₹{rowTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="p-1.5 text-center">
                              <div className="inline-flex items-center space-x-1">
                                <button
                                  type="button"
                                  title="Add another item below"
                                  onClick={() => {
                                    const next = [...quoteItems];
                                    next.splice(idx + 1, 0, { ...EMPTY_ITEM });
                                    setQuoteItems(next);
                                  }}
                                  className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                                {quoteItems.length > 1 && (
                                  <button
                                    type="button"
                                    title="Remove item"
                                    onClick={() => setQuoteItems(quoteItems.filter((_, i) => i !== idx))}
                                    className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setQuoteItems([...quoteItems, { ...EMPTY_ITEM }])}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-semibold rounded"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add More Item</span>
                </button>
                <div className="text-right font-mono">
                  <span className="text-slate-500 mr-2">Estimated Grand Total:</span>
                  <span className="text-sm font-black text-blue-700">
                    ₹{calculateQuoteDraftTotal().toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Terms &amp; Conditions</label>
                <textarea
                  rows={2}
                  value={quoteForm.termsAndConditions}
                  onChange={(e) => setQuoteForm({ ...quoteForm, termsAndConditions: e.target.value })}
                  className="w-full p-2 border border-slate-300"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setQuoteModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createQuoteMutation.isPending}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center space-x-1.5"
                >
                  {createQuoteMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Quotation</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: SEND MAIL (QUOTATION OR PI) */}
      {emailModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg border border-slate-300 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="font-bold text-sm text-slate-900">
                Email {emailModal.type === 'QUOTATION' ? 'Quotation' : 'Proforma Invoice'}: {emailModal.refNo}
              </h3>
              <button onClick={() => setEmailModal(null)} className="text-slate-400 hover:text-slate-700">✕</button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">To Email *</label>
                <input
                  type="email"
                  required
                  value={mailForm.toEmail}
                  onChange={(e) => setMailForm({ ...mailForm, toEmail: e.target.value })}
                  placeholder="customer@company.com"
                  className="w-full p-2 border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">CC Email (Optional)</label>
                <input
                  type="text"
                  value={mailForm.ccEmail}
                  onChange={(e) => setMailForm({ ...mailForm, ccEmail: e.target.value })}
                  placeholder="manager@company.com"
                  className="w-full p-2 border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Subject *</label>
                <input
                  type="text"
                  required
                  value={mailForm.subject}
                  onChange={(e) => setMailForm({ ...mailForm, subject: e.target.value })}
                  className="w-full p-2 border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Message</label>
                <textarea
                  rows={4}
                  value={mailForm.message}
                  onChange={(e) => setMailForm({ ...mailForm, message: e.target.value })}
                  className="w-full p-2 border border-slate-300"
                />
              </div>
              {emailModal.type === 'QUOTATION' && (
                <label className="flex items-center space-x-2 text-slate-700 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mailForm.includeConfirmButtons}
                    onChange={(e) => setMailForm({ ...mailForm, includeConfirmButtons: e.target.checked })}
                  />
                  <span>Include &quot;Confirm Quotation / Request Changes&quot; buttons in email</span>
                </label>
              )}
              <div className="p-2 bg-blue-50 border border-blue-200 text-blue-800 text-[11px]">
                Attachment: <strong>{emailModal.refNo}.pdf</strong> will be generated and attached automatically.
              </div>
            </div>
            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setEmailModal(null)}
                className="px-4 py-1.5 border border-slate-300 text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sendMailMutation.isPending || !mailForm.toEmail.trim()}
                onClick={() => sendMailMutation.mutate()}
                className="px-5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center space-x-1.5 disabled:opacity-50"
              >
                {sendMailMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Send Email</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: MANUAL CONFIRMATION / OPTIONAL PO */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md border border-slate-300 shadow-2xl p-5 space-y-4">
            <h3 className="font-bold text-sm text-slate-900 border-b border-slate-200 pb-2">
              {confirmModal.mode === 'CONFIRM'
                ? `Confirm Quotation ${confirmModal.quote.quotationNumber}`
                : `Customer PO — ${confirmModal.quote.quotationNumber}`}
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Customer PO Number {confirmModal.mode === 'PO' ? '*' : '(Optional)'}
                </label>
                <input
                  type="text"
                  value={poForm.customerPoNumber}
                  onChange={(e) => setPoForm({ ...poForm, customerPoNumber: e.target.value })}
                  placeholder="e.g. PO/2026/089"
                  className="w-full p-2 border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Customer PO Date</label>
                <input
                  type="date"
                  value={poForm.customerPoDate}
                  onChange={(e) => setPoForm({ ...poForm, customerPoDate: e.target.value })}
                  className="w-full p-2 border border-slate-300"
                />
              </div>
              {confirmModal.mode === 'CONFIRM' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Confirmation Remarks</label>
                  <textarea
                    rows={2}
                    value={poForm.remarks}
                    onChange={(e) => setPoForm({ ...poForm, remarks: e.target.value })}
                    placeholder="Approved via email reply / phone call..."
                    className="w-full p-2 border border-slate-300"
                  />
                </div>
              )}
            </div>
            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="px-4 py-1.5 border border-slate-300 text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmPoMutation.isPending}
                onClick={() => confirmPoMutation.mutate()}
                className="px-5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
              >
                {confirmPoMutation.isPending ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: GENERATE PROFORMA INVOICE */}
      {piModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md border border-slate-300 shadow-2xl p-5 space-y-4">
            <h3 className="font-bold text-sm text-slate-900 border-b border-slate-200 pb-2">
              Generate Proforma Invoice (PI)
            </h3>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Advance %</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={piForm.advancePercent}
                    onChange={(e) => setPiForm({ ...piForm, advancePercent: Number(e.target.value) })}
                    className="w-full p-2 border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={piForm.dueDate}
                    onChange={(e) => setPiForm({ ...piForm, dueDate: e.target.value })}
                    className="w-full p-2 border border-slate-300"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Customer PO # (Opt.)</label>
                  <input
                    type="text"
                    value={piForm.customerPoNumber}
                    onChange={(e) => setPiForm({ ...piForm, customerPoNumber: e.target.value })}
                    placeholder="Optional"
                    className="w-full p-2 border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">PO Date (Opt.)</label>
                  <input
                    type="date"
                    value={piForm.customerPoDate}
                    onChange={(e) => setPiForm({ ...piForm, customerPoDate: e.target.value })}
                    className="w-full p-2 border border-slate-300"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Bank Details (Printed on PI)</label>
                <textarea
                  rows={2}
                  value={piForm.bankDetails}
                  onChange={(e) => setPiForm({ ...piForm, bankDetails: e.target.value })}
                  placeholder="Account Name, Bank, A/C No, IFSC..."
                  className="w-full p-2 border border-slate-300"
                />
              </div>
            </div>
            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setPiModal(null)}
                className="px-4 py-1.5 border border-slate-300 text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={createPiMutation.isPending}
                onClick={() => createPiMutation.mutate()}
                className="px-5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
              >
                {createPiMutation.isPending ? 'Generating...' : 'Generate PI'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: RECORD PI PAYMENT */}
      {payModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm border border-slate-300 shadow-2xl p-5 space-y-4">
            <h3 className="font-bold text-sm text-slate-900 border-b border-slate-200 pb-2">
              Record Payment — {payModal.piNumber}
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Amount Received (₹) *</label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={payForm.amount}
                  onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                  className="w-full p-2 border border-slate-300 font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">UTR / Reference / Remarks</label>
                <input
                  type="text"
                  value={payForm.remarks}
                  onChange={(e) => setPayForm({ ...payForm, remarks: e.target.value })}
                  placeholder="e.g. NEFT UTR123456"
                  className="w-full p-2 border border-slate-300"
                />
              </div>
            </div>
            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setPayModal(null)}
                className="px-4 py-1.5 border border-slate-300 text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={recordPayMutation.isPending || !Number(payForm.amount)}
                onClick={() => recordPayMutation.mutate()}
                className="px-5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
              >
                {recordPayMutation.isPending ? 'Saving...' : 'Save Payment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
