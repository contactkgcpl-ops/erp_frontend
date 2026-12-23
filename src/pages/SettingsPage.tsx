import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Loader2, Mail, Send, ShieldCheck, Upload } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { readAndOptimizeLogoFile } from '../utils/imageUpload';
import { getApiError } from '../modules/sessions/types';

export const SettingsPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const canEdit = hasPermission('SETTINGS', 'EDIT');

  const { data: companyProfile, isLoading: companyLoading } = useQuery({
    queryKey: ['systemCompany'],
    queryFn: async () => (await api.get('/auth/company')).data.data
  });

  const { data: emailConfigData, isLoading: emailConfigLoading } = useQuery({
    queryKey: ['systemEmailConfig'],
    queryFn: async () => (await api.get('/settings/email')).data.data
  });

  const [emailForm, setEmailForm] = useState({
    providerType: 'GMAIL' as 'GMAIL' | 'CUSTOM_SMTP',
    smtpHost: 'smtp.gmail.com',
    smtpPort: 465,
    smtpSecure: true,
    smtpUser: '',
    smtpPass: '',
    fromName: '',
    fromEmail: '',
    replyToEmail: '',
    isActive: true
  });
  const [testRecipient, setTestRecipient] = useState('');
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailTesting, setEmailTesting] = useState(false);

  React.useEffect(() => {
    if (emailConfigData) {
      setEmailForm({
        providerType: emailConfigData.providerType === 'CUSTOM_SMTP' ? 'CUSTOM_SMTP' : 'GMAIL',
        smtpHost: emailConfigData.smtpHost || 'smtp.gmail.com',
        smtpPort: Number(emailConfigData.smtpPort) || 465,
        smtpSecure: emailConfigData.smtpSecure !== undefined ? Boolean(emailConfigData.smtpSecure) : true,
        smtpUser: emailConfigData.smtpUser || '',
        smtpPass: emailConfigData.smtpPass || '',
        fromName: emailConfigData.fromName || '',
        fromEmail: emailConfigData.fromEmail || '',
        replyToEmail: emailConfigData.replyToEmail || '',
        isActive: emailConfigData.isActive !== undefined ? Boolean(emailConfigData.isActive) : true
      });
      if (!testRecipient && emailConfigData.fromEmail) {
        setTestRecipient(emailConfigData.fromEmail);
      }
    }
  }, [emailConfigData]);

  const handleSaveEmailConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailSaving(true);
    try {
      await api.put('/settings/email', emailForm);
      alert('Email SMTP settings saved successfully!');
      queryClient.invalidateQueries({ queryKey: ['systemEmailConfig'] });
    } catch (err: any) {
      alert(getApiError(err, 'Failed to save email SMTP configuration'));
    } finally {
      setEmailSaving(false);
    }
  };

  const handleSendTestEmail = async () => {
    setEmailTesting(true);
    try {
      const res = await api.post('/settings/email/test', { toEmail: testRecipient });
      alert(res.data.message || 'Test email sent successfully!');
      queryClient.invalidateQueries({ queryKey: ['systemEmailConfig'] });
    } catch (err: any) {
      alert(getApiError(err, 'Failed to send test email'));
    } finally {
      setEmailTesting(false);
    }
  };

  const [companyForm, setCompanyForm] = useState({
    name: '',
    taxNumber: '',
    panNumber: '',
    email: '',
    phone: '',
    website: '',
    logoUrl: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    country: 'India',
    currency: 'INR'
  });

  React.useEffect(() => {
    if (companyProfile) {
      setCompanyForm({
        name: companyProfile.name || '',
        taxNumber: companyProfile.taxNumber || '',
        panNumber: companyProfile.panNumber || '',
        email: companyProfile.email || '',
        phone: companyProfile.phone || '',
        website: companyProfile.website || '',
        logoUrl: companyProfile.logoUrl || '',
        address: companyProfile.address || '',
        city: companyProfile.city || '',
        state: companyProfile.state || '',
        pincode: companyProfile.pincode || '',
        country: companyProfile.country || 'India',
        currency: companyProfile.currency || 'INR'
      });
    }
  }, [companyProfile]);

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/auth/company', companyForm);
      alert('Company profile & statutory details updated successfully!');
      queryClient.invalidateQueries({ queryKey: ['systemCompany'] });
    } catch (err: any) {
      alert(getApiError(err, 'Failed to update company profile'));
    }
  };

  return (
    <div className="space-y-5">
      {/* Quick Action */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => navigate('/users-roles')}
          className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Open Users &amp; Roles</span>
        </button>
      </div>

      {/* Company & Legal Profile */}
      <div className="bg-white border border-slate-200 p-6 shadow-xs max-w-4xl space-y-6">
        <div className="border-b border-slate-100 pb-4">
          <h3 className="font-bold text-base text-slate-900">Company Identity &amp; Statutory Details</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            These details are printed on Sales Orders, Quotations, Invoices, Delivery Challans and GRN documents.
          </p>
        </div>

        {companyLoading ? (
          <div className="py-12 text-center">
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600" />
          </div>
        ) : (
          <form onSubmit={handleSaveCompany} className="space-y-4 text-xs">
            <div className="flex items-center space-x-4 p-3 rounded-lg border border-slate-200 bg-slate-50/70">
              <div className="w-14 h-14 rounded-lg bg-white border border-slate-200 p-1 flex items-center justify-center overflow-hidden shrink-0">
                {companyForm.logoUrl ? (
                  <img src={companyForm.logoUrl} alt="Company Logo" className="w-full h-full object-contain" />
                ) : (
                  <Building2 className="w-6 h-6 text-slate-400" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-800">Company Brand Logo</p>
                <p className="text-[11px] text-slate-500">PNG, JPG, WEBP or SVG (max 5MB)</p>
              </div>
              <div className="flex items-center space-x-2">
                <label className="cursor-pointer inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{companyForm.logoUrl ? 'Change' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    disabled={!canEdit}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const logoData = await readAndOptimizeLogoFile(file);
                        setCompanyForm((prev) => ({ ...prev, logoUrl: logoData }));
                      } catch (err: any) {
                        alert(err.message || 'Invalid logo image');
                      } finally {
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
                {companyForm.logoUrl && (
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => setCompanyForm((prev) => ({ ...prev, logoUrl: '' }))}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-semibold"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Company Legal Name *</label>
                <input
                  type="text"
                  required
                  value={companyForm.name}
                  onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">GSTIN Tax Identifier</label>
                <input
                  type="text"
                  placeholder="e.g. 24AAACA1234A1Z5"
                  value={companyForm.taxNumber}
                  onChange={(e) => setCompanyForm({ ...companyForm, taxNumber: e.target.value.toUpperCase() })}
                  className="w-full p-2 border border-slate-200 font-mono text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">PAN Card Number</label>
                <input
                  type="text"
                  placeholder="e.g. AAACA1234A"
                  value={companyForm.panNumber}
                  onChange={(e) => setCompanyForm({ ...companyForm, panNumber: e.target.value.toUpperCase() })}
                  className="w-full p-2 border border-slate-200 font-mono text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Official Email Address *</label>
                <input
                  type="email"
                  required
                  value={companyForm.email}
                  onChange={(e) => setCompanyForm({ ...companyForm, email: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Official Contact Phone *</label>
                <input
                  type="text"
                  required
                  value={companyForm.phone}
                  onChange={(e) => setCompanyForm({ ...companyForm, phone: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Official Website</label>
                <input
                  type="text"
                  placeholder="https://..."
                  value={companyForm.website}
                  onChange={(e) => setCompanyForm({ ...companyForm, website: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Registered Address (Factory / Premises) *</label>
              <textarea
                rows={2}
                required
                value={companyForm.address}
                onChange={(e) => setCompanyForm({ ...companyForm, address: e.target.value })}
                className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">City *</label>
                <input
                  type="text"
                  required
                  value={companyForm.city}
                  onChange={(e) => setCompanyForm({ ...companyForm, city: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">State *</label>
                <input
                  type="text"
                  required
                  value={companyForm.state}
                  onChange={(e) => setCompanyForm({ ...companyForm, state: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pincode *</label>
                <input
                  type="text"
                  required
                  value={companyForm.pincode}
                  onChange={(e) => setCompanyForm({ ...companyForm, pincode: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <button
                type="submit"
                disabled={!canEdit}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-colors disabled:opacity-50"
              >
                Save Business Profile
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Email & SMTP Configuration (Gmail + Custom Domain SMTP) */}
      <div className="bg-white border border-slate-200 p-6 shadow-xs max-w-4xl space-y-5">
        <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base text-slate-900 flex items-center space-x-2">
              <Mail className="w-4 h-4 text-blue-600" />
              <span>Email &amp; SMTP Mail Server Configuration</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure Gmail (App Password) or your Custom Domain SMTP to email Quotations &amp; Proforma Invoices directly to customers.
            </p>
          </div>
          {emailConfigData?.lastTestedAt && (
            <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
              Verified {new Date(emailConfigData.lastTestedAt).toLocaleDateString('en-IN')}
            </span>
          )}
        </div>

        {emailConfigLoading ? (
          <div className="py-8 text-center">
            <Loader2 className="w-5 h-5 animate-spin mx-auto text-blue-600" />
          </div>
        ) : (
          <form onSubmit={handleSaveEmailConfig} className="space-y-4 text-xs">
            {/* Provider Mode Toggle */}
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={!canEdit}
                onClick={() =>
                  setEmailForm((prev) => ({
                    ...prev,
                    providerType: 'GMAIL',
                    smtpHost: 'smtp.gmail.com',
                    smtpPort: 465,
                    smtpSecure: true
                  }))
                }
                className={`px-4 py-2 font-bold border transition-colors ${
                  emailForm.providerType === 'GMAIL'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Gmail SMTP (App Password)
              </button>
              <button
                type="button"
                disabled={!canEdit}
                onClick={() =>
                  setEmailForm((prev) => ({
                    ...prev,
                    providerType: 'CUSTOM_SMTP',
                    smtpHost: prev.smtpHost === 'smtp.gmail.com' ? '' : prev.smtpHost,
                    smtpPort: prev.smtpPort === 465 ? 587 : prev.smtpPort,
                    smtpSecure: false
                  }))
                }
                className={`px-4 py-2 font-bold border transition-colors ${
                  emailForm.providerType === 'CUSTOM_SMTP'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Custom Domain SMTP
              </button>
            </div>

            {emailForm.providerType === 'GMAIL' && (
              <div className="p-3 bg-blue-50 border border-blue-200 text-blue-900 text-[11px]">
                <strong>Gmail Tip:</strong> Enable 2-Step Verification on your Google Account, generate a 16-character{' '}
                <strong>App Password</strong>, and paste it in the SMTP Password field below (`smtp.gmail.com`, Port `465`).
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {emailForm.providerType === 'CUSTOM_SMTP' && (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">SMTP Host *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. smtp.yourdomain.com or mail.zoho.com"
                      value={emailForm.smtpHost}
                      onChange={(e) => setEmailForm({ ...emailForm, smtpHost: e.target.value })}
                      className="w-full p-2 border border-slate-200 text-xs font-mono focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">SMTP Port *</label>
                      <input
                        type="number"
                        required
                        value={emailForm.smtpPort}
                        onChange={(e) => setEmailForm({ ...emailForm, smtpPort: Number(e.target.value) })}
                        className="w-full p-2 border border-slate-200 text-xs font-mono focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="flex items-end pb-2">
                      <label className="inline-flex items-center space-x-2 cursor-pointer font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={emailForm.smtpSecure}
                          onChange={(e) => setEmailForm({ ...emailForm, smtpSecure: e.target.checked })}
                        />
                        <span>Use SSL (Port 465)</span>
                      </label>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">SMTP Email / Username *</label>
                <input
                  type="text"
                  required
                  placeholder="sales@yourcompany.com"
                  value={emailForm.smtpUser}
                  onChange={(e) => setEmailForm({ ...emailForm, smtpUser: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {emailForm.providerType === 'GMAIL' ? 'Gmail App Password *' : 'SMTP Password *'}
                </label>
                <input
                  type="password"
                  required={!emailConfigData?.hasPassword}
                  placeholder={emailConfigData?.hasPassword ? 'Saved (enter new to replace)' : 'Enter app/SMTP password'}
                  value={emailForm.smtpPass}
                  onChange={(e) => setEmailForm({ ...emailForm, smtpPass: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs font-mono focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Sender Display Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Acme Sales Team"
                  value={emailForm.fromName}
                  onChange={(e) => setEmailForm({ ...emailForm, fromName: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">From Email Address *</label>
                <input
                  type="email"
                  required
                  placeholder="sales@yourcompany.com"
                  value={emailForm.fromEmail}
                  onChange={(e) => setEmailForm({ ...emailForm, fromEmail: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Reply-To Email (Optional)</label>
                <input
                  type="email"
                  placeholder="info@yourcompany.com"
                  value={emailForm.replyToEmail}
                  onChange={(e) => setEmailForm({ ...emailForm, replyToEmail: e.target.value })}
                  className="w-full p-2 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center space-x-2">
                <input
                  type="email"
                  placeholder="Test recipient email..."
                  value={testRecipient}
                  onChange={(e) => setTestRecipient(e.target.value)}
                  className="p-2 border border-slate-200 text-xs w-56"
                />
                <button
                  type="button"
                  disabled={!canEdit || emailTesting}
                  onClick={handleSendTestEmail}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-2 border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-xs disabled:opacity-50"
                >
                  {emailTesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>Send Test Email</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={!canEdit || emailSaving}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-colors disabled:opacity-50 flex items-center space-x-1.5"
              >
                {emailSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save SMTP Settings</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
