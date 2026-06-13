import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { 
  FileSpreadsheet, Loader2, Filter, Printer
} from 'lucide-react';

export const Reports: React.FC = () => {
  const [activeReport, setActiveReport] = useState<'inventory' | 'sales' | 'purchases' | 'suppliers' | 'customers' | 'profit-loss'>('inventory');
  
  // States
  const [reportData, setReportData] = useState<any[]>([]);
  const [profitLossData, setProfitLossData] = useState<any | null>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  
  // Filters State
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [customerId, setCustomerId] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch filters dropdown options
  const fetchFilterOptions = async () => {
    try {
      const [cats, sups, custs] = await Promise.all([
        api.get('/categories'),
        api.get('/suppliers'),
        api.get('/customers')
      ]);
      if (cats.data.success) setCategories(cats.data.data);
      if (sups.data.success) setSuppliers(sups.data.data);
      if (custs.data.success) setCustomers(custs.data.data);
    } catch (err) {
      console.error('Failed to load filter options', err);
    }
  };

  useEffect(() => {
    fetchFilterOptions();
  }, []);

  const runReport = async () => {
    setLoading(true);
    setError(null);
    try {
      let endpoint = `/reports/${activeReport}`;
      const params: any = {};

      if (activeReport === 'inventory' && categoryId) {
        params.category_id = categoryId;
      } else if (activeReport === 'sales') {
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
        if (customerId) params.customer_id = customerId;
      } else if (activeReport === 'purchases') {
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
        if (supplierId) params.supplier_id = supplierId;
      } else if (activeReport === 'profit-loss') {
        if (startDate) params.startDate = startDate;
        if (endDate) params.endDate = endDate;
      }

      const response = await api.get(endpoint, { params });
      if (response.data.success) {
        if (activeReport === 'profit-loss') {
          setProfitLossData(response.data.data);
        } else {
          setReportData(response.data.data);
        }
      }
    } catch (err) {
      console.error(err);
      setError('Failed to generate report parameters.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runReport();
  }, [activeReport, categoryId, supplierId, customerId]);

  const handlePrint = () => {
    window.print();
  };

  // Convert report JSON data to CSV string and download
  const handleExportCSV = () => {
    if (activeReport === 'profit-loss') {
      if (!profitLossData) return;
      const csvContent = 
        `Profit & Loss Report\n` +
        `Date Range: ${profitLossData.startDate || 'All Time'} to ${profitLossData.endDate || 'All Time'}\n\n` +
        `Metric,Amount (₹)\n` +
        `Total Sales Revenue,${profitLossData.revenue.toFixed(2)}\n` +
        `Estimated COGS,${profitLossData.cogs.toFixed(2)}\n` +
        `Gross Profit,${profitLossData.grossProfit.toFixed(2)}\n` +
        `Estimated Net Profit,${profitLossData.netProfit.toFixed(2)}\n` +
        `Purchasing Capital spent,${profitLossData.inventorySpent.toFixed(2)}\n`;

      triggerDownload(csvContent, 'profit_loss_report.csv');
      return;
    }

    if (reportData.length === 0) return;

    // Build headers from object keys
    const headers = Object.keys(reportData[0]);
    const csvRows = [
      headers.join(','), // Header row
      ...reportData.map(row => 
        headers.map(fieldName => {
          const val = row[fieldName];
          // Escape quotes and commas
          if (typeof val === 'string') {
            return `"${val.replace(/"/g, '""')}"`;
          }
          return val === null ? '' : val;
        }).join(',')
      )
    ];

    triggerDownload(csvRows.join('\n'), `${activeReport}_report.csv`);
  };

  const triggerDownload = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      
      {/* Print Sheet Styles */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #report-table-print, #report-table-print * {
            visibility: visible;
          }
          #report-table-print {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 20px;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Head */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Reports & Analytics</h2>
          <p className="text-xs text-[var(--color-text-secondary)] mt-1">Audit business sheets, download spreadsheets, and verify financial balances.</p>
        </div>

        <div className="flex items-center gap-2 no-print">
          <button
            onClick={handleExportCSV}
            disabled={activeReport !== 'profit-loss' && reportData.length === 0}
            className="flex items-center justify-center gap-1.5 px-4 py-2 border border-[var(--color-border)] hover:bg-[var(--color-bg-secondary)] rounded-xl text-xs font-semibold disabled:opacity-40 cursor-pointer shadow-sm bg-[var(--color-bg-secondary)]"
          >
            <FileSpreadsheet size={14} className="text-emerald-600" />
            Export CSV / Excel
          </button>
          <button
            onClick={handlePrint}
            disabled={activeReport !== 'profit-loss' && reportData.length === 0}
            className="flex items-center justify-center gap-1.5 px-4 py-2 border border-[var(--color-border)] hover:bg-[var(--color-bg-secondary)] rounded-xl text-xs font-semibold disabled:opacity-40 cursor-pointer shadow-sm bg-[var(--color-bg-secondary)]"
          >
            <Printer size={14} />
            Print Report
          </button>
        </div>
      </div>

      {/* Report Switcher Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--color-border)] pb-3 no-print">
        {[
          { id: 'inventory', name: 'Inventory Status' },
          { id: 'sales', name: 'Sales Ledger' },
          { id: 'purchases', name: 'Purchases Ledger' },
          { id: 'suppliers', name: 'Supplier Activity' },
          { id: 'customers', name: 'Customer Activity' },
          { id: 'profit-loss', name: 'Profit & Loss (P&L)' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveReport(tab.id as any)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeReport === tab.id 
                ? 'bg-[var(--color-brand-primary)] text-white shadow-sm' 
                : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)]'
            }`}
          >
            {tab.name}
          </button>
        ))}
      </div>

      {/* Filters Toolbar */}
      <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-5 shadow-sm no-print space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-text-secondary)]">
          <Filter size={15} />
          <span>Report Parameters</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {/* Date range filters for ledgers and P&L */}
          {(activeReport === 'sales' || activeReport === 'purchases' || activeReport === 'profit-loss') && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-[var(--color-text-muted)] uppercase mb-1">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="block w-full px-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-[var(--color-text-muted)] uppercase mb-1">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="block w-full px-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
                />
              </div>
            </>
          )}

          {/* Category filter for Inventory */}
          {activeReport === 'inventory' && (
            <div>
              <label className="block text-[10px] font-bold text-[var(--color-text-muted)] uppercase mb-1">Product Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="block w-full px-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
              >
                <option value="">All Categories</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          )}

          {/* Supplier filter for purchases */}
          {activeReport === 'purchases' && (
            <div>
              <label className="block text-[10px] font-bold text-[var(--color-text-muted)] uppercase mb-1">Filter by Supplier</label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="block w-full px-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
              >
                <option value="">All Suppliers</option>
                {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          )}

          {/* Customer filter for sales */}
          {activeReport === 'sales' && (
            <div>
              <label className="block text-[10px] font-bold text-[var(--color-text-muted)] uppercase mb-1">Filter by Customer</label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="block w-full px-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
              >
                <option value="">All Customers</option>
                {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-[var(--color-border)]">
          <button
            onClick={runReport}
            className="px-5 py-2 bg-[var(--color-brand-primary)] text-white text-xs font-bold rounded-xl hover:opacity-95 shadow-sm cursor-pointer"
          >
            Generate Report
          </button>
        </div>
      </div>

      {/* Report Data display area */}
      <div id="report-table-print" className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-6 shadow-sm">
        
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24">
            <Loader2 size={32} className="animate-spin text-[var(--color-brand-primary)]" />
            <p className="text-xs text-[var(--color-text-secondary)] mt-2">Compiling ledger data...</p>
          </div>
        ) : error ? (
          <div className="p-4 bg-red-50 text-red-600 rounded-xl text-xs font-semibold">{error}</div>
        ) : (
          <>
            {/* 1. Inventory Status Report Grid */}
            {activeReport === 'inventory' && (
              <div className="space-y-4">
                <h3 className="font-bold text-sm mb-4">Inventory Valuation Status</h3>
                <div className="overflow-x-auto text-xs">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)] font-semibold">
                        <th className="pb-3">SKU</th>
                        <th className="pb-3">Product Name</th>
                        <th className="pb-3">Category</th>
                        <th className="pb-3 text-center">Stock</th>
                        <th className="pb-3 text-right">Cost Price</th>
                        <th className="pb-3 text-right">Selling Price</th>
                        <th className="pb-3 text-right">Valuation (Cost)</th>
                        <th className="pb-3 text-right">Valuation (Sale)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]">
                      {reportData.map((item) => (
                        <tr key={item.id} className="hover:bg-[var(--color-bg-tertiary)]/50 transition-colors">
                          <td className="py-3 font-semibold text-[var(--color-text-muted)] font-mono">{item.sku}</td>
                          <td className="py-3 font-medium text-[var(--color-text-secondary)]">{item.name}</td>
                          <td className="py-3 text-[var(--color-text-secondary)]">{item.category_name}</td>
                          <td className="py-3 text-center font-bold">{item.quantity}</td>
                          <td className="py-3 text-right">₹{parseFloat(item.cost_price).toFixed(2)}</td>
                          <td className="py-3 text-right">₹{parseFloat(item.selling_price).toFixed(2)}</td>
                          <td className="py-3 text-right font-semibold">₹{parseFloat(item.total_cost_value).toFixed(2)}</td>
                          <td className="py-3 text-right font-bold text-[var(--color-brand-primary)]">₹{parseFloat(item.total_selling_value).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 2. Sales Report Ledger */}
            {activeReport === 'sales' && (
              <div className="space-y-4">
                <h3 className="font-bold text-sm mb-4">Sales Billing Ledger</h3>
                <div className="overflow-x-auto text-xs">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)] font-semibold">
                        <th className="pb-3">Invoice Number</th>
                        <th className="pb-3">Date</th>
                        <th className="pb-3">Customer</th>
                        <th className="pb-3">Depot</th>
                        <th className="pb-3">Method</th>
                        <th className="pb-3 text-right">Discount</th>
                        <th className="pb-3 text-right">Tax</th>
                        <th className="pb-3 text-right">Grand Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]">
                      {reportData.map((s) => (
                        <tr key={s.id} className="hover:bg-[var(--color-bg-tertiary)]/50 transition-colors">
                          <td className="py-3 font-bold text-[var(--color-text-secondary)]">{s.invoice_number}</td>
                          <td className="py-3 text-[var(--color-text-muted)]">{new Date(s.sale_date).toLocaleDateString()}</td>
                          <td className="py-3 font-semibold">{s.customer_name}</td>
                          <td className="py-3 text-[var(--color-text-secondary)]">{s.warehouse_name}</td>
                          <td className="py-3">{s.payment_method}</td>
                          <td className="py-3 text-right text-[var(--color-accent-danger)]">-₹{parseFloat(s.discount).toFixed(2)}</td>
                          <td className="py-3 text-right">+₹{parseFloat(s.tax).toFixed(2)}</td>
                          <td className="py-3 text-right font-black text-[var(--color-accent-success)]">₹{parseFloat(s.total_amount).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 3. Purchases Report Ledger */}
            {activeReport === 'purchases' && (
              <div className="space-y-4">
                <h3 className="font-bold text-sm mb-4">Purchasing Cost Ledger</h3>
                <div className="overflow-x-auto text-xs">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)] font-semibold">
                        <th className="pb-3">PO Number</th>
                        <th className="pb-3">Date</th>
                        <th className="pb-3">Supplier Name</th>
                        <th className="pb-3">Delivery Warehouse</th>
                        <th className="pb-3">Payment status</th>
                        <th className="pb-3 text-right">Order Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]">
                      {reportData.map((p) => (
                        <tr key={p.id} className="hover:bg-[var(--color-bg-tertiary)]/50 transition-colors">
                          <td className="py-3 font-bold text-[var(--color-text-secondary)]">{p.purchase_number}</td>
                          <td className="py-3 text-[var(--color-text-muted)]">{new Date(p.purchase_date).toLocaleDateString()}</td>
                          <td className="py-3 font-semibold">{p.supplier_name}</td>
                          <td className="py-3 text-[var(--color-text-secondary)]">{p.warehouse_name}</td>
                          <td className="py-3">
                            <span className="font-bold text-[10px] uppercase text-[var(--color-text-muted)]">{p.payment_status}</span>
                          </td>
                          <td className="py-3 text-right font-black text-[var(--color-text-primary)]">₹{parseFloat(p.total_amount).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 4. Supplier aggregate report */}
            {activeReport === 'suppliers' && (
              <div className="space-y-4">
                <h3 className="font-bold text-sm mb-4">Supplier Procurement Volume Summary</h3>
                <div className="overflow-x-auto text-xs">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)] font-semibold">
                        <th className="pb-3">Supplier Name</th>
                        <th className="pb-3">Company Name</th>
                        <th className="pb-3">Contact Email</th>
                        <th className="pb-3 text-center">Procurements count</th>
                        <th className="pb-3 text-right font-bold">Aggregate Capital Spent</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]">
                      {reportData.map((s) => (
                        <tr key={s.id} className="hover:bg-[var(--color-bg-tertiary)]/50 transition-colors">
                          <td className="py-3 font-bold text-[var(--color-text-secondary)]">{s.name}</td>
                          <td className="py-3 text-[var(--color-text-secondary)]">{s.company_name}</td>
                          <td className="py-3 text-[var(--color-text-muted)]">{s.email || 'N/A'}</td>
                          <td className="py-3 text-center font-bold">{s.total_orders}</td>
                          <td className="py-3 text-right font-black text-[var(--color-brand-primary)]">₹{parseFloat(s.total_order_value).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 5. Customer aggregate report */}
            {activeReport === 'customers' && (
              <div className="space-y-4">
                <h3 className="font-bold text-sm mb-4">Customer Invoice Volume Summary</h3>
                <div className="overflow-x-auto text-xs">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)] font-semibold">
                        <th className="pb-3">Customer Name</th>
                        <th className="pb-3">Email Address</th>
                        <th className="pb-3 text-center">Sales Invoiced count</th>
                        <th className="pb-3 text-right font-bold">Aggregate Spent</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]">
                      {reportData.map((c) => (
                        <tr key={c.id} className="hover:bg-[var(--color-bg-tertiary)]/50 transition-colors">
                          <td className="py-3 font-bold text-[var(--color-text-secondary)]">{c.name}</td>
                          <td className="py-3 text-[var(--color-text-muted)]">{c.email || 'N/A'}</td>
                          <td className="py-3 text-center font-bold">{c.total_sales}</td>
                          <td className="py-3 text-right font-black text-[var(--color-accent-success)]">₹{parseFloat(c.total_spent).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 6. Profit and Loss Report Sheet */}
            {activeReport === 'profit-loss' && profitLossData && (
              <div className="space-y-6 max-w-xl mx-auto py-4">
                <div className="text-center border-b border-[var(--color-border)] pb-4 mb-4">
                  <h3 className="font-black text-base">Statement of Profit and Loss</h3>
                  <span className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase tracking-wider">
                    Date range: {profitLossData.startDate || 'All Time'} to {profitLossData.endDate || 'All Time'}
                  </span>
                </div>

                <div className="space-y-3.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <div className="flex justify-between items-center py-2.5 border-b border-[var(--color-border)]">
                    <span className="text-[var(--color-text-secondary)]">Revenue (Total Invoiced Sales)</span>
                    <span className="font-bold text-[var(--color-accent-success)]">+₹{profitLossData.revenue.toFixed(2)}</span>
                  </div>

                  <div className="flex justify-between items-center py-2.5 border-b border-[var(--color-border)]">
                    <span className="text-[var(--color-text-secondary)]">Cost of Goods Sold (COGS - Estimated)</span>
                    <span className="font-bold text-[var(--color-accent-danger)]">-₹{profitLossData.cogs.toFixed(2)}</span>
                  </div>

                  <div className="flex justify-between items-center py-3 border-b border-[var(--color-border)] text-sm font-black">
                    <span className="text-[var(--color-text-primary)]">Gross Profit margin</span>
                    <span className={profitLossData.grossProfit >= 0 ? 'text-[var(--color-accent-success)]' : 'text-[var(--color-accent-danger)]'}>
                      ₹{profitLossData.grossProfit.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-2.5 border-b border-[var(--color-border)]">
                    <span className="text-[var(--color-text-secondary)]">Operating Expenses / Depreciation</span>
                    <span className="text-[var(--color-text-muted)]">₹0.00</span>
                  </div>

                  <div className="flex justify-between items-center py-4 border-b border-[var(--color-text-primary)] border-b-2 text-base font-black">
                    <span className="text-[var(--color-brand-primary)]">Net Operating Profit</span>
                    <span className={profitLossData.netProfit >= 0 ? 'text-[var(--color-accent-success)]' : 'text-[var(--color-accent-danger)]'}>
                      ₹{profitLossData.netProfit.toFixed(2)}
                    </span>
                  </div>

                  {/* Informational Cash flow */}
                  <div className="pt-4 text-[10px] text-[var(--color-text-muted)] leading-relaxed italic border-t border-dashed border-[var(--color-border)]">
                    * Capital spent on warehouse replenishments (Purchasing Cost) in this period: <span className="font-bold text-[var(--color-text-secondary)]">₹{profitLossData.inventorySpent.toFixed(2)}</span>.
                  </div>
                </div>
              </div>
            )}
          </>
        )}

      </div>
    </div>
  );
};
