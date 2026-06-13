import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { 
  Plus, X, Loader2, ClipboardList, Trash2, Eye
} from 'lucide-react';

interface PurchaseItem {
  product_id: number;
  quantity: number;
  cost_price: number;
  batch_number: string;
  expiry_date: string;
}

interface PurchaseOrder {
  id: number;
  purchase_number: string;
  supplier_name: string;
  warehouse_name: string;
  purchase_date: string;
  invoice_number: string | null;
  payment_status: string;
  total_amount: string;
}

interface Supplier {
  id: number;
  name: string;
  company_name: string;
}

interface Warehouse {
  id: number;
  name: string;
}

interface Product {
  id: number;
  name: string;
  sku: string;
  cost_price: string;
}

export const Purchases: React.FC = () => {
  const [purchases, setPurchases] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Creation State
  const [createMode, setCreateMode] = useState(false);
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [selectedWarehouseId, setSelectedWarehouseId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('Pending');
  const [orderItems, setOrderItems] = useState<PurchaseItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Details Modal
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [activePurchase, setActivePurchase] = useState<any | null>(null);
  const [fetchingDetails, setFetchingDetails] = useState(false);

  const fetchPurchases = async () => {
    setLoading(true);
    try {
      const response = await api.get('/purchases');
      if (response.data.success) {
        setPurchases(response.data.data);
      }
    } catch (err) {
      console.error(err);
      setError('Could not sync purchase orders.');
    } finally {
      setLoading(false);
    }
  };

  const fetchFormOptions = async () => {
    try {
      const [sups, whs, prods] = await Promise.all([
        api.get('/suppliers'),
        api.get('/inventory/warehouses'),
        api.get('/products?limit=100')
      ]);
      if (sups.data.success) setSuppliers(sups.data.data);
      if (whs.data.success) setWarehouses(whs.data.data);
      if (prods.data.success) setProducts(prods.data.data);
    } catch (err) {
      console.error('Failed to fetch dropdown dependencies:', err);
    }
  };

  useEffect(() => {
    fetchPurchases();
    fetchFormOptions();
  }, []);

  const handleAddRow = () => {
    setOrderItems(prev => [
      ...prev,
      { product_id: 0, quantity: 1, cost_price: 0, batch_number: '', expiry_date: '' }
    ]);
  };

  const handleRemoveRow = (index: number) => {
    setOrderItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleRowChange = (index: number, field: keyof PurchaseItem, val: any) => {
    setOrderItems(prev => {
      const copy = [...prev];
      if (field === 'product_id') {
        const prodId = parseInt(val, 10);
        copy[index].product_id = prodId;
        // Pre-fill cost price from product details
        const matchingProduct = products.find(p => p.id === prodId);
        if (matchingProduct) {
          copy[index].cost_price = parseFloat(matchingProduct.cost_price) || 0;
        }
      } else if (field === 'quantity') {
        copy[index].quantity = parseInt(val, 10) || 0;
      } else if (field === 'cost_price') {
        copy[index].cost_price = parseFloat(val) || 0;
      } else {
        copy[index][field] = val as never;
      }
      return copy;
    });
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplierId || !selectedWarehouseId || orderItems.length === 0) {
      setFormError('Supplier, warehouse, and at least one order item are required.');
      return;
    }

    // Validation
    const invalidItem = orderItems.find(item => item.product_id === 0 || item.quantity <= 0 || item.cost_price <= 0);
    if (invalidItem) {
      setFormError('Please ensure all items have a valid product, quantity > 0, and cost price > 0.');
      return;
    }

    setSubmitting(true);
    setFormError(null);

    const payload = {
      supplier_id: parseInt(selectedSupplierId, 10),
      warehouse_id: parseInt(selectedWarehouseId, 10),
      invoice_number: invoiceNumber || undefined,
      payment_status: paymentStatus,
      items: orderItems.map(item => ({
        product_id: item.product_id,
        quantity: item.quantity,
        cost_price: item.cost_price,
        batch_number: item.batch_number || undefined,
        expiry_date: item.expiry_date || undefined
      }))
    };

    try {
      const response = await api.post('/purchases', payload);
      if (response.data.success) {
        setSuccess('Purchase Order logged successfully and stock received!');
        setCreateMode(false);
        setSelectedSupplierId('');
        setSelectedWarehouseId('');
        setInvoiceNumber('');
        setPaymentStatus('Pending');
        setOrderItems([]);
        fetchPurchases();
      }
    } catch (err: any) {
      console.error(err);
      setFormError(err.response?.data?.message || 'Failed to submit Purchase Order.');
    } finally {
      setSubmitting(false);
      setTimeout(() => setSuccess(null), 3000);
    }
  };

  const openDetails = async (id: number) => {
    setFetchingDetails(true);
    setDetailsOpen(true);
    try {
      const response = await api.get(`/purchases/${id}`);
      if (response.data.success) {
        setActivePurchase(response.data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setFetchingDetails(false);
    }
  };

  // Calculate Running Total
  const calculateRunningTotal = () => {
    return orderItems.reduce((acc, curr) => acc + (curr.quantity * curr.cost_price), 0);
  };

  return (
    <div className="space-y-6">
      {/* Head */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Purchase Management</h2>
          <p className="text-xs text-[var(--color-text-secondary)] mt-1">Manage wholesale inventory procurement, record invoices, and check stock-ins.</p>
        </div>

        {!createMode && (
          <button
            onClick={() => { setCreateMode(true); handleAddRow(); }}
            className="flex items-center justify-center gap-2 py-2.5 px-4 bg-[var(--color-brand-primary)] text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-sm cursor-pointer self-start sm:self-auto"
          >
            <Plus size={16} />
            Create Purchase Order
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
        /* Purchase Order Creator Form */
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-6 shadow-sm">
          <div className="flex justify-between items-center pb-4 border-b border-[var(--color-border)] mb-6">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <ClipboardList size={18} className="text-[var(--color-brand-primary)]" />
              New Purchase Order Details
            </h3>
            <button 
              onClick={() => { setCreateMode(false); setOrderItems([]); }} 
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
                <label className="block text-[10px] font-bold text-[var(--color-text-secondary)] uppercase mb-1">Wholesale Supplier *</label>
                <select
                  required
                  value={selectedSupplierId}
                  onChange={(e) => setSelectedSupplierId(e.target.value)}
                  className="block w-full px-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
                >
                  <option value="">Choose Supplier</option>
                  {suppliers.map(s => <option key={s.id} value={s.id}>{s.name} ({s.company_name})</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[var(--color-text-secondary)] uppercase mb-1">Target Warehouse *</label>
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
                <label className="block text-[10px] font-bold text-[var(--color-text-secondary)] uppercase mb-1">Invoice Number</label>
                <input
                  type="text"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder="e.g. INV-99882"
                  className="block w-full px-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[var(--color-text-secondary)] uppercase mb-1">Payment Status</label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value)}
                  className="block w-full px-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
                >
                  <option value="Pending">Pending</option>
                  <option value="Paid">Paid</option>
                  <option value="Partial">Partial</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            {/* Dynamic Items Table */}
            <div className="border-t border-[var(--color-border)] pt-5 space-y-4">
              <div className="flex justify-between items-center">
                <span className="font-bold text-xs">Procured Product List</span>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="px-3 py-1.5 bg-[var(--color-bg-tertiary)] hover:bg-[var(--color-border)] rounded-lg text-[10px] font-bold text-[var(--color-text-secondary)] cursor-pointer"
                >
                  + Add Product Row
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)] font-semibold">
                      <th className="pb-2 w-1/4">Product *</th>
                      <th className="pb-2 text-center w-16">Qty *</th>
                      <th className="pb-2 text-right w-24">Cost Unit * (₹)</th>
                      <th className="pb-2 w-24 px-2">Batch #</th>
                      <th className="pb-2 w-28">Expiry Date</th>
                      <th className="pb-2 text-right w-16">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {orderItems.map((item, index) => (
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
                            className="block w-16 px-2 py-1.5 bg-[var(--color-bg-primary)] border border-[var(--color-border)] text-center rounded-xl text-xs focus:outline-none"
                          />
                        </td>
                        <td className="py-2.5">
                          <input
                            type="number"
                            step="0.01"
                            required
                            min="0.01"
                            value={item.cost_price}
                            onChange={(e) => handleRowChange(index, 'cost_price', e.target.value)}
                            className="block w-24 px-2 py-1.5 bg-[var(--color-bg-primary)] border border-[var(--color-border)] text-right rounded-xl text-xs focus:outline-none ml-auto"
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <input
                            type="text"
                            placeholder="e.g. B-998"
                            value={item.batch_number}
                            onChange={(e) => handleRowChange(index, 'batch_number', e.target.value)}
                            className="block w-full px-2 py-1.5 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none"
                          />
                        </td>
                        <td className="py-2.5 pr-2">
                          <input
                            type="date"
                            value={item.expiry_date}
                            onChange={(e) => handleRowChange(index, 'expiry_date', e.target.value)}
                            className="block w-full px-2 py-1 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
                          />
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(index)}
                            disabled={orderItems.length <= 1}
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

              {/* Total Value */}
              <div className="flex justify-end pt-3 border-t border-[var(--color-border)]">
                <div className="text-right">
                  <span className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase leading-none">Running Order Total</span>
                  <p className="text-lg font-black text-[var(--color-brand-primary)] mt-1">₹{calculateRunningTotal().toFixed(2)}</p>
                </div>
              </div>
            </div>

            <div className="border-t border-[var(--color-border)] pt-5 flex justify-end gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="flex items-center justify-center gap-1.5 px-5 py-2.5 bg-[var(--color-brand-primary)] text-white hover:opacity-95 rounded-xl text-xs font-semibold disabled:opacity-50 cursor-pointer shadow-sm"
              >
                {submitting && <Loader2 size={12} className="animate-spin" />}
                Submit Purchase Order
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* Purchase Orders Listing */
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-6 shadow-sm">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-24">
              <Loader2 size={32} className="animate-spin text-[var(--color-brand-primary)]" />
              <p className="text-xs text-[var(--color-text-secondary)] mt-2">Loading orders...</p>
            </div>
          ) : purchases.length === 0 ? (
            <div className="text-center py-16 text-[var(--color-text-muted)]">
              No purchase orders recorded yet. Click "Create Purchase Order" to make one.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)] font-semibold">
                    <th className="pb-3 pr-2">PO Number</th>
                    <th className="pb-3 pr-2">Supplier</th>
                    <th className="pb-3 pr-2">Warehouse</th>
                    <th className="pb-3 pr-2">Date</th>
                    <th className="pb-3 pr-2">Payment</th>
                    <th className="pb-3 text-right pr-2">Total Amount</th>
                    <th className="pb-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {purchases.map((po) => (
                    <tr key={po.id} className="hover:bg-[var(--color-bg-tertiary)]/50 transition-colors">
                      <td className="py-3.5 font-bold text-[var(--color-text-secondary)] pr-2">{po.purchase_number}</td>
                      <td className="py-3.5 pr-2">{po.supplier_name}</td>
                      <td className="py-3.5 text-[var(--color-text-secondary)] pr-2">{po.warehouse_name}</td>
                      <td className="py-3.5 text-[var(--color-text-muted)] pr-2">
                        {new Date(po.purchase_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                      </td>
                      <td className="py-3.5 pr-2">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[9px] font-bold ${
                          po.payment_status === 'Paid' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400' :
                          po.payment_status === 'Pending' ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400' :
                          'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/20 dark:text-indigo-400'
                        }`}>{po.payment_status}</span>
                      </td>
                      <td className="py-3.5 text-right font-bold text-[var(--color-text-primary)] pr-2">₹{parseFloat(po.total_amount).toFixed(2)}</td>
                      <td className="py-3.5 text-right">
                        <button
                          onClick={() => openDetails(po.id)}
                          className="p-1 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-brand-primary)] hover:bg-[var(--color-bg-tertiary)]"
                          title="View PO Details"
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

      {/* Details Modal */}
      {detailsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-2xl bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl shadow-xl overflow-hidden glass-effect my-8">
            <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-center justify-between">
              <h3 className="font-bold text-sm">Purchase Order Profile</h3>
              <button 
                onClick={() => setDetailsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto pr-2 text-xs">
              {fetchingDetails ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 size={28} className="animate-spin text-[var(--color-brand-primary)]" />
                  <p className="text-[10px] text-[var(--color-text-secondary)] mt-2">Loading PO data...</p>
                </div>
              ) : activePurchase ? (
                <>
                  {/* Summary row */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-[var(--color-bg-tertiary)] p-4 rounded-2xl border border-[var(--color-border)]">
                    <div>
                      <p className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase">PO Number</p>
                      <p className="text-xs font-bold text-[var(--color-text-primary)] mt-1">{activePurchase.purchase_number}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase">Supplier</p>
                      <p className="text-xs font-bold text-[var(--color-text-primary)] mt-1">{activePurchase.supplier_name}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase">Destination</p>
                      <p className="text-xs font-medium text-[var(--color-text-secondary)] mt-1">{activePurchase.warehouse_name}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase">Order Date</p>
                      <p className="text-xs font-medium text-[var(--color-text-secondary)] mt-1">{new Date(activePurchase.purchase_date).toLocaleString()}</p>
                    </div>
                  </div>

                  {/* Items list */}
                  <div>
                    <h4 className="font-bold text-xs mb-3">Itemized Products Received</h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)] font-semibold">
                            <th className="pb-2">SKU</th>
                            <th className="pb-2">Product Name</th>
                            <th className="pb-2 text-center">Qty</th>
                            <th className="pb-2 text-right">Cost Price</th>
                            <th className="pb-2 px-3">Batch</th>
                            <th className="pb-2 text-right">Subtotal</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--color-border)]">
                          {activePurchase.items.map((item: any) => (
                            <tr key={item.id}>
                              <td className="py-2.5 font-semibold text-[var(--color-text-muted)] font-mono">{item.product_sku}</td>
                              <td className="py-2.5 font-medium text-[var(--color-text-secondary)]">{item.product_name}</td>
                              <td className="py-2.5 text-center font-semibold">{item.quantity} {item.unit_type}</td>
                              <td className="py-2.5 text-right">₹{parseFloat(item.cost_price).toFixed(2)}</td>
                              <td className="py-2.5 px-3">
                                {item.batch_number ? (
                                  <div>
                                    <span className="font-mono bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] px-1.5 py-0.5 rounded text-[10px] inline-block">{item.batch_number}</span>
                                    {item.expiry_date && <p className="text-[9px] text-[var(--color-text-muted)] mt-0.5">Expires: {new Date(item.expiry_date).toLocaleDateString()}</p>}
                                  </div>
                                ) : <span className="text-[var(--color-text-muted)] font-medium">None</span>}
                              </td>
                              <td className="py-2.5 text-right font-bold text-[var(--color-text-primary)]">₹{(item.quantity * parseFloat(item.cost_price)).toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex justify-end pt-4 border-t border-[var(--color-border)] mt-4">
                      <div className="text-right">
                        <span className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase">Grand Total Cost</span>
                        <p className="text-lg font-black text-[var(--color-brand-primary)] mt-1">₹{parseFloat(activePurchase.total_amount).toFixed(2)}</p>
                      </div>
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            <div className="px-6 py-4 bg-[var(--color-bg-tertiary)] border-t border-[var(--color-border)] flex justify-end">
              <button
                type="button"
                onClick={() => setDetailsOpen(false)}
                className="px-5 py-2.5 bg-[var(--color-brand-primary)] text-white hover:opacity-95 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Close Profile
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
