import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useEcommerce } from '../context/EcommerceContext';
import api, { getAssetUrl } from '../services/api';
import { Search, Filter, ShoppingCart, Loader2, ArrowRight, Package } from 'lucide-react';

interface Product {
  id: number;
  name: string;
  sku: string;
  brand: string;
  selling_price: string;
  quantity: number;
  image_path: string | null;
  description: string | null;
  category_name: string;
}

interface Category {
  id: number;
  name: string;
}

export const ShopCatalog: React.FC = () => {
  const { addToCart, customer } = useEcommerce();
  const navigate = useNavigate();
  
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [loading, setLoading] = useState(true);
  const [addingId, setAddingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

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
      const response = await api.get('/ecommerce/products', {
        params: {
          search: search || undefined,
          category_id: categoryId || undefined
        }
      });
      if (response.data.success) {
        setProducts(response.data.data);
      }
    } catch (err) {
      console.error(err);
      setError('Could not fetch store products.');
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
  }, [search, categoryId]);

  const handleAddToCart = async (prodId: number) => {
    if (!customer) {
      navigate('/shop/login');
      return;
    }

    setAddingId(prodId);
    setError(null);
    setSuccessMsg(null);

    const result = await addToCart(prodId, 1);
    setAddingId(null);

    if (result.success) {
      setSuccessMsg(result.message);
      setTimeout(() => setSuccessMsg(null), 3000);
    } else {
      setError(result.message);
      setTimeout(() => setError(null), 4000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-gradient-to-r from-[var(--color-brand-primary)] to-[var(--color-brand-hover)] rounded-3xl p-8 text-white relative overflow-hidden shadow-lg">
        <div className="absolute w-[300px] h-[300px] -top-20 -right-20 bg-white/10 rounded-full blur-3xl"></div>
        <div className="relative z-10 max-w-xl space-y-2">
          <span className="text-[10px] font-bold uppercase tracking-widest bg-white/20 px-2.5 py-1 rounded-full">Member Pricing Active</span>
          <h2 className="text-3xl font-extrabold tracking-tight">StockFlow Online Store</h2>
          <p className="text-xs text-indigo-100 font-medium">Browse high quality devices, monitors, and components with automatic fulfillment and real-time inventory tracking.</p>
        </div>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-xl text-xs font-semibold fixed bottom-5 right-5 z-50 shadow-md flex items-center gap-2 animate-fade-in dark:bg-emerald-950/20 dark:border-emerald-900/30 dark:text-emerald-400">
          <ShoppingCart size={14} /> {successMsg}
        </div>
      )}

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-semibold fixed bottom-5 right-5 z-50 shadow-md animate-fade-in dark:bg-red-950/20 dark:border-red-900/30 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Toolbar */}
      <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row gap-4 items-center justify-between">
        {/* Search */}
        <div className="relative w-full sm:max-w-xs flex items-center">
          <span className="absolute left-3 text-[var(--color-text-muted)]"><Search size={16} /></span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products, brands, tech..."
            className="block w-full pl-9 pr-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs placeholder-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-brand-primary)]"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <span className="text-xs font-bold text-[var(--color-text-secondary)] flex items-center gap-1">
            <Filter size={14} /> Filter:
          </span>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="px-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Catalog Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24">
          <Loader2 size={36} className="animate-spin text-[var(--color-brand-primary)]" />
          <p className="text-xs text-[var(--color-text-secondary)] mt-3">Syncing store items...</p>
        </div>
      ) : products.length === 0 ? (
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-16 text-center shadow-sm">
          <div className="w-12 h-12 bg-[var(--color-bg-tertiary)] rounded-full flex items-center justify-center text-[var(--color-text-muted)] mx-auto mb-4">
            <Package size={22} />
          </div>
          <h3 className="font-bold text-sm">No items found</h3>
          <p className="text-xs text-[var(--color-text-muted)] mt-1">Try refining search parameters or clearing filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {products.map((prod) => {
            const isOutOfStock = prod.quantity <= 0;
            return (
              <div 
                key={prod.id} 
                className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between h-[360px]"
              >
                {/* Image */}
                <div className="h-40 bg-[var(--color-bg-tertiary)] relative flex items-center justify-center border-b border-[var(--color-border)]">
                  {prod.image_path ? (
                    <img 
                      src={getAssetUrl(prod.image_path)} 
                      alt={prod.name} 
                      className="w-full h-full object-cover" 
                    />
                  ) : (
                    <div className="flex flex-col items-center text-[var(--color-text-muted)] opacity-60">
                      <Package size={32} />
                      <span className="text-[9px] mt-1">No Thumbnail</span>
                    </div>
                  )}
                  {isOutOfStock && (
                    <span className="absolute top-3 right-3 px-2 py-0.5 bg-red-100 text-red-700 dark:bg-red-950/80 dark:text-red-400 text-[8px] font-bold rounded-full">
                      Out of Stock
                    </span>
                  )}
                </div>

                {/* Details */}
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <span className="text-[9px] font-bold text-[var(--color-brand-primary)] uppercase tracking-wider bg-[var(--color-brand-light)] px-2 py-0.5 rounded-full inline-block">
                      {prod.category_name}
                    </span>
                    <h3 className="font-bold text-xs truncate mt-1.5" title={prod.name}>{prod.name}</h3>
                    <p className="text-[10px] text-[var(--color-text-muted)] font-semibold">{prod.brand || 'StockFlow brand'}</p>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[var(--color-border)] pt-3">
                    <div>
                      <p className="text-[9px] text-[var(--color-text-muted)] font-semibold uppercase leading-none font-bold">Price</p>
                      <p className="text-sm font-black mt-1 text-[var(--color-brand-primary)]">₹{parseFloat(prod.selling_price).toFixed(2)}</p>
                    </div>
                    <div>
                      <p className="text-[9px] text-[var(--color-text-muted)] font-semibold uppercase leading-none font-bold">Status</p>
                      <p className={`text-[10px] font-bold mt-1 ${isOutOfStock ? 'text-red-500' : 'text-emerald-500'}`}>
                        {isOutOfStock ? 'Sold Out' : 'In Stock'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-1.5 border-t border-[var(--color-border)] pt-3">
                    <Link 
                      to={`/shop/products/${prod.id}`}
                      className="flex-1 flex items-center justify-center gap-1 py-1.5 border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)] rounded-lg text-[10px] font-bold transition-colors"
                    >
                      Details <ArrowRight size={10} />
                    </Link>
                    <button
                      onClick={() => handleAddToCart(prod.id)}
                      disabled={isOutOfStock || addingId === prod.id}
                      className="flex items-center justify-center p-1.5 bg-[var(--color-brand-primary)] text-white hover:opacity-95 rounded-lg disabled:opacity-40 transition-opacity cursor-pointer"
                      title="Add to Cart"
                    >
                      {addingId === prod.id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <ShoppingCart size={14} />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
