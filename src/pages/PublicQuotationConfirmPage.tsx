import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, FileEdit, Loader2, Building2, AlertCircle } from 'lucide-react';
import { api } from '../services/api';

interface PublicQuotationData {
  quotationNumber: string;
  revisionNo: number;
  quotationDate: string;
  validUntil: string;
  status: string;
  paymentTerms?: string | null;
  deliveryTerms?: string | null;
  termsAndConditions?: string | null;
  subTotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  acceptedAt?: string | null;
  confirmationRemarks?: string | null;
  customerPoNumber?: string | null;
  customerName: string;
  contactPerson?: string;
  company: {
    name: string;
    email: string;
    phone: string;
    logoUrl?: string | null;
    address?: string;
    city?: string;
    state?: string;
    taxNumber?: string | null;
  };
  items: Array<{
    productName: string;
    productCode?: string | null;
    quantity: number;
    unit: string;
    unitRate: number;
    discountPercent: number;
    taxRate: number;
    taxAmount: number;
    totalAmount: number;
  }>;
}

export const PublicQuotationConfirmPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [searchParams] = useSearchParams();
  const initialDecision = searchParams.get('decision') === 'REVISION_REQUESTED' ? 'REVISION_REQUESTED' : 'CONFIRM';

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quote, setQuote] = useState<PublicQuotationData | null>(null);
  const [decision, setDecision] = useState<'CONFIRM' | 'REVISION_REQUESTED'>(initialDecision);
  const [customerPoNumber, setCustomerPoNumber] = useState('');
  const [customerPoDate, setCustomerPoDate] = useState('');
  const [remarks, setRemarks] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!token) return;
      setLoading(true);
      try {
        const res = await api.get(`/public/quotations/${token}`);
        setQuote(res.data.data);
      } catch (err: any) {
        setError(err.response?.data?.message || 'Unable to load quotation link.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSubmitting(true);
    try {
      const res = await api.post(`/public/quotations/${token}/respond`, {
        decision,
        customerPoNumber: decision === 'CONFIRM' ? customerPoNumber : undefined,
        customerPoDate: decision === 'CONFIRM' && customerPoDate ? customerPoDate : undefined,
        remarks
      });
      setSubmittedMsg(res.data.message);
      const refreshed = await api.get(`/public/quotations/${token}`);
      setQuote(refreshed.data.data);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to submit response');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (error || !quote) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 max-w-md w-full p-8 text-center space-y-3 shadow-sm">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">Link Unavailable</h2>
          <p className="text-xs text-slate-500">{error || 'Invalid quotation confirmation link.'}</p>
        </div>
      </div>
    );
  }

  const isAlreadyConfirmed = quote.status === 'ACCEPTED' || quote.status === 'CONVERTED';

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4">
      <div className="max-w-3xl mx-auto bg-white border border-slate-200 shadow-sm overflow-hidden">
        {/* Header */}
        <div className="bg-blue-800 text-white px-6 py-5 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {quote.company.logoUrl ? (
              <div className="w-11 h-11 bg-white p-1 flex items-center justify-center">
                <img src={quote.company.logoUrl} alt={quote.company.name} className="w-full h-full object-contain" />
              </div>
            ) : (
              <div className="w-11 h-11 bg-white/15 flex items-center justify-center">
                <Building2 className="w-6 h-6" />
              </div>
            )}
            <div>
              <h1 className="text-lg font-bold">{quote.company.name}</h1>
              <p className="text-xs text-blue-100">
                Sales Quotation {quote.quotationNumber}
                {quote.revisionNo > 1 ? ` (Revision ${quote.revisionNo})` : ''}
              </p>
            </div>
          </div>
          <div className="text-right text-xs">
            <span className="inline-block px-2.5 py-1 bg-white/20 font-bold uppercase tracking-wider">
              {quote.status}
            </span>
          </div>
        </div>

        <div className="p-6 space-y-6 text-xs">
          {/* Party & Quote Meta */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 border border-slate-200">
            <div>
              <span className="text-slate-400 uppercase font-bold text-[10px]">Prepared For</span>
              <p className="font-bold text-slate-900 text-sm mt-0.5">{quote.customerName}</p>
              {quote.contactPerson && <p className="text-slate-600">Attn: {quote.contactPerson}</p>}
            </div>
            <div className="sm:text-right space-y-1">
              <div>
                <span className="text-slate-500">Quotation Date: </span>
                <span className="font-semibold text-slate-900">
                  {new Date(quote.quotationDate).toLocaleDateString('en-IN')}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Valid Until: </span>
                <span className="font-semibold text-slate-900">
                  {new Date(quote.validUntil).toLocaleDateString('en-IN')}
                </span>
              </div>
              {quote.paymentTerms && (
                <div>
                  <span className="text-slate-500">Payment Terms: </span>
                  <span className="font-semibold text-slate-900">{quote.paymentTerms}</span>
                </div>
              )}
            </div>
          </div>

          {/* Items Table */}
          <div className="border border-slate-200 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px] border-b border-slate-200">
                <tr>
                  <th className="p-2.5">#</th>
                  <th className="p-2.5">Item Description</th>
                  <th className="p-2.5 text-right">Qty</th>
                  <th className="p-2.5 text-right">Rate (₹)</th>
                  <th className="p-2.5 text-right">GST</th>
                  <th className="p-2.5 text-right">Total (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {quote.items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="p-2.5 text-slate-400 font-bold">{idx + 1}</td>
                    <td className="p-2.5 font-semibold text-slate-800">
                      {it.productName}
                      {it.productCode && <span className="block font-mono text-[10px] text-slate-400">{it.productCode}</span>}
                    </td>
                    <td className="p-2.5 text-right font-mono">{it.quantity} {it.unit}</td>
                    <td className="p-2.5 text-right font-mono">₹{it.unitRate.toFixed(2)}</td>
                    <td className="p-2.5 text-right font-mono">{it.taxRate}%</td>
                    <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                      ₹{it.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-full sm:w-72 border border-slate-200 bg-slate-50 p-3.5 space-y-1.5 font-mono">
              <div className="flex justify-between">
                <span className="text-slate-600">Sub Total:</span>
                <span>₹{quote.subTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
              {quote.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount:</span>
                  <span>-₹{quote.discountAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-600">GST Tax:</span>
                <span>₹{quote.taxAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between border-t border-slate-300 pt-2 text-sm font-black text-blue-800">
                <span>Grand Total:</span>
                <span>₹{quote.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
            </div>
          </div>

          {quote.termsAndConditions && (
            <div className="p-3.5 bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Terms &amp; Conditions</span>
              <p className="text-slate-700 whitespace-pre-line">{quote.termsAndConditions}</p>
            </div>
          )}

          {/* Confirmation Form / Status */}
          {submittedMsg || isAlreadyConfirmed ? (
            <div className="p-5 bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start space-x-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              <div>
                <h3 className="font-bold text-sm">
                  {submittedMsg || `Quotation ${quote.quotationNumber} Confirmed`}
                </h3>
                {quote.customerPoNumber && (
                  <p className="mt-1">Customer PO Ref: <strong className="font-mono">{quote.customerPoNumber}</strong></p>
                )}
                {quote.confirmationRemarks && (
                  <p className="mt-1 text-emerald-800">Remarks: {quote.confirmationRemarks}</p>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="border-t border-slate-200 pt-5 space-y-4">
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setDecision('CONFIRM')}
                  className={`flex-1 py-2.5 px-4 font-bold border flex items-center justify-center space-x-2 ${
                    decision === 'CONFIRM'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirm / Approve Quotation</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDecision('REVISION_REQUESTED')}
                  className={`flex-1 py-2.5 px-4 font-bold border flex items-center justify-center space-x-2 ${
                    decision === 'REVISION_REQUESTED'
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  <FileEdit className="w-4 h-4" />
                  <span>Request Changes / Revision</span>
                </button>
              </div>

              {decision === 'CONFIRM' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Your Purchase Order (PO) Number (Optional)
                    </label>
                    <input
                      type="text"
                      value={customerPoNumber}
                      onChange={(e) => setCustomerPoNumber(e.target.value)}
                      placeholder="e.g. PO-2026-104"
                      className="w-full p-2 border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">PO Date (Optional)</label>
                    <input
                      type="date"
                      value={customerPoDate}
                      onChange={(e) => setCustomerPoDate(e.target.value)}
                      className="w-full p-2 border border-slate-300"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {decision === 'CONFIRM' ? 'Confirmation Remarks (Optional)' : 'Requested Changes / Remarks *'}
                </label>
                <textarea
                  rows={2}
                  required={decision === 'REVISION_REQUESTED'}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder={
                    decision === 'CONFIRM'
                      ? 'Optional note or dispatch instructions...'
                      : 'Please specify required price/quantity/delivery changes...'
                  }
                  className="w-full p-2 border border-slate-300"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-6 py-2.5 text-white font-bold flex items-center space-x-2 disabled:opacity-50 ${
                    decision === 'CONFIRM' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-amber-600 hover:bg-amber-700'
                  }`}
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {decision === 'CONFIRM' ? 'Submit Confirmation' : 'Submit Revision Request'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
