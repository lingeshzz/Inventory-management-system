import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { 
  Search, Loader2, ChevronLeft, ChevronRight, ShieldCheck
} from 'lucide-react';

interface AuditLog {
  id: number;
  user_email: string | null;
  action: string;
  module: string;
  description: string;
  ip_address: string | null;
  created_at: string;
}

interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export const AuditLogs: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [search, setSearch] = useState('');
  const [module, setModule] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLogs = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get('/audit-logs', {
        params: {
          page,
          limit: 20,
          search: search || undefined,
          module: module || undefined
        }
      });
      if (response.data.success) {
        setLogs(response.data.data);
        setPagination(response.data.pagination);
      }
    } catch (err) {
      console.error(err);
      setError('Could not sync audit log history trails.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchLogs();
    }, 300);
    return () => clearTimeout(timer);
  }, [search, module, page]);

  return (
    <div className="space-y-6">
      {/* Head */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Security Audit Logs</h2>
        <p className="text-xs text-[var(--color-text-secondary)] mt-1">Review user login activity, stock level changes, invoice creation, and DB overrides.</p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-semibold">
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
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by user email, action, text..."
            className="block w-full pl-9 pr-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs placeholder-[var(--color-text-muted)] focus:outline-none"
          />
        </div>

        {/* Module Filter */}
        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <span className="text-xs font-semibold text-[var(--color-text-secondary)]">Module:</span>
          <select
            value={module}
            onChange={(e) => { setModule(e.target.value); setPage(1); }}
            className="px-3 py-2 bg-[var(--color-bg-primary)] border border-[var(--color-border)] rounded-xl text-xs focus:outline-none cursor-pointer"
          >
            <option value="">All Modules</option>
            <option value="Authentication">Authentication</option>
            <option value="Products">Products</option>
            <option value="Categories">Categories</option>
            <option value="Suppliers">Suppliers</option>
            <option value="Customers">Customers</option>
            <option value="Purchases">Purchases</option>
            <option value="Sales">Sales</option>
            <option value="Inventory">Inventory</option>
          </select>
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24">
          <Loader2 size={32} className="animate-spin text-[var(--color-brand-primary)]" />
          <p className="text-xs text-[var(--color-text-secondary)] mt-2">Fetching system trails...</p>
        </div>
      ) : logs.length === 0 ? (
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-16 text-center shadow-sm">
          <div className="w-12 h-12 bg-[var(--color-bg-tertiary)] rounded-full flex items-center justify-center text-[var(--color-text-muted)] mx-auto mb-4">
            <ShieldCheck size={22} />
          </div>
          <h3 className="font-bold text-sm">No logs recorded</h3>
          <p className="text-xs text-[var(--color-text-muted)] mt-1">Activity logs matching current filters are not available in database.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto text-xs">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--color-bg-tertiary)] border-b border-[var(--color-border)] text-[var(--color-text-secondary)] font-bold">
                    <th className="p-3.5">Timestamp</th>
                    <th className="p-3.5">User Email</th>
                    <th className="p-3.5">Action</th>
                    <th className="p-3.5">Module</th>
                    <th className="p-3.5">Description</th>
                    <th className="p-3.5 text-right">IP Address</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-[var(--color-bg-tertiary)]/30 transition-colors">
                      <td className="p-3.5 text-[var(--color-text-muted)]">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="p-3.5 font-semibold text-[var(--color-text-secondary)]">
                        {log.user_email || 'System / Guest'}
                      </td>
                      <td className="p-3.5 font-bold">{log.action}</td>
                      <td className="p-3.5">
                        <span className="inline-block px-2 py-0.5 rounded-full bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] text-[9px] font-bold text-[var(--color-text-secondary)]">
                          {log.module}
                        </span>
                      </td>
                      <td className="p-3.5 text-[var(--color-text-secondary)] leading-relaxed max-w-[280px] truncate" title={log.description}>
                        {log.description}
                      </td>
                      <td className="p-3.5 text-right text-[var(--color-text-muted)] font-mono">
                        {log.ip_address || 'N/A'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex justify-between items-center bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-4 shadow-sm text-xs font-semibold text-[var(--color-text-secondary)]">
              <span>Total items: {pagination.total}</span>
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
        </div>
      )}
    </div>
  );
};
