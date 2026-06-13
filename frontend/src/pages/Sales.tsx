import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { 
  Plus, X, Loader2, Trash2, Eye, Printer, Receipt
} from 'lucide-react';

interface SaleItemInput {
  product_id: number;
  quantity: number;
  selling_price: number;
  available_qty: number; // For validation checks
}

interface SaleInvoice {
  id: number;
  invoice_number: string;
  customer_name: string;
  warehouse_name: string;
  sale_date: string;
  discount: string;
  tax: string;
  total_amount: string;
  payment_method: string;
}

interface Customer {
  id: number;
  name: string;
}

interface Warehouse {
  id: number;
  name: string;
}

interface Product {
  id: number;
  name: string;
  sku: string;
  selling_price: string;
  quantity: number; // Total quantity
}

export const Sales: React.FC = () => {
  const [sales, setSales] = useState<SaleInvoice[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Creation State
  const [createMode, setCreateMode] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedWarehouseId, setSelectedWarehouseId] = useState('');
  const [discountVal, setDiscountVal] = useState('0');
  const [taxVal, setTaxVal] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [invoiceItems, setInvoiceItems] = useState<SaleItemInput[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Details & Printable Invoice Modal
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [activeSale, setActiveSale] = useState<any | null>(null);
  const [fetchingDetails, setFetchingDetails] = useState(false);

  const fetchSales = async () => {
    setLoading(true);
    try {
      const response = await api.get('/sales');
      if (response.data.success) {
        setSales(response.data.data);
      }
    } catch (err) {
      console.error(err);
      setError('Could not sync sales invoices.');
    } finally {
      setLoading(false);
    }
  };

  const fetchFormOptions = async () => {
    try {
      const [custs, whs, prods] = await Promise.all([
        api.get('/customers'),
        api.get('/inventory/warehouses'),
        api.get('/products?limit=100')
      ]);
      if (custs.data.success) setCustomers(custs.data.data);
      if (whs.data.success) setWarehouses(whs.data.data);
      if (prods.data.success) setProducts(prods.data.data);
    } catch (err) {
      console.error('Failed to load form options:', err);
    }
  };

  useEffect(() => {
    fetchSales();
    fetchFormOptions();
  }, []);

  const handleAddRow = () => {
    setInvoiceItems(prev => [
      ...prev,
      { product_id: 0, quantity: 1, selling_price: 0, available_qty: 0 }
    ]);
  };

  const handleRemoveRow = (index: number) => {
    setInvoiceItems(prev => prev.filter((_, i) => i !== index));
  };

  // Check product stock at the selected warehouse when adding/modifying row
  const checkStockAndSetPrice = async (index: number, prodId: number, whId: number) => {
    if (!prodId || !whId) return;

    try {
      const response = await api.get(`/products/${prodId}`);
      if (response.data.success) {
        const prodDetails = response.data.data;
        // Find warehouse stock
        const whStock = prodDetails.warehouse_stocks.find((s: any) => s.warehouse_name === warehouses.find(w => w.id === whId)?.name);
        const available = whStock ? whStock.quantity : 0;
        
        setInvoiceItems(prev => {
          const copy = [...prev];
          copy[index].available_qty = available;
          copy[index].selling_price = parseFloat(prodDetails.selling_price) || 0;
          return copy;
        });
      }
    } catch (err) {
      console.error('Failed to fetch product stock details', err);
    }
  };

  const handleRowChange = (index: number, field: keyof SaleItemInput, val: any) => {
    setInvoiceItems(prev => {
      const copy = [...prev];
      if (field === 'product_id') {
        const prodId = parseInt(val, 10);
        copy[index].product_id = prodId;
        if (selectedWarehouseId) {
          checkStockAndSetPrice(index, prodId, parseInt(selectedWarehouseId, 10));
        }
      } else if (field === 'quantity') {
        copy[index].quantity = parseInt(val, 10) || 0;
      } else if (field === 'selling_price') {
        copy[index].selling_price = parseFloat(val) || 0;
      }
      return copy;
    });
  };

  // Re-verify stock for all rows if the warehouse is changed
  useEffect(() => {
    if (selectedWarehouseId && invoiceItems.length > 0) {
      invoiceItems.forEach((item, index) => {
        if (item.product_id) {
          checkStockAndSetPrice(index, item.product_id, parseInt(selectedWarehouseId, 10));
        }
      });
    }
  }, [selectedWarehouseId]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId || !selectedWarehouseId || invoiceItems.length === 0) {
      setFormError('Customer, source warehouse, and at least one item are required.');
      return;
    }

    // Verify inputs
    const invalidItem = invoiceItems.find(item => item.product_id === 0 || item.quantity <= 0 || item.selling_price < 0);
    if (invalidItem) {
      setFormError('Please ensure all rows have a valid product, quantity > 0, and selling price >= 0.');
      return;
    }

    // Verify stock availability
    const stockOutItem = invoiceItems.find(item => item.quantity > item.available_qty);
    if (stockOutItem) {
      const prodName = products.find(p => p.id === stockOutItem.product_id)?.name || 'Product';
      setFormError(`Insufficient stock for "${prodName}". Available: ${stockOutItem.available_qty}, Requested: ${stockOutItem.quantity}.`);
      return;
    }

    setSubmitting(true);
    setFormError(null);

    const payload = {
      customer_id: parseInt(selectedCustomerId, 10),
      warehouse_id: parseInt(selectedWarehouseId, 10),
      discount: parseFloat(discountVal) || 0.00,
      tax: parseFloat(taxVal) || 0.00,
      payment_method: paymentMethod,
      items: invoiceItems.map(item => ({
        product_id: item.product_id,
        quantity: item.quantity,
        selling_price: item.selling_price
      }))
    };

    try {
      const response = await api.post('/sales', payload);
      if (response.data.success) {
        setSuccess('Sales invoice created successfully and stock reduced!');
        setCreateMode(false);
        setSelectedCustomerId('');
        setSelectedWarehouseId('');
        setDiscountVal('0');
        setTaxVal('0');
        setPaymentMethod('Cash');
        setInvoiceItems([]);
        fetchSales();
      }
    } catch (err: any) {
      console.error(err);
      setFormError(err.response?.data?.message || 'Failed to submit sales invoice.');
    } finally {
      setSubmitting(false);
      setTimeout(() => setSuccess(null), 3000);
    }
  };

  const openDetails = async (id: number) => {
    setFetchingDetails(true);
    setDetailsOpen(true);
    try {
      const response = await api.get(`/sales/${id}`);
      if (response.data.success) {
        setActiveSale(response.data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setFetchingDetails(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Calculates subtotal
  const calculateSubtotal = () => {
    return invoiceItems.reduce((acc, curr) => acc + (curr.quantity * curr.selling_price), 0);
  };

  // Calculates grand total
  const calculateGrandTotal = () => {
    return calculateSubtotal() - (parseFloat(discountVal) || 0) + (parseFloat(taxVal) || 0);
  };

  return (
    <div className="space-y-6">
      
      {/* Dynamic Printing Style Sheet Injector */}
      <style>{`
        @media print {
          /* Hide everything in layout shell */
          body * {
            visibility: hidden;
            background: white !important;
            color: black !important;
          }
          /* Show only the targeted invoice component */
          #printable-invoice, #printable-invoice * {
            visibility: visible;
          }
          #printable-invoice {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 30px;
            border: none !important;
            background: white !important;
            box-shadow: none !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Head */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Sales Invoicing</h2>
          <p className="text-xs text-[var(--color-text-secondary)] mt-1">Create client sales invoices, verify stock allocations, and manage accounts billing.</p>
        </div>

        {!createMode && (
          <button
            onClick={() => { setCreateMode(true); handleAddRow(); }}
            className="flex items-center justify-center gap-2 py-2.5 px-4 bg-[var(--color-brand-primary)] text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-sm cursor-pointer self-start sm:self-auto animate-pulse-slow"
          >
            <Plus size={16} />
            Create Sales Invoice
          </button>
        )}
      </div>

      {success && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-xl text-xs font-medium dark:bg-emerald-900/10 dark:border-emerald-900/30 dark:text-emerald-400">
          {success}
        </div>
      )}

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-medium dark:bg-red-900/10 dark:border-red-900/30 dark:text-red-400">
          {error}
        </div>
      )}

      {createMode ? (
        /* Invoice Creator Form */
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-6 shadow-sm">
          <div className="flex justify-between items-center pb-4 border-b border-[var(--color-border)] mb-6">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Receipt size={18} className="text-[var(--color-brand-primary)]" />
              New Invoice Details
            </h3>
            <button 
              onClick={() => { setCreateMode(false); setInvoiceItems([]); }} 
              className="p-1 border border-[var(--color-border)] rounded-lg hover:bg-[var(--color-bg-tertiary)] text-xs text-[var(--color-text-secondary)] cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <form onSubmit={handleCreateSubmit} className="space-y-6">
            {formError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-semibold">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-[var(--color-text-secondary)] uppercase mb-1">Select Customer *</label>
                <select
                  required
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className="block w-full px-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
                >
                  <option value="">Choose Customer</option>
                  {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[var(--color-text-secondary)] uppercase mb-1">Source Warehouse *</label>
                <select
                  required
                  value={selectedWarehouseId}
                  onChange={(e) => setSelectedWarehouseId(e.target.value)}
                  className="block w-full px-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
                >
                  <option value="">Choose Warehouse</option>
                  {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[var(--color-text-secondary)] uppercase mb-1">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="block w-full px-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
                >
                  <option value="Cash">Cash</option>
                  <option value="Card">Card</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Credit">Credit</option>
                </select>
              </div>
            </div>

            {/* Dynamic Items Table */}
            <div className="border-t border-[var(--color-border)] pt-5 space-y-4">
              <div className="flex justify-between items-center">
                <span className="font-bold text-xs">Invoice Billing Items</span>
                <button
                  type="button"
                  onClick={handleAddRow}
                  disabled={!selectedWarehouseId}
                  title={!selectedWarehouseId ? 'Select source warehouse first' : ''}
                  className="px-3 py-1.5 bg-[var(--color-bg-tertiary)] hover:bg-[var(--color-border)] disabled:opacity-50 rounded-lg text-[10px] font-bold text-[var(--color-text-secondary)] cursor-pointer"
                >
                  + Add Product Item
                </button>
              </div>

              {!selectedWarehouseId ? (
                <div className="text-center py-8 text-xs text-[var(--color-text-muted)] border border-dashed border-[var(--color-border)] rounded-2xl">
                  Please select a source warehouse to activate item selection.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)] font-semibold">
                        <th className="pb-2 w-1/3">Product *</th>
                        <th className="pb-2 text-center w-20">Qty *</th>
                        <th className="pb-2 text-center w-24">Stock Available</th>
                        <th className="pb-2 text-right w-24">Price Unit * (₹)</th>
                        <th className="pb-2 text-right w-24">Subtotal (₹)</th>
                        <th className="pb-2 text-right w-16">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]">
                      {invoiceItems.map((item, index) => (
                        <tr key={index}>
                          <td className="py-2.5 pr-2">
                            <select
                              required
                              value={item.product_id}
                              onChange={(e) => handleRowChange(index, 'product_id', e.target.value)}
                              className="block w-full px-2 py-1.5 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
                            >
                              <option value="0">Choose item...</option>
                              {products.map(p => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
                            </select>
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              required
                              min="1"
                              value={item.quantity}
                              onChange={(e) => handleRowChange(index, 'quantity', e.target.value)}
                              className="block w-20 px-2 py-1.5 bg-[var(--color-bg-primary)] border border-[var(--color-border)] text-center rounded-xl text-xs focus:outline-none"
                            />
                          </td>
                          <td className="py-2.5 px-2 text-center font-semibold text-[var(--color-text-secondary)]">
                            {item.available_qty}
                          </td>
                          <td className="py-2.5">
                            <input
                              type="number"
                              step="0.01"
                              required
                              min="0"
                              value={item.selling_price}
                              onChange={(e) => handleRowChange(index, 'selling_price', e.target.value)}
                              className="block w-24 px-2 py-1.5 bg-[var(--color-bg-primary)] border border-[var(--color-border)] text-right rounded-xl text-xs focus:outline-none ml-auto"
                            />
                          </td>
                          <td className="py-2.5 text-right font-bold text-[var(--color-text-secondary)]">
                            {(item.quantity * item.selling_price).toFixed(2)}
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemoveRow(index)}
                              disabled={invoiceItems.length <= 1}
                              className="p-1.5 text-[var(--color-text-muted)] hover:text-[var(--color-accent-danger)] hover:bg-[var(--color-bg-tertiary)] rounded-lg disabled:opacity-40"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Discount / Tax totals */}
              {selectedWarehouseId && (
                <div className="border-t border-[var(--color-border)] pt-5 grid grid-cols-1 md:grid-cols-3 gap-6">
                  
                  {/* Summary inputs */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <label className="font-semibold text-[var(--color-text-secondary)]">Discount (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={discountVal}
                        onChange={(e) => setDiscountVal(e.target.value)}
                        className="w-24 px-2 py-1.5 bg-[var(--color-bg-primary)] border border-[var(--color-border)] text-right rounded-xl text-xs focus:outline-none"
                      />
                    </div>
                    
                    <div className="flex items-center justify-between text-xs">
                      <label className="font-semibold text-[var(--color-text-secondary)]">Tax / GST (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={taxVal}
                        onChange={(e) => setTaxVal(e.target.value)}
                        className="w-24 px-2 py-1.5 bg-[var(--color-bg-primary)] border border-[var(--color-border)] text-right rounded-xl text-xs focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Spacer */}
                  <div className="hidden md:block"></div>

                  {/* Summary calculation display */}
                  <div className="bg-[var(--color-bg-tertiary)] p-4 rounded-2xl border border-[var(--color-border)] text-xs font-semibold space-y-2">
                    <div className="flex justify-between">
                      <span className="text-[var(--color-text-secondary)]">Subtotal:</span>
                      <span>₹{calculateSubtotal().toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-[var(--color-accent-danger)]">
                      <span>Discount (-) :</span>
                      <span>₹{parseFloat(discountVal || '0').toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-[var(--color-text-secondary)]">
                      <span>Tax (+) :</span>
                      <span>₹{parseFloat(taxVal || '0').toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between border-t border-[var(--color-border)] pt-2 text-sm font-black">
                      <span className="text-[var(--color-brand-primary)]">Grand Total:</span>
                      <span className="text-[var(--color-brand-primary)]">₹{calculateGrandTotal().toFixed(2)}</span>
                    </div>
                  </div>

                </div>
              )}
            </div>

            <div className="border-t border-[var(--color-border)] pt-5 flex justify-end gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="flex items-center justify-center gap-1.5 px-5 py-2.5 bg-[var(--color-brand-primary)] text-white hover:opacity-95 rounded-xl text-xs font-semibold disabled:opacity-50 cursor-pointer shadow-sm"
              >
                {submitting && <Loader2 size={12} className="animate-spin" />}
                Generate Invoiced Sale
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* Sales Invoices List */
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-6 shadow-sm">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-24">
              <Loader2 size={32} className="animate-spin text-[var(--color-brand-primary)]" />
              <p className="text-xs text-[var(--color-text-secondary)] mt-2">Loading sales invoices...</p>
            </div>
          ) : sales.length === 0 ? (
            <div className="text-center py-16 text-[var(--color-text-muted)]">
              No sales invoices found. Click "Create Sales Invoice" to bill items.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)] font-semibold">
                    <th className="pb-3 pr-2">Invoice #</th>
                    <th className="pb-3 pr-2">Customer Name</th>
                    <th className="pb-3 pr-2">Warehouse</th>
                    <th className="pb-3 pr-2">Sale Date</th>
                    <th className="pb-3 pr-2">Method</th>
                    <th className="pb-3 text-right pr-2">Billing Total</th>
                    <th className="pb-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {sales.map((s) => (
                    <tr key={s.id} className="hover:bg-[var(--color-bg-tertiary)]/50 transition-colors">
                      <td className="py-3.5 font-bold text-[var(--color-text-secondary)] pr-2">{s.invoice_number}</td>
                      <td className="py-3.5 pr-2">{s.customer_name}</td>
                      <td className="py-3.5 text-[var(--color-text-secondary)] pr-2">{s.warehouse_name}</td>
                      <td className="py-3.5 text-[var(--color-text-muted)] pr-2">
                        {new Date(s.sale_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                      </td>
                      <td className="py-3.5 pr-2">{s.payment_method}</td>
                      <td className="py-3.5 text-right font-bold text-[var(--color-accent-success)] pr-2">₹{parseFloat(s.total_amount).toFixed(2)}</td>
                      <td className="py-3.5 text-right">
                        <button
                          onClick={() => openDetails(s.id)}
                          className="p-1 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-brand-primary)] hover:bg-[var(--color-bg-tertiary)]"
                          title="View Invoice Sheet"
                        >
                          <Eye size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Details / Printable Sheet Modal */}
      {detailsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-2xl bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl shadow-xl overflow-hidden glass-effect my-8">
            <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-center justify-between no-print">
              <h3 className="font-bold text-sm">Sales Invoice Sheet</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrint}
                  className="flex items-center gap-1 px-3 py-1.5 bg-[var(--color-brand-primary)] text-white hover:opacity-90 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  <Printer size={14} /> Print Invoice
                </button>
                <button 
                  onClick={() => setDetailsOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] transition-colors"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Printable Area */}
            <div id="printable-invoice" className="p-8 space-y-6 max-h-[70vh] overflow-y-auto pr-2 text-xs text-slate-800">
              
              {fetchingDetails ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 size={28} className="animate-spin text-[var(--color-brand-primary)]" />
                  <p className="text-[10px] text-[var(--color-text-secondary)] mt-2">Loading invoice data...</p>
                </div>
              ) : activeSale ? (
                <>
                  {/* Brand Header */}
                  <div className="flex justify-between items-start border-b-2 border-slate-100 pb-5">
                    <div>
                      <h2 className="text-lg font-black text-slate-900 tracking-tight">StockFlow Inc.</h2>
                      <p className="text-[10px] text-slate-500 mt-1 leading-normal">
                        99 Enterprise Way, Suite 400<br />
                        Chicago, IL 60601<br />
                        contact@stockflowlogistics.com
                      </p>
                    </div>
                    <div className="text-right">
                      <h3 className="text-lg font-black uppercase text-slate-950 tracking-wider">Invoice</h3>
                      <p className="font-semibold text-slate-600 mt-1 font-mono">{activeSale.invoice_number}</p>
                      <p className="text-[10px] text-slate-500 mt-1">Date: {new Date(activeSale.sale_date).toLocaleString()}</p>
                    </div>
                  </div>

                  {/* Customer / Billing details */}
                  <div className="grid grid-cols-2 gap-6 py-2 border-b border-slate-100 pb-5">
                    <div>
                      <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Bill To</p>
                      <h4 className="font-bold text-slate-950 mt-1.5">{activeSale.customer_name}</h4>
                      <p className="text-[10px] text-slate-600 mt-1 leading-normal">
                        {activeSale.customer_email && <>Email: {activeSale.customer_email}<br /></>}
                        {activeSale.customer_phone && <>Phone: {activeSale.customer_phone}<br /></>}
                        {activeSale.customer_address && <>Address: {activeSale.customer_address}</>}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Fulfillment Depot</p>
                      <h4 className="font-bold text-slate-950 mt-1.5">{activeSale.warehouse_name}</h4>
                      <p className="text-[10px] text-slate-600 mt-1 leading-normal">
                        {activeSale.warehouse_location && <>Depot Location: {activeSale.warehouse_location}</>}<br />
                        Payment Method: <span className="font-semibold">{activeSale.payment_method}</span>
                      </p>
                    </div>
                  </div>

                  {/* Products Table */}
                  <div>
                    <h4 className="font-bold text-[10px] text-slate-400 uppercase tracking-wider mb-3">Itemized Billing details</h4>
                    
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-600 font-bold">
                          <th className="pb-2.5">SKU</th>
                          <th className="pb-2.5">Product Name</th>
                          <th className="pb-2.5 text-center">Quantity</th>
                          <th className="pb-2.5 text-right">Price Unit</th>
                          <th className="pb-2.5 text-right">Total Price</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-800">
                        {activeSale.items.map((item: any) => (
                          <tr key={item.id}>
                            <td className="py-3 font-semibold text-slate-500 font-mono">{item.product_sku}</td>
                            <td className="py-3 font-semibold text-slate-800">{item.product_name}</td>
                            <td className="py-3 text-center">{item.quantity} {item.unit_type}</td>
                            <td className="py-3 text-right">₹{parseFloat(item.selling_price).toFixed(2)}</td>
                            <td className="py-3 text-right font-bold text-slate-900">₹{(item.quantity * parseFloat(item.selling_price)).toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {/* Cost totals */}
                    <div className="flex justify-end pt-5 border-t border-slate-200 mt-5">
                      <div className="w-56 space-y-2 text-slate-700 font-semibold">
                        <div className="flex justify-between">
                          <span>Subtotal:</span>
                          <span>₹{(parseFloat(activeSale.total_amount) + parseFloat(activeSale.discount) - parseFloat(activeSale.tax)).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-red-600">
                          <span>Discount (-) :</span>
                          <span>-₹{parseFloat(activeSale.discount).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-slate-700">
                          <span>Tax / GST (+) :</span>
                          <span>+₹{parseFloat(activeSale.tax).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between border-t border-slate-950 pt-2 text-sm font-black text-slate-950">
                          <span>Total Amount:</span>
                          <span>₹{parseFloat(activeSale.total_amount).toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Footer signature */}
                  <div className="border-t border-dashed border-slate-300 pt-8 mt-12 text-center text-slate-400 text-[10px]">
                    Thank you for doing business with StockFlow Inc.! For queries, contact billing@stockflow.com.
                  </div>
                </>
              ) : null}
            </div>

            <div className="px-6 py-4 bg-[var(--color-bg-tertiary)] border-t border-[var(--color-border)] flex justify-end no-print">
              <button
                type="button"
                onClick={() => setDetailsOpen(false)}
                className="px-5 py-2.5 bg-[var(--color-brand-primary)] text-white hover:opacity-95 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Close View
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
