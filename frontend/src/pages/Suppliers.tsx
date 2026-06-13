import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { 
  Plus, Edit2, Trash2, Search, X, Loader2, Contact, Phone, Mail, MapPin, Briefcase, Truck
} from 'lucide-react';

interface Purchase {
  id: number;
  purchase_number: string;
  purchase_date: string;
  payment_status: string;
  total_amount: string;
  warehouse_name: string;
}

interface Supplier {
  id: number;
  name: string;
  company_name: string;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  purchases?: Purchase[];
}

export const Suppliers: React.FC = () => {
  const { user } = useAuth();
  const isMutatable = user?.role === 'Admin' || user?.role === 'Manager';

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Modal State (Add/Edit)
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editSupplier, setEditSupplier] = useState<Supplier | null>(null);
  const [formName, setFormName] = useState('');
  const [formCompany, setFormCompany] = useState('');
  const [formContactPerson, setFormContactPerson] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Detail Drawer State
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [activeSupplier, setActiveSupplier] = useState<Supplier | null>(null);
  const [fetchingDetails, setFetchingDetails] = useState(false);

  const fetchSuppliers = async () => {
    setLoading(true);
    try {
      const response = await api.get(`/suppliers?search=${encodeURIComponent(search)}`);
      if (response.data.success) {
        setSuppliers(response.data.data);
      }
    } catch (err: any) {
      console.error(err);
      setError('Could not sync supplier database.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSuppliers();
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const handleOpenAdd = () => {
    setEditSupplier(null);
    setFormName('');
    setFormCompany('');
    setFormContactPerson('');
    setFormEmail('');
    setFormPhone('');
    setFormAddress('');
    setFormError(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (sup: Supplier) => {
    setEditSupplier(sup);
    setFormName(sup.name);
    setFormCompany(sup.company_name);
    setFormContactPerson(sup.contact_person || '');
    setFormEmail(sup.email || '');
    setFormPhone(sup.phone || '');
    setFormAddress(sup.address || '');
    setFormError(null);
    setFormModalOpen(true);
  };

  const openDetails = async (sup: Supplier) => {
    setFetchingDetails(true);
    setDetailModalOpen(true);
    try {
      const response = await api.get(`/suppliers/${sup.id}`);
      if (response.data.success) {
        setActiveSupplier(response.data.data);
      }
    } catch (err) {
      console.error(err);
      setActiveSupplier(sup); // Fallback to basic details if query fails
    } finally {
      setFetchingDetails(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName || !formCompany) {
      setFormError('Supplier name and company name are required.');
      return;
    }

    setSubmitting(true);
    setFormError(null);

    const payload = {
      name: formName,
      company_name: formCompany,
      contact_person: formContactPerson || null,
      email: formEmail || null,
      phone: formPhone || null,
      address: formAddress || null
    };

    try {
      if (editSupplier) {
        const response = await api.put(`/suppliers/${editSupplier.id}`, payload);
        if (response.data.success) {
          setSuccess('Supplier profile updated successfully!');
          fetchSuppliers();
          setFormModalOpen(false);
        }
      } else {
        const response = await api.post('/suppliers', payload);
        if (response.data.success) {
          setSuccess('Supplier added successfully!');
          fetchSuppliers();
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
    if (!window.confirm('Are you sure you want to delete this supplier?')) return;
    setError(null);

    try {
      const response = await api.delete(`/suppliers/${id}`);
      if (response.data.success) {
        setSuccess('Supplier profile deleted successfully!');
        fetchSuppliers();
      }
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.message || 'Could not delete supplier. Verify they have no associated transactions.');
      setTimeout(() => setError(null), 4000);
    } finally {
      setTimeout(() => setSuccess(null), 3000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Head */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Supplier Directory</h2>
          <p className="text-xs text-[var(--color-text-secondary)] mt-1">Manage wholesale suppliers, purchase channels, and corporate contact profiles.</p>
        </div>

        {isMutatable && (
          <button
            onClick={handleOpenAdd}
            className="flex items-center justify-center gap-2 py-2.5 px-4 bg-[var(--color-brand-primary)] text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-sm cursor-pointer self-start sm:self-auto"
          >
            <Plus size={16} />
            Add Supplier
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

      {/* Toolbar */}
      <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-4 flex items-center gap-3 shadow-sm max-w-md">
        <span className="text-[var(--color-text-muted)]"><Search size={18} /></span>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by supplier name, company, email..."
          className="bg-transparent border-0 outline-none w-full text-sm placeholder-[var(--color-text-muted)]"
        />
      </div>

      {/* Grid List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24">
          <Loader2 size={32} className="animate-spin text-[var(--color-brand-primary)]" />
          <p className="text-xs text-[var(--color-text-secondary)] mt-3">Fetching suppliers...</p>
        </div>
      ) : suppliers.length === 0 ? (
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-16 text-center shadow-sm">
          <div className="w-12 h-12 bg-[var(--color-bg-tertiary)] rounded-full flex items-center justify-center text-[var(--color-text-muted)] mx-auto mb-4">
            <Truck size={22} />
          </div>
          <h3 className="font-bold text-sm">No suppliers found</h3>
          <p className="text-xs text-[var(--color-text-muted)] mt-1">Try refining search parameters or register a new wholesale partner.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {suppliers.map((sup) => (
            <div 
              key={sup.id} 
              className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-sm leading-tight">{sup.name}</h3>
                    <span className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase mt-0.5 inline-block">{sup.company_name}</span>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs text-[var(--color-text-secondary)] border-t border-[var(--color-border)] pt-3">
                  {sup.contact_person && (
                    <p className="flex items-center gap-2"><Contact size={14} className="text-[var(--color-text-muted)]" /> {sup.contact_person}</p>
                  )}
                  {sup.phone && (
                    <p className="flex items-center gap-2"><Phone size={14} className="text-[var(--color-text-muted)]" /> {sup.phone}</p>
                  )}
                  {sup.email && (
                    <p className="flex items-center gap-2"><Mail size={14} className="text-[var(--color-text-muted)]" /> {sup.email}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 mt-5 pt-3 border-t border-[var(--color-border)] justify-end">
                <button
                  onClick={() => openDetails(sup)}
                  className="px-2.5 py-1.5 bg-[var(--color-bg-tertiary)] hover:bg-[var(--color-border)] rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] text-[10px] font-bold transition-colors cursor-pointer"
                >
                  View Details
                </button>
                {isMutatable && (
                  <>
                    <button
                      onClick={() => handleOpenEdit(sup)}
                      className="p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-brand-primary)] hover:bg-[var(--color-bg-tertiary)] transition-colors"
                      title="Edit"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      onClick={() => handleDelete(sup.id)}
                      className="p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-accent-danger)] hover:bg-[var(--color-bg-tertiary)] transition-colors"
                      title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Form Modal */}
      {formModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="w-full max-w-md bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl shadow-xl overflow-hidden glass-effect">
            <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-center justify-between">
              <h3 className="font-bold text-sm">{editSupplier ? 'Edit Supplier Details' : 'Add New Supplier'}</h3>
              <button 
                onClick={() => setFormModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit}>
              <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto pr-2">
                {formError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-semibold">
                    {formError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Supplier Name *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Apex Corporation"
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Company Name *</label>
                  <input
                    type="text"
                    required
                    value={formCompany}
                    onChange={(e) => setFormCompany(e.target.value)}
                    placeholder="e.g. Apex Electronics Ltd"
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Contact Person Name</label>
                  <input
                    type="text"
                    value={formContactPerson}
                    onChange={(e) => setFormContactPerson(e.target.value)}
                    placeholder="e.g. Emma Watson"
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Email Address</label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="supplier@company.com"
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Phone Number</label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="+1-555-0100"
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Physical Address</label>
                  <textarea
                    rows={2.5}
                    value={formAddress}
                    onChange={(e) => setFormAddress(e.target.value)}
                    placeholder="Enter full logistics mailing address..."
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
                  {editSupplier ? 'Save Changes' : 'Create Supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Details View Modal */}
      {detailModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-2xl bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl shadow-xl overflow-hidden glass-effect my-8">
            <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-center justify-between">
              <h3 className="font-bold text-sm">Supplier Profile</h3>
              <button 
                onClick={() => setDetailModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto pr-2 text-xs">
              
              {fetchingDetails ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 size={28} className="animate-spin text-[var(--color-brand-primary)]" />
                  <p className="text-[10px] text-[var(--color-text-secondary)] mt-2">Loading supplier details...</p>
                </div>
              ) : activeSupplier ? (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div>
                        <p className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase">Supplier/Company</p>
                        <h4 className="text-sm font-bold mt-1 text-[var(--color-text-primary)]">{activeSupplier.name}</h4>
                        <span className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase">{activeSupplier.company_name}</span>
                      </div>
                      
                      {activeSupplier.contact_person && (
                        <div>
                          <p className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase">Contact Representative</p>
                          <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">{activeSupplier.contact_person}</p>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2.5 bg-[var(--color-bg-tertiary)] p-4 rounded-2xl border border-[var(--color-border)]">
                      <p className="font-semibold mb-1">Contact Parameters</p>
                      {activeSupplier.email && (
                        <p className="flex items-center gap-2"><Mail size={14} className="text-[var(--color-text-muted)]" /> {activeSupplier.email}</p>
                      )}
                      {activeSupplier.phone && (
                        <p className="flex items-center gap-2"><Phone size={14} className="text-[var(--color-text-muted)]" /> {activeSupplier.phone}</p>
                      )}
                      {activeSupplier.address && (
                        <p className="flex items-start gap-2"><MapPin size={14} className="text-[var(--color-text-muted)] mt-0.5" /> <span className="flex-1">{activeSupplier.address}</span></p>
                      )}
                    </div>
                  </div>

                  {/* Purchase order histories */}
                  <div className="border-t border-[var(--color-border)] pt-5">
                    <h4 className="font-bold text-xs mb-3 flex items-center gap-1.5"><Briefcase size={14} className="text-[var(--color-brand-primary)]" /> Purchase Orders History</h4>
                    
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)] font-semibold">
                            <th className="pb-2.5">PO Number</th>
                            <th className="pb-2.5">Order Date</th>
                            <th className="pb-2.5">Delivery Warehouse</th>
                            <th className="pb-2.5">Payment</th>
                            <th className="pb-2.5 text-right">Invoice Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--color-border)]">
                          {!activeSupplier.purchases || activeSupplier.purchases.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-5 text-center text-[var(--color-text-muted)]">
                                No purchases registered from this supplier.
                              </td>
                            </tr>
                          ) : (
                            activeSupplier.purchases.map((p) => (
                              <tr key={p.id} className="hover:bg-[var(--color-bg-tertiary)]/50 transition-colors">
                                <td className="py-2.5 font-semibold text-[var(--color-text-secondary)]">{p.purchase_number}</td>
                                <td className="py-2.5 text-[var(--color-text-muted)]">{new Date(p.purchase_date).toLocaleDateString()}</td>
                                <td className="py-2.5 text-[var(--color-text-secondary)]">{p.warehouse_name}</td>
                                <td className="py-2.5">
                                  <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-bold ${
                                    p.payment_status === 'Paid' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400' : 'bg-amber-50 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400'
                                  }`}>{p.payment_status}</span>
                                </td>
                                <td className="py-2.5 text-right font-bold text-[var(--color-text-primary)]">₹{parseFloat(p.total_amount).toFixed(2)}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              ) : null}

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
