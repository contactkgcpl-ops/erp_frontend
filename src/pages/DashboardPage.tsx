import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, Link } from 'react-router-dom';
import {
  ShoppingCart,
  DollarSign,
  PackageCheck,
  Receipt,
  Download,
  Boxes,
  Warehouse,
  Loader2,
  RefreshCw,
  ExternalLink,
  Users,
  CheckCircle2,
  Clock
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';
import { api } from '../services/api';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#14b8a6'];

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [datePreset, setDatePreset] = useState<string>('THIS_MONTH');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');

  const datePresets = [
    { id: 'TODAY', label: 'Today' },
    { id: 'YESTERDAY', label: 'Yesterday' },
    { id: 'THIS_WEEK', label: 'This Week' },
    { id: 'THIS_MONTH', label: 'This Month' },
    { id: 'LAST_MONTH', label: 'Last Month' },
    { id: 'LAST_3_MONTHS', label: 'Last 3 Months' },
    { id: 'THIS_FINANCIAL_YEAR', label: 'Financial Year' },
    { id: 'ALL_TIME', label: 'All Time' },
    { id: 'CUSTOM', label: 'Custom Range' }
  ];

  const queryParams = new URLSearchParams();
  queryParams.append('dateRange', datePreset);
  if (datePreset === 'CUSTOM' && customStart && customEnd) {
    queryParams.append('startDate', customStart);
    queryParams.append('endDate', customEnd);
  }

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['dashboardAnalytics', datePreset, customStart, customEnd],
    queryFn: async () => {
      const res = await api.get(`/dashboard/profit-loss?${queryParams.toString()}`);
      return res.data.data;
    }
  });

  const handleExportCsv = () => {
    if (!data?.summaryTable) return;
    const headers = ['Particulars', 'Amount (INR)', 'Details'];
    const rows = data.summaryTable.map((row: any) => [
      `"${row.particulars}"`,
      row.amount,
      `"${row.detail || ''}"`
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r: any) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Dashboard_Summary_${datePreset}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (isLoading && !data) {
    return (
      <div className="h-96 flex flex-col items-center justify-center space-y-3">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        <p className="text-xs text-slate-500 font-medium">Loading live sales, inquiry, purchase &amp; stock analytics...</p>
      </div>
    );
  }

  const kpi = data?.kpi || {
    totalSales: 0,
    totalNetSales: 0,
    totalOrdersCount: 0,
    orderPaidAmount: 0,
    orderPendingAmount: 0,
    confirmedOrdersCount: 0,
    confirmedOrdersTotal: 0,
    confirmedPaidAmount: 0,
    confirmedPendingAmount: 0,
    pendingApprovalCount: 0,
    pendingApprovalTotal: 0,
    totalInquiries: 0,
    convertedInquiries: 0,
    activeInquiries: 0,
    lostInquiries: 0,
    totalPurchase: 0,
    totalPurchaseCount: 0,
    receivedPurchaseValue: 0,
    otherExpenses: 0,
    expensesCount: 0,
    inventoryValue: 0,
    inventoryQty: 0
  };

  const graphs = data?.graphs || {
    monthlySalesVsPurchase: [],
    expenseBreakdown: [],
    productSales: [],
    staffPerformance: [],
    inventoryValuation: {
      currentStockQty: 0,
      currentStockValuation: 0,
      lowStockCount: 0,
      outOfStockCount: 0
    }
  };

  const productSales: any[] = graphs.productSales || [];
  const summaryTable: any[] = data?.summaryTable || [];
  const collectionPercent =
    kpi.totalSales > 0 ? Math.min(100, Math.round((Number(kpi.orderPaidAmount || 0) / Number(kpi.totalSales)) * 100)) : 0;

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Date Range Filter & Actions Bar */}
      <div className="bg-white border border-slate-200 p-3 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {datePresets.map((preset) => (
              <button
                key={preset.id}
                onClick={() => setDatePreset(preset.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-none transition-all ${
                  datePreset === preset.id
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            ))}

            {datePreset === 'CUSTOM' && (
              <div className="flex items-center space-x-2 ml-2 pl-2 border-l border-slate-200">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="border border-slate-300 px-2 py-1 text-xs rounded-none bg-white"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="border border-slate-300 px-2 py-1 text-xs rounded-none bg-white"
                />
              </div>
            )}
          </div>

          <div className="flex items-center space-x-2 self-end sm:self-auto">
            <button
              onClick={() => refetch()}
              disabled={isFetching}
              className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center space-x-1.5 shadow-2xs transition-colors"
              title="Refresh Analytics"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-600 ${isFetching ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              onClick={handleExportCsv}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center space-x-1.5 shadow-2xs transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Summary</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Primary 8 Business KPI Cards (No Sold Product Cost / No Profit / No Margin) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Sales */}
        <div
          onClick={() => navigate('/orders')}
          className="bg-white border border-slate-200 p-4 shadow-2xs hover:border-blue-400 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Total Sales</span>
            <div className="p-1.5 bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 tracking-tight">
            ₹{Number(kpi.totalSales).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-100 pt-1.5">
            <span>{kpi.totalOrdersCount} Active Orders</span>
            <span className="font-semibold text-slate-700">{kpi.pendingApprovalCount} Pending Approval</span>
          </div>
        </div>

        {/* Card 2: Confirmed Orders Amount */}
        <div
          onClick={() => navigate('/orders')}
          className="bg-white border border-slate-200 p-4 shadow-2xs hover:border-emerald-400 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Order Confirm Amount</span>
            <div className="p-1.5 bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-700 tracking-tight">
            ₹{Number(kpi.confirmedOrdersTotal).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-100 pt-1.5">
            <span>{kpi.confirmedOrdersCount} Confirmed Orders</span>
            <span className="font-semibold text-emerald-700">
              Recd: ₹{Number(kpi.confirmedPaidAmount).toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* Card 3: Order Payment Received vs Pending */}
        <div
          onClick={() => navigate('/orders')}
          className="bg-white border border-slate-200 p-4 shadow-2xs hover:border-amber-400 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Order Pending Amount
            </span>
            <div className="p-1.5 bg-amber-50 text-amber-600 group-hover:bg-amber-600 group-hover:text-white transition-colors">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-rose-700 tracking-tight">
            ₹{Number(kpi.orderPendingAmount).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-100 pt-1.5">
            <span>Confirmed Pending: ₹{Number(kpi.confirmedPendingAmount).toLocaleString('en-IN')}</span>
            <span className="font-semibold text-emerald-700">{collectionPercent}% Recd</span>
          </div>
        </div>

        {/* Card 4: Total Inquiries (Leads) */}
        <div
          onClick={() => navigate('/leads')}
          className="bg-white border border-slate-200 p-4 shadow-2xs hover:border-indigo-400 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Total Inquiries (Leads)</span>
            <div className="p-1.5 bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 tracking-tight">
            {Number(kpi.totalInquiries).toLocaleString('en-IN')}
          </div>
          <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-100 pt-1.5">
            <span className="text-emerald-700 font-semibold">{kpi.convertedInquiries} Converted</span>
            <span>{kpi.activeInquiries} Active • {kpi.lostInquiries} Lost</span>
          </div>
        </div>

        {/* Card 5: Total Purchase */}
        <div
          onClick={() => navigate('/purchase')}
          className="bg-white border border-slate-200 p-4 shadow-2xs hover:border-purple-400 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Total Purchase</span>
            <div className="p-1.5 bg-purple-50 text-purple-600 group-hover:bg-purple-600 group-hover:text-white transition-colors">
              <ShoppingCart className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 tracking-tight">
            ₹{Number(kpi.totalPurchase).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-100 pt-1.5">
            <span>{kpi.totalPurchaseCount} Purchase Orders</span>
            <span className="font-semibold text-slate-700">GRN: ₹{Number(kpi.receivedPurchaseValue).toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* Card 6: Other Expenses */}
        <div
          onClick={() => navigate('/expenses')}
          className="bg-white border border-slate-200 p-4 shadow-2xs hover:border-rose-400 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Other Expenses</span>
            <div className="p-1.5 bg-rose-50 text-rose-600 group-hover:bg-rose-600 group-hover:text-white transition-colors">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 tracking-tight">
            ₹{Number(kpi.otherExpenses).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-100 pt-1.5">
            <span>Operational overheads</span>
            <span className="font-semibold text-slate-700">{kpi.expensesCount} Entries</span>
          </div>
        </div>

        {/* Card 7: Inventory Valuation */}
        <div
          onClick={() => navigate('/inventory')}
          className="bg-white border border-slate-200 p-4 shadow-2xs hover:border-sky-400 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Inventory Stock Value</span>
            <div className="p-1.5 bg-sky-50 text-sky-600 group-hover:bg-sky-600 group-hover:text-white transition-colors">
              <Warehouse className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 tracking-tight">
            ₹{Number(graphs.inventoryValuation?.currentStockValuation || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-100 pt-1.5">
            <span>{Number(graphs.inventoryValuation?.currentStockQty || 0).toLocaleString('en-IN')} Units</span>
            <span className="font-semibold text-amber-700">
              {graphs.inventoryValuation?.lowStockCount || 0} Low / {graphs.inventoryValuation?.outOfStockCount || 0} Out
            </span>
          </div>
        </div>

        {/* Card 8: Total Payment Received Across All Orders */}
        <div
          onClick={() => navigate('/orders')}
          className="bg-white border border-slate-200 p-4 shadow-2xs hover:border-emerald-400 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Total Amount Received</span>
            <div className="p-1.5 bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <PackageCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-700 tracking-tight">
            ₹{Number(kpi.orderPaidAmount).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-100 pt-1.5">
            <span>All Orders Payment Received</span>
            <span className="font-semibold text-slate-700">{collectionPercent}% Collected</span>
          </div>
        </div>
      </div>

      {/* 3. Product-Wise Sales + Monthly Trend & Expense Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Product-Wise Sales Chart + Table */}
        <div className="bg-white border border-slate-200 p-4 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Product-Wise Sales</h3>
              <p className="text-[11px] text-slate-400">Quantity sold &amp; sales revenue per product</p>
            </div>
            <Link to="/orders" className="text-blue-600 hover:underline text-[11px] font-semibold flex items-center">
              <span>Orders</span>
              <ExternalLink className="w-3 h-3 ml-1" />
            </Link>
          </div>

          {productSales.length > 0 ? (
            <>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    layout="vertical"
                    data={productSales.slice(0, 6)}
                    margin={{ top: 0, right: 20, left: 20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 10 }}
                      tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                    />
                    <YAxis type="category" dataKey="productName" tick={{ fontSize: 10 }} width={110} />
                    <Tooltip
                      formatter={(val: any) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Sales Amount']}
                    />
                    <Bar dataKey="salesValue" name="Sales (₹)" fill="#3b82f6" radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="border-t border-slate-100 pt-2 overflow-x-auto max-h-56 overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 font-bold">
                    <tr>
                      <th className="p-2">Product</th>
                      <th className="p-2 text-right">Qty Sold</th>
                      <th className="p-2 text-center">Orders</th>
                      <th className="p-2 text-right">Sales (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {productSales.map((p: any) => (
                      <tr key={p.productId} className="hover:bg-slate-50">
                        <td className="p-2 font-semibold text-slate-800">{p.productName}</td>
                        <td className="p-2 text-right font-mono text-slate-700">
                          {p.soldQuantity} {p.unit}
                        </td>
                        <td className="p-2 text-center font-mono text-slate-600">{p.orderCount}</td>
                        <td className="p-2 text-right font-mono font-bold text-blue-700">
                          ₹{Number(p.salesValue).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="text-center text-slate-400 text-xs py-16">
              <Boxes className="w-8 h-8 mx-auto text-slate-300 mb-2" />
              <span>No product sales recorded in this period</span>
            </div>
          )}
        </div>

        {/* Monthly Sales vs Purchase vs Expenses + Expense Breakdown */}
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Sales vs Purchase vs Other Expenses
                </h3>
                <p className="text-[11px] text-slate-400">Monthly volume comparison (last 6 months)</p>
              </div>
            </div>

            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={graphs.monthlySalesVsPurchase || []}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                  />
                  <Tooltip formatter={(val: any, name: any) => [`₹${Number(val).toLocaleString('en-IN')}`, name]} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="sales" name="Sales" fill="#2563eb" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="purchase" name="Purchase" fill="#8b5cf6" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="expenses" name="Other Expenses" fill="#f43f5e" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-slate-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Other Expenses Breakdown
                </h3>
                <p className="text-[11px] text-slate-400">Category-wise operational expenses</p>
              </div>
              <Link to="/expenses" className="text-blue-600 hover:underline text-[11px] font-semibold flex items-center">
                <span>View Expenses</span>
                <ExternalLink className="w-3 h-3 ml-1" />
              </Link>
            </div>

            <div className="h-48 flex flex-col justify-center">
              {graphs.expenseBreakdown && graphs.expenseBreakdown.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={graphs.expenseBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="45%"
                      innerRadius={40}
                      outerRadius={68}
                      paddingAngle={3}
                    >
                      {graphs.expenseBreakdown.map((_: any, index: number) => (
                        <Cell key={`cell-exp-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: any) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Amount']} />
                    <Legend wrapperStyle={{ fontSize: '10px' }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-center text-slate-400 text-xs py-8">
                  <Receipt className="w-7 h-7 mx-auto text-slate-300 mb-1.5" />
                  <span>No expense data recorded in this period</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 5. Business Summary Table */}
      <div className="bg-white border border-slate-200 overflow-hidden shadow-2xs">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div>
            <h2 className="font-bold text-sm text-slate-800">Business Operations Summary</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Sales, Confirmed Order Payment Collection, Purchases, Other Expenses &amp; Inventory Stock overview
            </p>
          </div>
          <span className="text-xs text-slate-500 font-mono">Currency: INR (₹)</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/70 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                <th className="p-3">Particulars</th>
                <th className="p-3 text-right">Amount (₹)</th>
                <th className="p-3">Details / Breakdown</th>
                <th className="p-3 text-center">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summaryTable.map((row: any, idx: number) => (
                <tr key={idx} className="hover:bg-slate-50/80 text-slate-700">
                  <td className="p-3 font-semibold text-slate-900">{row.particulars}</td>
                  <td className="p-3 text-right font-mono font-bold text-slate-900">
                    ₹{Number(row.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="p-3 text-slate-500 text-[11px]">{row.detail}</td>
                  <td className="p-3 text-center">
                    {row.drilldownUrl ? (
                      <button
                        onClick={() => navigate(row.drilldownUrl)}
                        className="px-2 py-0.5 text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                      >
                        Open &rarr;
                      </button>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
