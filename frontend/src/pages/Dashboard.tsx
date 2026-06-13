import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { 
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, 
  PieChart, Pie, Cell
} from 'recharts';
import { 
  Package, ShoppingBag, AlertTriangle, IndianRupee, ArrowRight, Loader2
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface DashboardData {
  stats: {
    totalProducts: number;
    totalCategories: number;
    totalSuppliers: number;
    totalCustomers: number;
    totalSales: number;
    totalPurchases: number;
    totalRevenue: number;
    totalPurchasesCost: number;
    lowStockAlerts: number;
    outOfStockAlerts: number;
  };
  charts: {
    salesTrend: Array<{ month: string; revenue: string; transaction_count: number }>;
    purchasesTrend: Array<{ month: string; cost: string }>;
    categoryStock: Array<{ category_name: string; total_quantity: string }>;
  };
  lowStockPreview: Array<{
    id: number;
    name: string;
    sku: string;
    quantity: number;
    reorder_level: number;
    brand: string;
  }>;
  recentSales: Array<{
    id: number;
    invoice_number: string;
    total_amount: string;
    sale_date: string;
    customer_name: string;
  }>;
}

export const Dashboard: React.FC = () => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const response = await api.get('/reports/dashboard');
        if (response.data.success) {
          setData(response.data.data);
        } else {
          setError('Failed to load dashboard metrics.');
        }
      } catch (err) {
        console.error('Error fetching dashboard summary:', err);
        setError('Connection error. Could not sync dashboard metrics.');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32">
        <Loader2 size={36} className="animate-spin text-[var(--color-brand-primary)]" />
        <p className="text-xs text-[var(--color-text-secondary)] mt-4">Syncing system analytics...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-sm max-w-lg mx-auto">
        <h3 className="font-semibold mb-1">Failed to sync analytics</h3>
        <p>{error || 'An unexpected error occurred while loading dashboard.'}</p>
      </div>
    );
  }

  const { stats, charts, lowStockPreview, recentSales } = data;

  // Transform trend chart data to format correctly
  const trendChartData = charts.salesTrend.map(item => {
    const purchaseItem = charts.purchasesTrend.find(p => p.month === item.month);
    return {
      name: item.month,
      Sales: parseFloat(item.revenue) || 0,
      Purchases: purchaseItem ? parseFloat(purchaseItem.cost) || 0 : 0
    };
  });

  // Category Pie Chart formatting
  const pieData = charts.categoryStock.map(item => ({
    name: item.category_name,
    value: parseInt(item.total_quantity, 10) || 0
  })).filter(item => item.value > 0);

  // Vibrant chart color palette
  const COLORS = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6'];

  return (
    <div className="space-y-8">
      {/* Welcome header */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Analytics Dashboard</h2>
        <p className="text-xs text-[var(--color-text-secondary)] mt-1">Real-time indicators of sales performance, product counts, and stock alerts.</p>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* Total Products */}
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[11px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">Total Products</p>
              <h3 className="text-2xl font-extrabold mt-1.5">{stats.totalProducts}</h3>
            </div>
            <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 text-[var(--color-brand-primary)]">
              <Package size={20} />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border)] pt-3 text-[10px] font-semibold text-[var(--color-text-muted)]">
            <span>Categories: {stats.totalCategories}</span>
            <Link to="/products" className="text-[var(--color-brand-primary)] hover:underline flex items-center gap-0.5">Manage <ArrowRight size={10} /></Link>
          </div>
        </div>

        {/* Total Revenue */}
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[11px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">Total Sales Revenue</p>
              <h3 className="text-2xl font-extrabold mt-1.5">₹{stats.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h3>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-[var(--color-accent-success)]">
              <IndianRupee size={20} />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border)] pt-3 text-[10px] font-semibold text-[var(--color-text-muted)]">
            <span>Orders: {stats.totalSales}</span>
            <Link to="/sales" className="text-[var(--color-brand-primary)] hover:underline flex items-center gap-0.5">Invoices <ArrowRight size={10} /></Link>
          </div>
        </div>

        {/* Total Purchases Cost */}
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[11px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">Purchase Expenses</p>
              <h3 className="text-2xl font-extrabold mt-1.5">₹{stats.totalPurchasesCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h3>
            </div>
            <div className="p-2.5 rounded-xl bg-cyan-50 dark:bg-cyan-950/30 text-[var(--color-accent-info)]">
              <ShoppingBag size={20} />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border)] pt-3 text-[10px] font-semibold text-[var(--color-text-muted)]">
            <span>Orders: {stats.totalPurchases}</span>
            <Link to="/purchases" className="text-[var(--color-brand-primary)] hover:underline flex items-center gap-0.5">Orders <ArrowRight size={10} /></Link>
          </div>
        </div>

        {/* Critical Alerts */}
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-[11px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">Stock Alerts</p>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-2xl font-extrabold text-[var(--color-accent-danger)]" title="Out of Stock">{stats.outOfStockAlerts}</span>
                <span className="text-sm text-[var(--color-text-muted)]">/</span>
                <span className="text-xl font-bold text-[var(--color-accent-warning)]" title="Low Stock">{stats.lowStockAlerts}</span>
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/30 text-[var(--color-accent-danger)]">
              <AlertTriangle size={20} />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border)] pt-3 text-[10px] font-semibold text-[var(--color-text-muted)]">
            <span>Out / Low Stock thresholds</span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[var(--color-accent-danger)]"></span> Out
              <span className="w-2 h-2 rounded-full bg-[var(--color-accent-warning)]"></span> Low
            </span>
          </div>
        </div>
      </div>

      {/* Charts section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Sales vs Purchases Area Chart */}
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-6 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-bold text-sm">Financial Trends</h3>
              <p className="text-[10px] text-[var(--color-text-muted)]">Comparison of Sales Revenue and Purchasing Cost over time</p>
            </div>
            <div className="flex gap-4 text-xs font-semibold">
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-[var(--color-brand-primary)] opacity-70"></span>Sales</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-[var(--color-accent-info)] opacity-70"></span>Purchases</span>
            </div>
          </div>

          <div className="h-72 w-full text-xs">
            {trendChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-[var(--color-text-muted)]">
                No financial history available yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-brand-primary)" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="var(--color-brand-primary)" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorPurchases" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-accent-info)" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="var(--color-accent-info)" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                  <XAxis dataKey="name" stroke="var(--color-text-muted)" tickLine={false} />
                  <YAxis stroke="var(--color-text-muted)" tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: 'var(--color-bg-secondary)', borderColor: 'var(--color-border)', borderRadius: '12px', color: 'var(--color-text-primary)' }} />
                  <Area type="monotone" dataKey="Sales" stroke="var(--color-brand-primary)" strokeWidth={2} fillOpacity={1} fill="url(#colorSales)" />
                  <Area type="monotone" dataKey="Purchases" stroke="var(--color-accent-info)" strokeWidth={2} fillOpacity={1} fill="url(#colorPurchases)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Category Distribution Pie Chart */}
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-6 shadow-sm">
          <div className="mb-6">
            <h3 className="font-bold text-sm">Inventory by Category</h3>
            <p className="text-[10px] text-[var(--color-text-muted)]">Breakdown of total stock volumes in warehouse by product categories</p>
          </div>

          <div className="h-60 w-full text-xs relative flex items-center justify-center">
            {pieData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-[var(--color-text-muted)]">
                No inventory volumes to display.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieData.map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => `${value} units`} contentStyle={{ backgroundColor: 'var(--color-bg-secondary)', borderColor: 'var(--color-border)', borderRadius: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
            {pieData.length > 0 && (
              <div className="absolute flex flex-col items-center justify-center text-center">
                <span className="text-[10px] uppercase font-bold text-[var(--color-text-muted)] tracking-wider">Total Stock</span>
                <span className="text-xl font-black mt-0.5">
                  {pieData.reduce((acc, curr) => acc + curr.value, 0)}
                </span>
              </div>
            )}
          </div>

          {/* Custom Legends */}
          <div className="mt-4 max-h-20 overflow-y-auto space-y-1.5 pr-2">
            {pieData.map((item, idx) => (
              <div key={item.name} className="flex items-center justify-between text-[11px] font-medium">
                <span className="flex items-center gap-2 text-[var(--color-text-secondary)]">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></span>
                  {item.name}
                </span>
                <span className="font-bold">{item.value} ({((item.value / pieData.reduce((a,b)=>a+b.value,0)) * 100).toFixed(0)}%)</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Details Lists row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Low Stock Items preview */}
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-6 shadow-sm">
          <div className="flex justify-between items-center mb-5">
            <div>
              <h3 className="font-bold text-sm">Critical Stock Alert list</h3>
              <p className="text-[10px] text-[var(--color-text-muted)]">Products below reorder levels. Restock soon.</p>
            </div>
            <Link to="/products" className="text-xs font-semibold text-[var(--color-brand-primary)] hover:underline flex items-center gap-1">
              View Products
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)] font-semibold">
                  <th className="pb-3 pr-2">SKU</th>
                  <th className="pb-3 pr-2">Product Name</th>
                  <th className="pb-3 text-center pr-2">Available</th>
                  <th className="pb-3 text-center pr-2">Min Alert</th>
                  <th className="pb-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {lowStockPreview.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[var(--color-text-muted)]">
                      All products are adequately stocked!
                    </td>
                  </tr>
                ) : (
                  lowStockPreview.map((prod) => (
                    <tr key={prod.id} className="hover:bg-[var(--color-bg-tertiary)]/50 transition-colors">
                      <td className="py-3 font-semibold text-[var(--color-text-secondary)] pr-2">{prod.sku}</td>
                      <td className="py-3 font-medium pr-2 max-w-[120px] truncate" title={prod.name}>{prod.name}</td>
                      <td className="py-3 text-center font-bold text-[var(--color-accent-danger)] pr-2">{prod.quantity}</td>
                      <td className="py-3 text-center text-[var(--color-text-muted)] pr-2">{prod.reorder_level}</td>
                      <td className="py-3 text-right">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-bold ${
                          prod.quantity <= 0 ? 'bg-red-50 text-red-700 dark:bg-red-950/20 dark:text-red-400' : 'bg-amber-50 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400'
                        }`}>
                          {prod.quantity <= 0 ? 'Out of Stock' : 'Low Stock'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Invoiced Sales */}
        <div className="bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-2xl p-6 shadow-sm">
          <div className="flex justify-between items-center mb-5">
            <div>
              <h3 className="font-bold text-sm">Recent Sales Activity</h3>
              <p className="text-[10px] text-[var(--color-text-muted)]">Last 5 invoiced client sales orders</p>
            </div>
            <Link to="/sales" className="text-xs font-semibold text-[var(--color-brand-primary)] hover:underline flex items-center gap-1">
              All Invoices
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)] font-semibold">
                  <th className="pb-3 pr-2">Invoice #</th>
                  <th className="pb-3 pr-2">Customer</th>
                  <th className="pb-3 pr-2">Date</th>
                  <th className="pb-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {recentSales.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[var(--color-text-muted)]">
                      No sales recorded yet.
                    </td>
                  </tr>
                ) : (
                  recentSales.map((sale) => (
                    <tr key={sale.id} className="hover:bg-[var(--color-bg-tertiary)]/50 transition-colors">
                      <td className="py-3 font-semibold text-[var(--color-text-secondary)] pr-2">{sale.invoice_number}</td>
                      <td className="py-3 font-medium pr-2 truncate max-w-[120px]">{sale.customer_name}</td>
                      <td className="py-3 text-[var(--color-text-muted)] pr-2">
                        {new Date(sale.sale_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                      </td>
                      <td className="py-3 text-right font-bold text-[var(--color-accent-success)]">
                        ₹{parseFloat(sale.total_amount).toFixed(2)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
