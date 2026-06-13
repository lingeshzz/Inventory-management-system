import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { 
  Loader2, ChevronLeft, ChevronRight, History, SlidersHorizontal
} from 'lucide-react';

interface WarehouseItem {
  id: number;
  name: string;
  location: string;
}

interface Product {
  id: number;
  name: string;
  sku: string;
  quantity: number;
}

interface StockMovement {
  id: number;
  product_name: string;
  product_sku: string;
  warehouse_name: string;
  movement_type: string;
  quantity: number;
  reference_type: string | null;
  description: string | null;
  created_at: string;
}

interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export const StockAdjustment: React.FC = () => {
  const { user } = useAuth();
  const isMutatable = user?.role === 'Admin' || user?.role === 'Manager';

  // State
  const [warehouses, setWarehouses] = useState<WarehouseItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({ page: 1, limit: 15, total: 0, totalPages: 1 });
  
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [page, setPage] = useState(1);
  const [success, setSuccess] = useState<string | null>(null);

  // Form State
  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedWarehouseId, setSelectedWarehouseId] = useState('');
  const [adjustQty, setAdjustQty] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchWarehouses = async () => {
    try {
      const response = await api.get('/inventory/warehouses');
      if (response.data.success) setWarehouses(response.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchProducts = async () => {
    try {
      // Fetch products to populate dropdown selector
      const response = await api.get('/products?limit=100');
      if (response.data.success) setProducts(response.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchMovements = async () => {
    setLoadingHistory(true);
    try {
      const response = await api.get(`/inventory/stock-movements?page=${page}&limit=10`);
      if (response.data.success) {
        setMovements(response.data.data);
        setPagination(response.data.pagination);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchWarehouses();
    fetchProducts();
  }, []);

  useEffect(() => {
    fetchMovements();
  }, [page]);

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId || !selectedWarehouseId || !adjustQty) {
      setFormError('Product, warehouse, and quantity are required.');
      return;
    }

    const qty = parseInt(adjustQty, 10);
    if (isNaN(qty) || qty === 0) {
      setFormError('Quantity adjustment cannot be zero.');
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const response = await api.post('/inventory/adjustment', {
        product_id: parseInt(selectedProductId, 10),
        warehouse_id: parseInt(selectedWarehouseId, 10),
        quantity: qty,
        description: description || undefined
      });

      if (response.data.success) {
        setSuccess('Inventory adjustment logged successfully!');
        setSelectedProductId('');
        setSelectedWarehouseId('');
        setAdjustQty('');
        setDescription('');
        setPage(1);
        fetchMovements();
        // Refresh products list to sync global quantities
        fetchProducts();
      }
    } catch (err: any) {
      console.error(err);
      setFormError(err.response?.data?.message || 'Inventory adjustment failed. Check warehouse limits.');
    } finally {
      setSubmitting(false);
      setTimeout(() => setSuccess(null), 3000);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      
      {/* Sidebar Adjust Form (1/3 Width) */}
      <div className="lg:col-span-1 space-y-6">
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-6 shadow-sm">
          <h3 className="font-bold text-sm flex items-center gap-2 mb-1">
            <SlidersHorizontal size={18} className="text-[var(--color-brand-primary)]" />
            Stock Adjustment Form
          </h3>
          <p className="text-[10px] text-[var(--color-text-muted)] mb-5">Manually add or remove product counts inside selected warehouses.</p>

          {!isMutatable ? (
            <div className="p-4 bg-amber-50 border border-amber-200 text-amber-700 rounded-xl text-xs font-semibold leading-relaxed dark:bg-amber-950/20 dark:border-amber-900/30 dark:text-amber-400">
              Only system Admins and Operations Managers are permitted to register manual inventory adjustments.
            </div>
          ) : (
            <form onSubmit={handleAdjustSubmit} className="space-y-4">
              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-semibold">
                  {formError}
                </div>
              )}

              {success && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-xl text-xs font-semibold">
                  {success}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Select Product *</label>
                <select
                  required
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
                >
                  <option value="">Choose item...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Target Warehouse *</label>
                <select
                  required
                  value={selectedWarehouseId}
                  onChange={(e) => setSelectedWarehouseId(e.target.value)}
                  className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
                >
                  <option value="">Choose warehouse...</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Adjustment Quantity *</label>
                <input
                  type="number"
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  placeholder="e.g. +50 or -15"
                  className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)]"
                />
                <span className="text-[10px] text-[var(--color-text-muted)] mt-1.5 inline-block">Use positive values for Stock In, negative values for Stock Out.</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Adjustment Reason / Notes</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Broken packaging write-off, manual inventory count discrepancy correction..."
                  className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)] resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 bg-[var(--color-brand-primary)] text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-sm disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 size={12} className="animate-spin" />}
                Log Adjustment
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Main Stock Movements History (2/3 Width) */}
      <div className="lg:col-span-2 space-y-6">
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-6 shadow-sm">
          <div className="mb-5">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <History size={18} className="text-[var(--color-brand-primary)]" />
              Stock Movement History
            </h3>
            <p className="text-[10px] text-[var(--color-text-muted)] mt-0.5">Chronological record of stock actions (Purchases, Sales, Manual Adjustments)</p>
          </div>

          {loadingHistory ? (
            <div className="flex flex-col items-center justify-center py-24">
              <Loader2 size={32} className="animate-spin text-[var(--color-brand-primary)]" />
              <p className="text-xs text-[var(--color-text-secondary)] mt-2">Loading movement logs...</p>
            </div>
          ) : movements.length === 0 ? (
            <div className="text-center py-16 text-[var(--color-text-muted)] border-2 border-dashed border-[var(--color-border)] rounded-2xl">
              No stock movements recorded in system database yet.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)] font-semibold">
                      <th className="pb-3 pr-2">Date</th>
                      <th className="pb-3 pr-2">Product</th>
                      <th className="pb-3 pr-2">Warehouse</th>
                      <th className="pb-3 pr-2">Type</th>
                      <th className="pb-3 text-right">Adjustment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {movements.map((move) => {
                      const isQtyPositive = move.quantity > 0;
                      return (
                        <tr key={move.id} className="hover:bg-[var(--color-bg-tertiary)]/50 transition-colors">
                          <td className="py-3.5 text-[var(--color-text-muted)] pr-2">
                            {new Date(move.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="py-3.5 pr-2">
                            <p className="font-semibold text-[var(--color-text-secondary)] leading-tight">{move.product_name}</p>
                            <span className="text-[10px] text-[var(--color-text-muted)] font-mono">{move.product_sku}</span>
                          </td>
                          <td className="py-3.5 text-[var(--color-text-secondary)] pr-2">{move.warehouse_name}</td>
                          <td className="py-3.5 pr-2">
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-bold ${
                              move.movement_type === 'Stock In' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400' :
                              move.movement_type === 'Stock Out' ? 'bg-red-50 text-red-700 dark:bg-red-950/20 dark:text-red-400' :
                              'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/20 dark:text-indigo-400'
                            }`}>
                              {move.movement_type}
                            </span>
                            {move.description && (
                              <p className="text-[9px] text-[var(--color-text-muted)] mt-1.5 leading-relaxed max-w-[200px]" title={move.description}>
                                {move.description}
                              </p>
                            )}
                          </td>
                          <td className={`py-3.5 text-right font-black ${isQtyPositive ? 'text-[var(--color-accent-success)]' : 'text-[var(--color-accent-danger)]'}`}>
                            {isQtyPositive ? '+' : ''}{move.quantity}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination Controller */}
              {pagination.totalPages > 1 && (
                <div className="flex justify-between items-center bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-4 text-xs font-semibold text-[var(--color-text-secondary)]">
                  <span>Page {pagination.page} of {pagination.totalPages}</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setPage(p => Math.max(p - 1, 1))}
                      disabled={page === 1}
                      className="p-1 border border-[var(--color-border)] rounded-lg hover:bg-[var(--color-bg-tertiary)] disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button
                      onClick={() => setPage(p => Math.min(p + 1, pagination.totalPages))}
                      disabled={page === pagination.totalPages}
                      className="p-1 border border-[var(--color-border)] rounded-lg hover:bg-[var(--color-bg-tertiary)] disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
