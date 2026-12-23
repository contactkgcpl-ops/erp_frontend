import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  X,
  Building,
  User,
  AlertTriangle,
  Save,
  Loader2,
  FileText
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Assignee } from './types';

interface AddLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  assignees: Assignee[];
  onSuccess: (lead: any) => void;
}

type LeadModalTab = 'company' | 'contact' | 'requirement';

export const AddLeadModal: React.FC<AddLeadModalProps> = ({
  isOpen,
  onClose,
  assignees,
  onSuccess
}) => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<LeadModalTab>('company');

  // Form State
  const [formData, setFormData] = useState({
    // A. Company Info
    companyName: '',
    website: '',
    country: 'India',
    state: 'Maharashtra',
    city: 'Pune',
    address: '',
    pincode: '',

    // B. Contact Info
    contactPerson: '',
    designation: '',
    mobile: '',
    whatsapp: '',
    email: '',
    alternatePhone: '',

    // C. Lead Info
    source: 'WEBSITE',
    requirementDetails: '',
    expectedClosingDate: '',
    priority: 'MEDIUM' as 'LOW' | 'MEDIUM' | 'HIGH',
    assignedById: '',
    assignedToId: '',
    notes: ''
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [duplicateWarning, setDuplicateWarning] = useState<{
    message: string;
    duplicates: any[];
  } | null>(null);

  const resetForm = () => {
    setFormData({
      companyName: '',
      website: '',
      country: 'India',
      state: 'Maharashtra',
      city: 'Pune',
      address: '',
      pincode: '',
      contactPerson: '',
      designation: '',
      mobile: '',
      whatsapp: '',
      email: '',
      alternatePhone: '',
      source: 'WEBSITE',
      requirementDetails: '',
      expectedClosingDate: '',
      priority: 'MEDIUM',
      assignedById: '',
      assignedToId: '',
      notes: ''
    });
    setErrors({});
    setDuplicateWarning(null);
    setActiveTab('company');
  };

  const createLeadMutation = useMutation({
    mutationFn: (payload: { data: any; ignoreDuplicateWarning: boolean }) =>
      api.post('/crm/leads', { ...payload.data, ignoreDuplicateWarning: payload.ignoreDuplicateWarning }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['leadMetrics'] });
      onSuccess(res.data.data);
      resetForm();
      onClose();
    },
    onError: (err: any) => {
      const resp = err.response?.data;
      if (resp?.warning === 'DUPLICATE_LEAD') {
        setDuplicateWarning({
          message: resp.message || 'Duplicate contact details detected',
          duplicates: resp.duplicates || []
        });
      } else {
        alert(resp?.message || 'Failed to save lead. Please check your inputs.');
      }
    }
  });

  if (!isOpen) return null;

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!formData.companyName.trim()) errs.companyName = 'Company Name is required';
    if (!formData.contactPerson.trim()) errs.contactPerson = 'Contact Person is required';
    if (!formData.mobile.trim()) {
      errs.mobile = 'Mobile Number is required';
    } else if (!/^[0-9+ -]{8,15}$/.test(formData.mobile.trim())) {
      errs.mobile = 'Please enter a valid mobile number (8-15 digits)';
    }
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errs.email = 'Please enter a valid email address';
    }
    setErrors(errs);
    if (errs.companyName) {
      setActiveTab('company');
      return false;
    }
    if (errs.contactPerson || errs.mobile || errs.email) {
      setActiveTab('contact');
      return false;
    }
    return Object.keys(errs).length === 0;
  };

  const handleNextTab = () => {
    if (activeTab === 'company') {
      if (!formData.companyName.trim()) {
        setErrors((prev) => ({ ...prev, companyName: 'Company Name is required' }));
        return;
      }
      setErrors((prev) => {
        const next = { ...prev };
        delete next.companyName;
        return next;
      });
      setActiveTab('contact');
      return;
    }

    if (activeTab === 'contact') {
      const contactErrs: Record<string, string> = {};
      if (!formData.contactPerson.trim()) {
        contactErrs.contactPerson = 'Contact Person is required';
      }
      if (!formData.mobile.trim()) {
        contactErrs.mobile = 'Mobile Number is required';
      } else if (!/^[0-9+ -]{8,15}$/.test(formData.mobile.trim())) {
        contactErrs.mobile = 'Please enter a valid mobile number (8-15 digits)';
      }
      if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
        contactErrs.email = 'Please enter a valid email address';
      }

      if (Object.keys(contactErrs).length > 0) {
        setErrors((prev) => ({ ...prev, ...contactErrs }));
        return;
      }

      setErrors((prev) => {
        const next = { ...prev };
        delete next.contactPerson;
        delete next.mobile;
        delete next.email;
        return next;
      });
      setActiveTab('requirement');
    }
  };

  const handleSubmit = (ignoreDuplicate = false) => {
    if (!validate()) return;

    createLeadMutation.mutate({
      data: {
        ...formData,
        assignedById: formData.assignedById || user?.id || undefined
      },
      ignoreDuplicateWarning: ignoreDuplicate
    });
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white rounded-none shadow-2xl border border-slate-300 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in-50 duration-200">
        {/* Header: Add Leads (No Left Icon) */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Add Leads</h2>
          </div>
          <button
            onClick={() => {
              resetForm();
              onClose();
            }}
            className="p-1.5 rounded-none text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3-Tab Navigation Bar */}
        <div className="bg-white border-b border-slate-200 px-6 flex items-center space-x-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('company')}
            className={`flex items-center space-x-2 px-4 py-3 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'company'
                ? 'border-blue-600 text-blue-700 bg-blue-50/40'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Building className="w-4 h-4" />
            <span>1. Company Information</span>
            {errors.companyName && <span className="w-2 h-2 rounded-full bg-rose-500" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('contact')}
            className={`flex items-center space-x-2 px-4 py-3 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'contact'
                ? 'border-blue-600 text-blue-700 bg-blue-50/40'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <User className="w-4 h-4" />
            <span>2. Primary Contact</span>
            {(errors.contactPerson || errors.mobile || errors.email) && (
              <span className="w-2 h-2 rounded-full bg-rose-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('requirement')}
            className={`flex items-center space-x-2 px-4 py-3 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'requirement'
                ? 'border-blue-600 text-blue-700 bg-blue-50/40'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>3. Requirement &amp; Scope</span>
          </button>
        </div>

        {/* Duplicate Warning Alert Dialog */}
        {duplicateWarning && (
          <div className="m-4 p-4 rounded-none bg-amber-50 border border-amber-200 text-amber-900">
            <div className="flex items-start space-x-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1 text-xs">
                <h4 className="font-bold text-amber-800 text-sm">Possible Duplicate Lead Found</h4>
                <p className="mt-0.5 text-amber-700">
                  {duplicateWarning.message} Check existing matching leads below:
                </p>
                <div className="mt-2 space-y-1">
                  {duplicateWarning.duplicates.map((d: any) => (
                    <div
                      key={d.id}
                      className="p-2 bg-white/80 rounded-none border border-amber-200 flex items-center justify-between font-mono text-[11px]"
                    >
                      <span className="font-semibold">{d.leadNumber} — {d.companyName}</span>
                      <span>{d.contactPerson} ({d.mobile})</span>
                      <span className="px-1.5 py-0.5 bg-amber-100 rounded-none text-[10px] font-bold">{d.status}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => handleSubmit(true)}
                    className="px-3 py-1.5 bg-amber-600 text-white font-medium rounded-none text-xs hover:bg-amber-700 shadow-xs"
                  >
                    Proceed Anyway (Create Lead)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDuplicateWarning(null)}
                    className="px-3 py-1.5 bg-white border border-amber-300 text-amber-800 font-medium rounded-none text-xs hover:bg-amber-100"
                  >
                    Edit Form Data
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto p-6 min-h-[460px]">
          {/* TAB 1: COMPANY INFORMATION */}
          {activeTab === 'company' && (
          <div className="bg-slate-50/70 p-5 rounded-none border border-slate-200">
            <div className="flex items-center space-x-2 mb-4 pb-2 border-b border-slate-200">
              <Building className="w-4 h-4 text-blue-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                A. Company Information
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Company Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.companyName}
                  onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                  placeholder="e.g. Acme Tooling & Automation Ltd"
                  className={`w-full px-3 py-2 text-xs bg-white border rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500 ${
                    errors.companyName ? 'border-rose-400 bg-rose-50/30' : 'border-slate-300'
                  }`}
                />
                {errors.companyName && <p className="text-[11px] text-rose-500 mt-1">{errors.companyName}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Company Website</label>
                <input
                  type="url"
                  value={formData.website}
                  onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                  placeholder="https://company.com"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                <input
                  type="text"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="e.g. Pune, Mumbai, Ahmedabad"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">State</label>
                <input
                  type="text"
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  placeholder="e.g. Maharashtra, Gujarat"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pincode</label>
                <input
                  type="text"
                  value={formData.pincode}
                  onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                  placeholder="e.g. 411026"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Address</label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Plot/Survey No., Industrial Area, Street"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>
          )}

          {/* TAB 2: PRIMARY CONTACT PERSON */}
          {activeTab === 'contact' && (
          <div className="bg-slate-50/70 p-5 rounded-none border border-slate-200">
            <div className="flex items-center space-x-2 mb-4 pb-2 border-b border-slate-200">
              <User className="w-4 h-4 text-blue-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                B. Primary Contact Person
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Person Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.contactPerson}
                  onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                  placeholder="e.g. Rajesh Patil"
                  className={`w-full px-3 py-2 text-xs bg-white border rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500 ${
                    errors.contactPerson ? 'border-rose-400 bg-rose-50/30' : 'border-slate-300'
                  }`}
                />
                {errors.contactPerson && <p className="text-[11px] text-rose-500 mt-1">{errors.contactPerson}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Designation</label>
                <input
                  type="text"
                  value={formData.designation}
                  onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                  placeholder="e.g. Plant Head / Purchase Manager"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mobile Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  value={formData.mobile}
                  onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                  placeholder="e.g. 9822001122"
                  className={`w-full px-3 py-2 text-xs bg-white border rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500 ${
                    errors.mobile ? 'border-rose-400 bg-rose-50/30' : 'border-slate-300'
                  }`}
                />
                {errors.mobile && <p className="text-[11px] text-rose-500 mt-1">{errors.mobile}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp Number</label>
                <input
                  type="tel"
                  value={formData.whatsapp}
                  onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
                  placeholder="Leave empty if same as mobile"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="rajesh@company.com"
                  className={`w-full px-3 py-2 text-xs bg-white border rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500 ${
                    errors.email ? 'border-rose-400 bg-rose-50/30' : 'border-slate-300'
                  }`}
                />
                {errors.email && <p className="text-[11px] text-rose-500 mt-1">{errors.email}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Alternate Contact No.</label>
                <input
                  type="tel"
                  value={formData.alternatePhone}
                  onChange={(e) => setFormData({ ...formData, alternatePhone: e.target.value })}
                  placeholder="e.g. Office landline"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>
          )}

          {/* TAB 3: REQUIREMENT & COMMERCIAL SCOPE */}
          {activeTab === 'requirement' && (
          <div className="bg-slate-50/70 p-5 rounded-none border border-slate-200">
            <div className="flex items-center space-x-2 mb-4 pb-2 border-b border-slate-200">
              <FileText className="w-4 h-4 text-blue-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                C. Requirement &amp; Commercial Scope
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Lead Source</label>
                <select
                  value={formData.source}
                  onChange={(e) => setFormData({ ...formData, source: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                >
                  <option value="WEBSITE">Website Form</option>
                  <option value="WHATSAPP">WhatsApp Inquiry</option>
                  <option value="INSTAGRAM">Instagram</option>
                  <option value="FACEBOOK">Facebook Ads</option>
                  <option value="LINKEDIN">LinkedIn</option>
                  <option value="INDIAMART">IndiaMART</option>
                  <option value="TRADEINDIA">TradeIndia</option>
                  <option value="REFERRAL">Client Referral</option>
                  <option value="EXHIBITION">Exhibition / Trade Fair</option>
                  <option value="COLD_CALLING">Cold Calling</option>
                  <option value="OTHER">Other Channel</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Lead Priority</label>
                <select
                  value={formData.priority}
                  onChange={(e) => setFormData({ ...formData, priority: e.target.value as any })}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500 font-medium"
                >
                  <option value="LOW">Low Priority</option>
                  <option value="MEDIUM">Medium Priority</option>
                  <option value="HIGH">High Priority (Hot Lead)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned By</label>
                <select
                  value={formData.assignedById || user?.id || ''}
                  onChange={(e) => setFormData({ ...formData, assignedById: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                >
                  {user && !assignees.some((a) => a.id === user.id) && (
                    <option value={user.id}>
                      {user.firstName} {user.lastName} ({user.email})
                    </option>
                  )}
                  {assignees.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.firstName} {a.lastName} ({a.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned To</label>
                <select
                  value={formData.assignedToId}
                  onChange={(e) => setFormData({ ...formData, assignedToId: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                >
                  <option value="">Assign to Me (Logged-in User)</option>
                  {assignees.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.firstName} {a.lastName} ({a.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Closing Date</label>
                <input
                  type="date"
                  value={formData.expectedClosingDate}
                  onChange={(e) => setFormData({ ...formData, expectedClosingDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Requirement & Technical Notes</label>
                <textarea
                  rows={4}
                  value={formData.requirementDetails}
                  onChange={(e) => setFormData({ ...formData, requirementDetails: e.target.value })}
                  placeholder="Detailed specifications, packaging requirements, delivery timelines..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              resetForm();
              onClose();
            }}
            disabled={createLeadMutation.isPending}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 border border-slate-300 rounded-none hover:bg-slate-100 transition-colors"
          >
            Cancel
          </button>

          <div className="flex items-center space-x-2">
            {activeTab !== 'company' && (
              <button
                type="button"
                onClick={() => setActiveTab(activeTab === 'requirement' ? 'contact' : 'company')}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-none hover:bg-slate-100 transition-colors"
              >
                Previous
              </button>
            )}

            {activeTab !== 'requirement' ? (
              <button
                type="button"
                onClick={handleNextTab}
                className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-none shadow-xs transition-all"
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSubmit(false)}
                disabled={createLeadMutation.isPending}
                className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-none shadow-xs flex items-center space-x-2 transition-all disabled:opacity-50"
              >
                {createLeadMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving Lead...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Lead</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
