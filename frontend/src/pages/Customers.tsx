import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { 
  Plus, Edit2, Trash2, Search, X, Loader2, Phone, Mail, MapPin, Receipt, User
} from 'lucide-react';

interface Sale {
  id: number;
  invoice_number: string;
  sale_date: string;
  total_amount: string;
  payment_method: string;
  warehouse_name: string;
}

interface Customer {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  sales?: Sale[];
}

export const Customers: React.FC = () => {
  const { user } = useAuth();
  const isMutatable = user?.role === 'Admin' || user?.role === 'Manager';

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Modal State (Add/Edit)
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editCustomer, setEditCustomer] = useState<Customer | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Detail Drawer State
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [activeCustomer, setActiveCustomer] = useState<Customer | null>(null);
  const [fetchingDetails, setFetchingDetails] = useState(false);

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const response = await api.get(`/customers?search=${encodeURIComponent(search)}`);
      if (response.data.success) {
        setCustomers(response.data.data);
      }
    } catch (err: any) {
      console.error(err);
      setError('Could not sync customer profiles.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCustomers();
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const handleOpenAdd = () => {
    setEditCustomer(null);
    setFormName('');
    setFormEmail('');
    setFormPhone('');
    setFormAddress('');
    setFormError(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (cust: Customer) => {
    setEditCustomer(cust);
    setFormName(cust.name);
    setFormEmail(cust.email || '');
    setFormPhone(cust.phone || '');
    setFormAddress(cust.address || '');
    setFormError(null);
    setFormModalOpen(true);
  };

  const openDetails = async (cust: Customer) => {
    setFetchingDetails(true);
    setDetailModalOpen(true);
    try {
      const response = await api.get(`/customers/${cust.id}`);
      if (response.data.success) {
        setActiveCustomer(response.data.data);
      }
    } catch (err) {
      console.error(err);
      setActiveCustomer(cust); // Fallback to basic details if query fails
    } finally {
      setFetchingDetails(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName) {
      setFormError('Customer name is required.');
      return;
    }

    setSubmitting(true);
    setFormError(null);

    const payload = {
      name: formName,
      email: formEmail || null,
      phone: formPhone || null,
      address: formAddress || null
    };

    try {
      if (editCustomer) {
        const response = await api.put(`/customers/${editCustomer.id}`, payload);
        if (response.data.success) {
          setSuccess('Customer profile updated successfully!');
          fetchCustomers();
          setFormModalOpen(false);
        }
      } else {
        const response = await api.post('/customers', payload);
        if (response.data.success) {
          setSuccess('Customer profile added successfully!');
          fetchCustomers();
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
    if (!window.confirm('Are you sure you want to delete this customer?')) return;
    setError(null);

    try {
      const response = await api.delete(`/customers/${id}`);
      if (response.data.success) {
        setSuccess('Customer deleted successfully!');
        fetchCustomers();
      }
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.message || 'Could not delete customer profile. Verify they have no associated invoices.');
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
          <h2 className="text-2xl font-bold tracking-tight">Customer Database</h2>
          <p className="text-xs text-[var(--color-text-secondary)] mt-1">Review retail clients, invoice addresses, and account transactions histories.</p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="flex items-center justify-center gap-2 py-2.5 px-4 bg-[var(--color-brand-primary)] text-white text-xs font-semibold rounded-xl hover:opacity-95 shadow-sm cursor-pointer self-start sm:self-auto"
        >
          <Plus size={16} />
          Add Customer
        </button>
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

      {/* Search Toolbar */}
      <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-4 flex items-center gap-3 shadow-sm max-w-md">
        <span className="text-[var(--color-text-muted)]"><Search size={18} /></span>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by customer name, email, phone..."
          className="bg-transparent border-0 outline-none w-full text-sm placeholder-[var(--color-text-muted)]"
        />
      </div>

      {/* Grid List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24">
          <Loader2 size={32} className="animate-spin text-[var(--color-brand-primary)]" />
          <p className="text-xs text-[var(--color-text-secondary)] mt-3">Fetching customers...</p>
        </div>
      ) : customers.length === 0 ? (
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-16 text-center shadow-sm">
          <div className="w-12 h-12 bg-[var(--color-bg-tertiary)] rounded-full flex items-center justify-center text-[var(--color-text-muted)] mx-auto mb-4">
            <User size={22} />
          </div>
          <h3 className="font-bold text-sm">No customers found</h3>
          <p className="text-xs text-[var(--color-text-muted)] mt-1">Try refining search parameters or register a new retail customer.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {customers.map((cust) => (
            <div 
              key={cust.id} 
              className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-sm leading-tight">{cust.name}</h3>
                    <span className="text-[10px] text-[var(--color-text-muted)] font-semibold mt-0.5 inline-block">ID: #{cust.id}</span>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs text-[var(--color-text-secondary)] border-t border-[var(--color-border)] pt-3">
                  {cust.phone && (
                    <p className="flex items-center gap-2"><Phone size={14} className="text-[var(--color-text-muted)]" /> {cust.phone}</p>
                  )}
                  {cust.email && (
                    <p className="flex items-center gap-2"><Mail size={14} className="text-[var(--color-text-muted)]" /> {cust.email}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 mt-5 pt-3 border-t border-[var(--color-border)] justify-end">
                <button
                  onClick={() => openDetails(cust)}
                  className="px-2.5 py-1.5 bg-[var(--color-bg-tertiary)] hover:bg-[var(--color-border)] rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] text-[10px] font-bold transition-colors cursor-pointer"
                >
                  Purchase History
                </button>
                
                <button
                  onClick={() => handleOpenEdit(cust)}
                  className="p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-brand-primary)] hover:bg-[var(--color-bg-tertiary)] transition-colors"
                  title="Edit"
                >
                  <Edit2 size={14} />
                </button>
                {isMutatable && (
                  <button
                    onClick={() => handleDelete(cust.id)}
                    className="p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-accent-danger)] hover:bg-[var(--color-bg-tertiary)] transition-colors"
                    title="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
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
              <h3 className="font-bold text-sm">{editCustomer ? 'Edit Customer Details' : 'Add New Customer'}</h3>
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
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Customer Name *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Acme Corp / John Doe"
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Email Address</label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="billing@customer.com"
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Phone Number</label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="+1-555-0200"
                    className="block w-full px-3.5 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none focus:border-[var(--color-brand-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] mb-1.5">Mailing Address</label>
                  <textarea
                    rows={2.5}
                    value={formAddress}
                    onChange={(e) => setFormAddress(e.target.value)}
                    placeholder="Enter customer shipping/billing address..."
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
                  {editCustomer ? 'Save Changes' : 'Create Customer'}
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
              <h3 className="font-bold text-sm">Customer Profile & Invoices</h3>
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
                  <p className="text-[10px] text-[var(--color-text-secondary)] mt-2">Loading profiles details...</p>
                </div>
              ) : activeCustomer ? (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div>
                        <p className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase">Customer Name</p>
                        <h4 className="text-sm font-bold mt-1 text-[var(--color-text-primary)]">{activeCustomer.name}</h4>
                        <span className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase">ID: #{activeCustomer.id}</span>
                      </div>
                    </div>

                    <div className="space-y-2.5 bg-[var(--color-bg-tertiary)] p-4 rounded-2xl border border-[var(--color-border)]">
                      <p className="font-semibold mb-1">Contact Parameters</p>
                      {activeCustomer.email && (
                        <p className="flex items-center gap-2"><Mail size={14} className="text-[var(--color-text-muted)]" /> {activeCustomer.email}</p>
                      )}
                      {activeCustomer.phone && (
                        <p className="flex items-center gap-2"><Phone size={14} className="text-[var(--color-text-muted)]" /> {activeCustomer.phone}</p>
                      )}
                      {activeCustomer.address && (
                        <p className="flex items-start gap-2"><MapPin size={14} className="text-[var(--color-text-muted)] mt-0.5" /> <span className="flex-1">{activeCustomer.address}</span></p>
                      )}
                    </div>
                  </div>

                  {/* Purchase order histories */}
                  <div className="border-t border-[var(--color-border)] pt-5">
                    <h4 className="font-bold text-xs mb-3 flex items-center gap-1.5"><Receipt size={14} className="text-[var(--color-brand-primary)]" /> Sales Invoice Logs</h4>
                    
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)] font-semibold">
                            <th className="pb-2.5">Invoice Number</th>
                            <th className="pb-2.5">Sale Date</th>
                            <th className="pb-2.5">Fulfillment Warehouse</th>
                            <th className="pb-2.5">Payment Method</th>
                            <th className="pb-2.5 text-right">Invoice Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--color-border)]">
                          {!activeCustomer.sales || activeCustomer.sales.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-5 text-center text-[var(--color-text-muted)]">
                                No sales transactions recorded for this customer.
                              </td>
                            </tr>
                          ) : (
                            activeCustomer.sales.map((s) => (
                              <tr key={s.id} className="hover:bg-[var(--color-bg-tertiary)]/50 transition-colors">
                                <td className="py-2.5 font-semibold text-[var(--color-text-secondary)]">{s.invoice_number}</td>
                                <td className="py-2.5 text-[var(--color-text-muted)]">{new Date(s.sale_date).toLocaleDateString()}</td>
                                <td className="py-2.5 text-var(--color-text-secondary)">{s.warehouse_name}</td>
                                <td className="py-2.5 text-[var(--color-text-secondary)]">{s.payment_method}</td>
                                <td className="py-2.5 text-right font-bold text-[var(--color-accent-success)]">${parseFloat(s.total_amount).toFixed(2)}</td>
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
