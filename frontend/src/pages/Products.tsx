import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { 
  Plus, Edit2, Trash2, Search, Filter, X, Loader2, 
  ChevronLeft, ChevronRight, Eye, Image as ImageIcon, AlertTriangle, AlertCircle, Package
} from 'lucide-react';

interface Product {
  id: number;
  name: string;
  sku: string;
  barcode: string;
  brand: string;
  cost_price: string;
  selling_price: string;
  quantity: number;
  reorder_level: number;
  unit_type: string;
  image_path: string | null;
  description: string | null;
  category_id: number;
  category_name: string;
}

interface Category {
  id: number;
  name: string;
}

interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// 1. Simulated Barcode Generator Component
const BarcodeVisual: React.FC<{ value: string }> = ({ value }) => {
  return (
    <div className="flex flex-col items-center bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
      <div className="flex h-12 items-end justify-center gap-[1.5px] px-2 bg-white">
        {Array.from({ length: 42 }).map((_, idx) => {
          const isBlack = (idx % 2 === 0);
          const width = (idx % 6 === 0 || idx % 9 === 0) ? 'w-[3px]' : 'w-[1.5px]';
          return isBlack ? (
            <div key={idx} className={`h-full bg-black ${width}`}></div>
          ) : (
            <div key={idx} className={`h-full bg-transparent ${width}`}></div>
          );
        })}
      </div>
      <span className="font-mono text-[9px] tracking-[4px] text-black mt-2 font-bold uppercase">{value}</span>
    </div>
  );
};

// 2. Simulated QR Code Component
const QRCodeVisual: React.FC<{ value: string }> = ({ value }) => {
  return (
    <div className="flex flex-col items-center bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
      <div className="w-20 h-20 border-2 border-black p-1 bg-white relative flex flex-wrap content-start">
        {/* Corners */}
        <div className="w-5 h-5 border-[3px] border-black bg-white absolute top-0.5 left-0.5"></div>
        <div className="w-5 h-5 border-[3px] border-black bg-white absolute top-0.5 right-0.5"></div>
        <div className="w-5 h-5 border-[3px] border-black bg-white absolute bottom-0.5 left-0.5"></div>
        {/* Simulated pattern pixels */}
        <div className="w-full h-full flex flex-wrap gap-[1.5px] opacity-75 pt-5 px-3">
          {Array.from({ length: 30 }).map((_, idx) => {
            const isBlack = (idx % 3 === 0 || idx % 4 === 0);
            return (
              <div key={idx} className={`w-[5px] h-[5px] ${isBlack ? 'bg-black' : 'bg-transparent'}`}></div>
            );
          })}
        </div>
      </div>
      <span className="font-mono text-[8px] text-black mt-2 font-bold truncate max-w-[90px]">{value}</span>
    </div>
  );
};

