import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { 
  Plus, Edit2, Trash2, Search, X, Loader2, FolderOpen
} from 'lucide-react';

interface Category {
  id: number;
  name: string;
  description: string;
}

export const Categories: React.FC = () => {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [currentCategory, setCurrentCategory] = useState<Partial<Category> | null>(null);
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const response = await api.get(`/categories?search=${encodeURIComponent(search)}`);
      if (response.data.success) {
        setCategories(response.data.data);
      }
    } catch (err: any) {
      console.error('Error fetching categories:', err);
      setError(err.response?.data?.message || 'Could not load categories.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCategories();
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const openAddModal = () => {
    setCurrentCategory(null);
    setFormName('');
    setFormDesc('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (cat: Category) => {
    setCurrentCategory(cat);
    setFormName(cat.name);
    setFormDesc(cat.description || '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      setFormError('Category name is required.');
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      if (currentCategory && currentCategory.id) {
        // Edit Category
        const response = await api.put(`/categories/${currentCategory.id}`, {
          name: formName,
          description: formDesc
        });
        if (response.data.success) {
          setSuccess('Category updated successfully!');
          fetchCategories();
          setModalOpen(false);
        }
      } else {
        // Add Category
        const response = await api.post('/categories', {
          name: formName,
          description: formDesc
        });
        if (response.data.success) {
          setSuccess('Category created successfully!');
          fetchCategories();
          setModalOpen(false);
        }
      }
    } catch (err: any) {
      console.error(err);
      setFormError(err.response?.data?.message || 'Action failed.');
    } finally {
      setSubmitting(false);
      // Clear success notification after 3 seconds
      setTimeout(() => setSuccess(null), 3000);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this category?')) return;
    setError(null);

    try {
      const response = await api.delete(`/categories/${id}`);
      if (response.data.success) {
        setSuccess('Category deleted successfully!');
        fetchCategories();
      }
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.message || 'Could not delete category. Verify it is not linked to any products.');
      setTimeout(() => setError(null), 4000);
    } finally {
      setTimeout(() => setSuccess(null), 3000);
    }
  };

  const isMutatable = user && (user.role === 'Admin' || user.role === 'Manager');

  return (
    <div className="space-y-6">
      {/* Page headers */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Category Management</h2>
          <p className="text-xs text-[var(--color-text-secondary)] mt-1">Organize products into distinct groupings for reporting and inventory tracking.</p>
        </div>

        {isMutatable && (
          <button
            onClick={openAddModal}
            className="flex items-center justify-center gap-2 py-2.5 px-4 bg-[var(--color-brand-primary)] text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-sm cursor-pointer self-start sm:self-auto"
          >
            <Plus size={16} />
            Add Category
          </button>
        )}
      </div>

      {/* Message banners */}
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

      {/* Search Bar */}
      <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-4 flex items-center gap-3 shadow-sm max-w-md">
        <span className="text-[var(--color-text-muted)]"><Search size={18} /></span>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search categories by name or description..."
          className="bg-transparent border-0 outline-none w-full text-sm placeholder-[var(--color-text-muted)]"
        />
      </div>

      {/* Data display */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24">
          <Loader2 size={32} className="animate-spin text-[var(--color-brand-primary)]" />
          <p className="text-xs text-[var(--color-text-secondary)] mt-3">Fetching categories...</p>
        </div>
      ) : categories.length === 0 ? (
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-12 text-center shadow-sm">
          <div className="w-12 h-12 rounded-full bg-[var(--color-bg-tertiary)] flex items-center justify-center text-[var(--color-text-muted)] mx-auto mb-4">
            <FolderOpen size={20} />
          </div>
          <h3 className="font-bold text-sm">No categories found</h3>
          <p className="text-xs text-[var(--color-text-muted)] mt-1">Try refining your search terms or create a new category to get started.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {categories.map((cat) => (
            <div 
              key={cat.id} 
              className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between"
            >
              <div>
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-brand-primary)]"></span>
                  {cat.name}
                </h3>
                <p className="text-xs text-[var(--color-text-secondary)] mt-2 leading-relaxed min-h-[40px]">
                  {cat.description || 'No description provided.'}
                </p>
              </div>

              {isMutatable && (
                <div className="flex items-center gap-2 mt-4 pt-3 border-t border-[var(--color-border)] justify-end">
                  <button
                    onClick={() => openEditModal(cat)}
                    className="p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-brand-primary)] hover:bg-[var(--color-bg-tertiary)] transition-colors"
                    title="Edit"
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    onClick={() => handleDelete(cat.id)}
                    className="p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-accent-danger)] hover:bg-[var(--color-bg-tertiary)] transition-colors"
                    title="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="w-full max-w-md bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl shadow-xl overflow-hidden glass-effect">
            <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-center justify-between">
              <h3 className="font-bold text-sm">{currentCategory ? 'Edit Category' : 'Add New Category'}</h3>
              <button 
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit}>
              <div className="p-6 space-y-4">
                {formError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-semibold">
                    {formError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Category Name</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Electrical Components"
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-sm focus:outline-none focus:border-[var(--color-brand-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Description</label>
                  <textarea
                    rows={3}
                    value={formDesc}
                    onChange={(e) => setFormDesc(e.target.value)}
                    placeholder="Provide a brief summary of what type of products are placed under this category..."
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-sm focus:outline-none focus:border-[var(--color-brand-primary)] resize-none"
                  />
                </div>
              </div>

              <div className="px-6 py-4 bg-[var(--color-bg-tertiary)] border-t border-[var(--color-border)] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)] rounded-xl text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center justify-center gap-1.5 px-4 py-2 bg-[var(--color-brand-primary)] text-white hover:opacity-95 rounded-xl text-xs font-semibold disabled:opacity-50"
                >
                  {submitting && <Loader2 size={12} className="animate-spin" />}
                  {currentCategory ? 'Save Changes' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