export const Products: React.FC = () => {
  const auth = useAuth();
  const userRole = auth.user?.role;
  const isMutatable = userRole === 'Admin' || userRole === 'Manager';

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({ page: 1, limit: 8, total: 0, totalPages: 1 });
  
  // Filters State
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [stockStatus, setStockStatus] = useState('all'); // all, low, out
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form Modal States
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [formName, setFormName] = useState('');
  const [formSku, setFormSku] = useState('');
  const [formBarcode, setFormBarcode] = useState('');
  const [formBrand, setFormBrand] = useState('');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formCostPrice, setFormCostPrice] = useState('');
  const [formSellingPrice, setFormSellingPrice] = useState('');
  const [formReorderLevel, setFormReorderLevel] = useState('10');
  const [formUnitType, setFormUnitType] = useState('pcs');
  const [formDescription, setFormDescription] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Detail Modal States
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);

  const fetchCategories = async () => {
    try {
      const response = await api.get('/categories');
      if (response.data.success) {
        setCategories(response.data.data);
      }
    } catch (err) {
      console.error('Failed to load categories', err);
    }
  };

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const response = await api.get('/products', {
        params: {
          page,
          limit: 8,
          search: search || undefined,
          category_id: categoryId || undefined,
          stock_status: stockStatus !== 'all' ? stockStatus : undefined
        }
      });
      if (response.data.success) {
        setProducts(response.data.data);
        setPagination(response.data.pagination);
      }
    } catch (err: any) {
      console.error(err);
      setError('Could not sync product inventory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProducts();
    }, 300);
    return () => clearTimeout(timer);
  }, [search, categoryId, stockStatus, page]);

  const handleOpenAdd = () => {
    setEditProduct(null);
    setFormName('');
    setFormSku('');
    setFormBarcode('');
    setFormBrand('');
    setFormCategoryId('');
    setFormCostPrice('');
    setFormSellingPrice('');
    setFormReorderLevel('10');
    setFormUnitType('pcs');
    setFormDescription('');
    setImageFile(null);
    setFormError(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (product: Product) => {
    setEditProduct(product);
    setFormName(product.name);
    setFormSku(product.sku);
    setFormBarcode(product.barcode);
    setFormBrand(product.brand || '');
    setFormCategoryId(product.category_id.toString());
    setFormCostPrice(product.cost_price);
    setFormSellingPrice(product.selling_price);
    setFormReorderLevel(product.reorder_level.toString());
    setFormUnitType(product.unit_type);
    setFormDescription(product.description || '');
    setImageFile(null);
    setFormError(null);
    setFormModalOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName || !formCategoryId || !formCostPrice || !formSellingPrice) {
      setFormError('Name, category, and pricing parameters are required.');
      return;
    }

    setSubmitting(true);
    setFormError(null);

    // Create Form Data for file upload
    const formData = new FormData();
    formData.append('name', formName);
    formData.append('category_id', formCategoryId);
    formData.append('brand', formBrand);
    formData.append('cost_price', formCostPrice);
    formData.append('selling_price', formSellingPrice);
    formData.append('reorder_level', formReorderLevel);
    formData.append('unit_type', formUnitType);
    formData.append('description', formDescription);
    if (formSku) formData.append('sku', formSku);
    if (formBarcode) formData.append('barcode', formBarcode);
    if (imageFile) {
      formData.append('image', imageFile);
    }

    try {
      if (editProduct) {
        const response = await api.put(`/products/${editProduct.id}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        if (response.data.success) {
          setSuccess('Product updated successfully!');
          fetchProducts();
          setFormModalOpen(false);
        }
      } else {
        const response = await api.post('/products', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        if (response.data.success) {
          setSuccess('Product added successfully!');
          setPage(1);
          fetchProducts();
          setFormModalOpen(false);
        }
      }
    } catch (err: any) {
      console.error(err);
      setFormError(err.response?.data?.message || 'Action failed.');
    } finally {
      setSubmitting(false);
      setTimeout(() => setSuccess(null), 3000);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this product?')) return;
    setError(null);

    try {
      const response = await api.delete(`/products/${id}`);
      if (response.data.success) {
        setSuccess('Product deleted successfully!');
        fetchProducts();
      }
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.message || 'Could not delete product. Verify it has no transaction references.');
      setTimeout(() => setError(null), 4000);
    } finally {
      setTimeout(() => setSuccess(null), 3000);
    }
  };

  const openDetails = (prod: Product) => {
    setActiveProduct(prod);
    setDetailModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Head */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Product Management</h2>
          <p className="text-xs text-[var(--color-text-secondary)] mt-1">Review existing items, add new merchandise, check stocks, or simulate codes.</p>
        </div>

        {isMutatable && (
          <button
            onClick={handleOpenAdd}
            className="flex items-center justify-center gap-2 py-2.5 px-4 bg-[var(--color-brand-primary)] text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-sm cursor-pointer self-start sm:self-auto"
          >
            <Plus size={16} />
            Add Product
          </button>
        )}
      </div>

      {/* Notifications */}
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

      {/* Filters Toolbar */}
      <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-4 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
        
        {/* Search */}
        <div className="relative w-full md:max-w-xs flex items-center">
          <span className="absolute left-3 text-[var(--color-text-muted)]"><Search size={16} /></span>
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by SKU, Barcode, Name..."
            className="block w-full pl-9 pr-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs placeholder-[var(--color-text-muted)] focus:outline-none"
          />
        </div>

        {/* Category & Stock Filter */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-end">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text-secondary)]">
            <Filter size={14} className="text-[var(--color-text-muted)]" />
            <span>Filters:</span>
          </div>

          <select
            value={categoryId}
            onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}
            className="px-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <select
            value={stockStatus}
            onChange={(e) => { setStockStatus(e.target.value); setPage(1); }}
            className="px-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
          >
            <option value="all">All Stocks</option>
            <option value="low">Low Stock Alerts</option>
            <option value="out">Out of Stock</option>
          </select>
        </div>
      </div>

      {/* Product Grid Layout */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24">
          <Loader2 size={36} className="animate-spin text-[var(--color-brand-primary)]" />
          <p className="text-xs text-[var(--color-text-secondary)] mt-3">Syncing list...</p>
        </div>
      ) : products.length === 0 ? (
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-16 text-center shadow-sm">
          <div className="w-12 h-12 bg-[var(--color-bg-tertiary)] rounded-full flex items-center justify-center text-[var(--color-text-muted)] mx-auto mb-4">
            <Package size={22} />
          </div>
          <h3 className="font-bold text-sm">No products found</h3>
          <p className="text-xs text-[var(--color-text-muted)] mt-1">Try modifying your query or category filters to match items.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {products.map((prod) => {
            const isOutOfStock = prod.quantity <= 0;
            const isLowStock = prod.quantity > 0 && prod.quantity <= prod.reorder_level;

            return (
              <div 
                key={prod.id} 
                className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between"
              >
                
                {/* Product Image preview */}
                <div className="h-40 bg-[var(--color-bg-tertiary)] relative flex items-center justify-center border-b border-[var(--color-border)]">
                  {prod.image_path ? (
                    <img 
                      src={`http://localhost:5000/${prod.image_path}`} 
                      alt={prod.name} 
                      className="w-full h-full object-cover" 
                    />
                  ) : (
                    <div className="flex flex-col items-center text-[var(--color-text-muted)] opacity-60">
                      <ImageIcon size={32} />
                      <span className="text-[10px] mt-1">No Image</span>
                    </div>
                  )}

                  {/* Stock Level badging */}
                  {isOutOfStock && (
                    <span className="absolute top-3 right-3 px-2 py-0.5 bg-red-100 text-red-700 dark:bg-red-950/80 dark:text-red-400 text-[8px] font-bold rounded-full flex items-center gap-1">
                      <AlertCircle size={10} /> Out of Stock
                    </span>
                  )}
                  {isLowStock && (
                    <span className="absolute top-3 right-3 px-2 py-0.5 bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-400 text-[8px] font-bold rounded-full flex items-center gap-1">
                      <AlertTriangle size={10} /> Low Stock
                    </span>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <span className="text-[9px] font-bold text-[var(--color-brand-primary)] uppercase tracking-wider bg-[var(--color-brand-light)] px-2 py-0.5 rounded-full inline-block">
                      {prod.category_name}
                    </span>
                    <h3 className="font-bold text-xs truncate mt-1.5" title={prod.name}>{prod.name}</h3>
                    <p className="text-[10px] font-semibold text-[var(--color-text-muted)] font-mono">{prod.sku}</p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border)] pt-3">
                    <div>
                      <p className="text-[9px] text-[var(--color-text-muted)] font-semibold uppercase leading-none">Stock</p>
                      <p className={`text-xs font-bold mt-1 ${isOutOfStock ? 'text-[var(--color-accent-danger)]' : isLowStock ? 'text-[var(--color-accent-warning)]' : ''}`}>
                        {prod.quantity} <span className="text-[10px] font-medium text-[var(--color-text-muted)]">{prod.unit_type}</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[9px] text-[var(--color-text-muted)] font-semibold uppercase leading-none">Price</p>
                      <p className="text-xs font-black mt-1 text-[var(--color-brand-primary)]">₹{parseFloat(prod.selling_price).toFixed(2)}</p>
                    </div>
                  </div>

                  {/* Actions Drawer */}
                  <div className="mt-4 pt-3 border-t border-[var(--color-border)] flex items-center gap-1.5 justify-end">
                    <button
                      onClick={() => openDetails(prod)}
                      className="p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-brand-primary)] hover:bg-[var(--color-bg-tertiary)] transition-colors"
                      title="View Details"
                    >
                      <Eye size={14} />
                    </button>
                    {isMutatable && (
                      <>
                        <button
                          onClick={() => handleOpenEdit(prod)}
                          className="p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-brand-primary)] hover:bg-[var(--color-bg-tertiary)] transition-colors"
                          title="Edit"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(prod.id)}
                          className="p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-accent-danger)] hover:bg-[var(--color-bg-tertiary)] transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Controller */}
      {pagination.totalPages > 1 && (
        <div className="flex justify-between items-center bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-4 shadow-sm text-xs font-semibold text-[var(--color-text-secondary)]">
          <span>Total: {pagination.total} products</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(p => Math.max(p - 1, 1))}
              disabled={page === 1}
              className="p-1.5 border border-[var(--color-border)] rounded-lg hover:bg-[var(--color-bg-tertiary)] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <span>Page {pagination.page} of {pagination.totalPages}</span>
            <button
              onClick={() => setPage(p => Math.min(p + 1, pagination.totalPages))}
              disabled={page === pagination.totalPages}
              className="p-1.5 border border-[var(--color-border)] rounded-lg hover:bg-[var(--color-bg-tertiary)] disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Form Modal (Add / Edit) */}
      {formModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-2xl bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl shadow-xl overflow-hidden glass-effect my-8">
            <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-center justify-between">
              <h3 className="font-bold text-sm">{editProduct ? 'Edit Product Parameters' : 'Add New Product'}</h3>
              <button 
                onClick={() => setFormModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit}>
              <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[70vh] overflow-y-auto pr-2">
                {formError && (
                  <div className="col-span-1 md:col-span-2 p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-semibold">
                    {formError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. DDR4 16GB Memory"
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Category *</label>
                  <select
                    required
                    value={formCategoryId}
                    onChange={(e) => setFormCategoryId(e.target.value)}
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
                  >
                    <option value="">Select Category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">SKU (Auto-generated if blank)</label>
                  <input
                    type="text"
                    value={formSku}
                    onChange={(e) => setFormSku(e.target.value)}
                    placeholder="e.g. SKU-RAM-DDR4-16"
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Barcode ID (Auto-generated if blank)</label>
                  <input
                    type="text"
                    value={formBarcode}
                    onChange={(e) => setFormBarcode(e.target.value)}
                    placeholder="e.g. 880123456789"
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Brand / Manufacturer</label>
                  <input
                    type="text"
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    placeholder="e.g. Corsair"
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Unit Type</label>
                  <input
                    type="text"
                    value={formUnitType}
                    onChange={(e) => setFormUnitType(e.target.value)}
                    placeholder="e.g. pcs, boxes, meters"
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Cost Price * (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formCostPrice}
                    onChange={(e) => setFormCostPrice(e.target.value)}
                    placeholder="0.00"
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Selling Price * (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formSellingPrice}
                    onChange={(e) => setFormSellingPrice(e.target.value)}
                    placeholder="0.00"
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Low Stock Reorder Level</label>
                  <input
                    type="number"
                    value={formReorderLevel}
                    onChange={(e) => setFormReorderLevel(e.target.value)}
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Product Image Upload</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setImageFile(e.target.files ? e.target.files[0] : null)}
                    className="block w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[var(--color-brand-light)] file:text-[var(--color-brand-primary)] hover:file:opacity-90 file:cursor-pointer"
                  />
                </div>

                <div className="col-span-1 md:col-span-2">
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Description</label>
                  <textarea
                    rows={3}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Provide a clear description of the product, physical dimensions, or system constraints..."
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)] resize-none"
                  />
                </div>
              </div>

              <div className="px-6 py-4 bg-[var(--color-bg-tertiary)] border-t border-[var(--color-border)] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFormModalOpen(false)}
                  className="px-4 py-2 border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)] rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center justify-center gap-1.5 px-4 py-2 bg-[var(--color-brand-primary)] text-white hover:opacity-95 rounded-xl text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {submitting && <Loader2 size={12} className="animate-spin" />}
                  {editProduct ? 'Save Changes' : 'Add Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Details View Modal */}
      {detailModalOpen && activeProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-2xl bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl shadow-xl overflow-hidden glass-effect my-8">
            <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-center justify-between">
              <h3 className="font-bold text-sm">Product Profile: {activeProduct.sku}</h3>
              <button 
                onClick={() => setDetailModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto pr-2">
              <div className="flex flex-col md:flex-row gap-6">
                {/* Image */}
                <div className="w-full md:w-1/3 h-48 bg-[var(--color-bg-tertiary)] rounded-2xl overflow-hidden relative border border-[var(--color-border)] flex items-center justify-center">
                  {activeProduct.image_path ? (
                    <img 
                      src={`http://localhost:5000/${activeProduct.image_path}`} 
                      alt={activeProduct.name} 
                      className="w-full h-full object-cover" 
                    />
                  ) : (
                    <div className="text-[var(--color-text-muted)] text-center opacity-60">
                      <ImageIcon size={36} />
                      <p className="text-[10px] mt-1.5">No product image</p>
                    </div>
                  )}
                </div>

                {/* Main Fields */}
                <div className="flex-1 space-y-4">
                  <div>
                    <span className="text-[9px] font-bold text-[var(--color-brand-primary)] uppercase tracking-wider bg-[var(--color-brand-light)] px-2.5 py-0.5 rounded-full inline-block">
                      {activeProduct.category_name}
                    </span>
                    <h2 className="text-xl font-bold mt-1.5">{activeProduct.name}</h2>
                    <p className="text-xs text-[var(--color-text-secondary)] mt-1">{activeProduct.brand || 'No Brand'}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4 border-t border-[var(--color-border)] pt-4">
                    <div>
                      <p className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase">Cost Price</p>
                      <p className="text-xs font-bold text-[var(--color-text-secondary)] mt-0.5">₹{parseFloat(activeProduct.cost_price).toFixed(2)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase">Selling Price</p>
                      <p className="text-xs font-bold text-[var(--color-brand-primary)] mt-0.5">₹{parseFloat(activeProduct.selling_price).toFixed(2)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase">Quantity In Stock</p>
                      <p className="text-sm font-bold text-[var(--color-text-secondary)] mt-0.5">{activeProduct.quantity} {activeProduct.unit_type}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase">Reorder Level</p>
                      <p className="text-sm font-semibold text-[var(--color-text-secondary)] mt-0.5">{activeProduct.reorder_level} {activeProduct.unit_type}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Description */}
              {activeProduct.description && (
                <div className="border-t border-[var(--color-border)] pt-4">
                  <h4 className="text-xs font-bold text-[var(--color-text-secondary)]">Product Description</h4>
                  <p className="text-xs text-[var(--color-text-secondary)] mt-2 leading-relaxed whitespace-pre-wrap">{activeProduct.description}</p>
                </div>
              )}

              {/* Barcode & QR Code simulation */}
              <div className="border-t border-[var(--color-border)] pt-4">
                <h4 className="text-xs font-bold text-[var(--color-text-secondary)] mb-4">Visual SKU & Barcode Simulation</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="flex flex-col items-center">
                    <span className="text-[10px] font-semibold text-[var(--color-text-muted)] mb-2 uppercase tracking-wider">UPC Barcode</span>
                    <BarcodeVisual value={activeProduct.sku} />
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="text-[10px] font-semibold text-[var(--color-text-muted)] mb-2 uppercase tracking-wider">QR Code</span>
                    <QRCodeVisual value={`PRODUCT:${activeProduct.sku}`} />
                  </div>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-[var(--color-bg-tertiary)] border-t border-[var(--color-border)] flex justify-end">
              <button
                type="button"
                onClick={() => setDetailModalOpen(false)}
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
