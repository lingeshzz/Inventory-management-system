import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useEcommerce } from '../context/EcommerceContext';
import api from '../services/api';
import { 
  LayoutDashboard, Package, Tags, History, ShoppingCart, 
  Truck, Users, BarChart3, Bell, Sun, Moon, LogOut, Menu, X, ShieldCheck
} from 'lucide-react';

interface Notification {
  id: number;
  type: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export const Layout: React.FC<{ children: React.ReactNode; isShop?: boolean }> = ({ children, isShop }) => {
  const { user, logout } = useAuth();
  const { customer, logoutCustomer, cartItems } = useEcommerce();
  const navigate = useNavigate();
  const location = useLocation();
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('theme') === 'dark' || 
      (!localStorage.getItem('theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
  });
  
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);

  // Sync theme
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  // Fetch notifications
  const fetchNotifications = async () => {
    try {
      const response = await api.get('/notifications?is_read=false&limit=8');
      if (response.data.success) {
        setNotifications(response.data.data);
      }
    } catch (err) {
      console.error('Failed to load notifications:', err);
    }
  };

  useEffect(() => {
    if (user) {
      fetchNotifications();
      // Poll notifications every 45 seconds
      const interval = setInterval(fetchNotifications, 45000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const handleMarkAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications([]);
      setNotifDropdownOpen(false);
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  const handleMarkOneRead = async (id: number) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications(prev => prev.filter(n => n.id !== id));
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Define navigation links
  const navLinks = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard, roles: ['Admin', 'Manager', 'Staff'] },
    { name: 'Customer Store', path: '/shop', icon: ShoppingCart, roles: ['Admin', 'Manager', 'Staff'] },
    { name: 'Customer Orders', path: '/admin/orders', icon: History, roles: ['Admin', 'Manager'] },
    { name: 'Products', path: '/products', icon: Package, roles: ['Admin', 'Manager', 'Staff'] },
    { name: 'Categories', path: '/categories', icon: Tags, roles: ['Admin', 'Manager'] },
    { name: 'Stock Adjustments', path: '/stock', icon: History, roles: ['Admin', 'Manager', 'Staff'] },
    { name: 'Purchase Orders', path: '/purchases', icon: Truck, roles: ['Admin', 'Manager'] },
    { name: 'Sales Invoices', path: '/sales', icon: ShoppingCart, roles: ['Admin', 'Manager', 'Staff'] },
    { name: 'Suppliers', path: '/suppliers', icon: Truck, roles: ['Admin', 'Manager'] },
    { name: 'Customers', path: '/customers', icon: Users, roles: ['Admin', 'Manager', 'Staff'] },
    { name: 'Reports', path: '/reports', icon: BarChart3, roles: ['Admin', 'Manager'] },
    { name: 'Audit Logs', path: '/audit-logs', icon: ShieldCheck, roles: ['Admin'] },
  ];

  const filteredLinks = navLinks.filter(link => user && link.roles.includes(user.role));

  // SHOPPING VIEW LAYOUT RENDER
  if (isShop) {
    const cartCount = cartItems ? cartItems.reduce((sum, item) => sum + item.quantity, 0) : 0;
    return (
      <div className="min-h-screen flex flex-col bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] transition-colors duration-300">
        <header className="h-16 border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)] flex items-center justify-between px-6 sticky top-0 z-30 shadow-sm">
          <div className="flex items-center gap-6">
            <Link to="/shop" className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[var(--color-brand-primary)] to-[var(--color-accent-info)] flex items-center justify-center text-white font-bold text-xl shadow-md">
                S
              </div>
              <div>
                <h2 className="font-bold text-sm leading-tight tracking-tight">StockFlow</h2>
                <span className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase">Customer Store</span>
              </div>
            </Link>
            <nav className="hidden sm:flex items-center gap-4 text-xs font-semibold">
              <Link to="/shop" className={`hover:text-[var(--color-brand-primary)] ${location.pathname === '/shop' ? 'text-[var(--color-brand-primary)]' : 'text-[var(--color-text-secondary)]'}`}>
                Shop Catalog
              </Link>
              {customer && (
                <Link to="/shop/orders" className={`hover:text-[var(--color-brand-primary)] ${location.pathname === '/shop/orders' ? 'text-[var(--color-brand-primary)]' : 'text-[var(--color-text-secondary)]'}`}>
                  My Orders
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-4">
            {/* Admin Switcher */}
            {user && (
              <Link to="/" className="text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 bg-[var(--color-brand-light)] text-[var(--color-brand-primary)] hover:opacity-90 rounded-xl flex items-center gap-1 transition-all">
                Admin Panel
              </Link>
            )}

            {/* Theme Toggle */}
            <button 
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-lg hover:bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors"
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            {/* Cart Button */}
            {customer && (
              <Link to="/shop/cart" className="p-2 rounded-lg hover:bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors relative">
                <ShoppingCart size={18} />
                {cartCount > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 bg-[var(--color-accent-danger)] text-white text-[9px] font-bold rounded-full flex items-center justify-center animate-pulse">
                    {cartCount}
                  </span>
                )}
              </Link>
            )}

            {/* Profile Menu */}
            {customer ? (
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[var(--color-brand-primary)] to-[var(--color-brand-hover)] flex items-center justify-center text-white font-semibold text-xs shadow-sm">
                  {customer.name.charAt(0).toUpperCase()}
                </div>
                <div className="hidden md:block text-left">
                  <p className="text-xs font-semibold truncate leading-none">{customer.name}</p>
                  <span className="text-[9px] font-medium text-[var(--color-text-muted)] mt-1 inline-block">Customer</span>
                </div>
                <button 
                  onClick={() => { logoutCustomer(); navigate('/shop/login'); }}
                  title="Sign Out" 
                  className="p-2 text-[var(--color-text-muted)] hover:text-[var(--color-accent-danger)] rounded-lg hover:bg-[var(--color-bg-tertiary)] transition-colors cursor-pointer"
                >
                  <LogOut size={16} />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/shop/login" className="text-[10px] font-bold px-3 py-1.5 border border-[var(--color-border)] rounded-xl hover:bg-[var(--color-bg-tertiary)]">
                  Log In
                </Link>
                <Link to="/shop/register" className="text-[10px] font-bold px-3 py-1.5 bg-[var(--color-brand-primary)] text-white rounded-xl hover:opacity-95 shadow-sm">
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-6 md:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] transition-colors duration-300">
      
      {/* Sidebar - Desktop */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-4 py-6 transition-transform duration-300 md:translate-x-0 md:static md:flex md:flex-col ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between pb-6 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[var(--color-brand-primary)] to-[var(--color-accent-info)] flex items-center justify-center text-white font-bold text-xl shadow-md">
              I
            </div>
            <div>
              <h2 className="font-bold text-lg leading-tight tracking-tight">StockFlow</h2>
              <span className="text-xs text-[var(--color-text-muted)] font-medium">Inventory System</span>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="p-1 rounded-lg hover:bg-[var(--color-bg-tertiary)] md:hidden">
            <X size={20} />
          </button>
        </div>

        {/* Links */}
        <nav className="mt-8 flex-1 space-y-1 overflow-y-auto pr-1">
          {filteredLinks.map((link) => {
            const isActive = location.pathname === link.path;
            const Icon = link.icon;
            return (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium text-sm transition-all duration-200 ${
                  isActive 
                    ? 'bg-[var(--color-brand-light)] text-[var(--color-brand-primary)] shadow-sm' 
                    : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                <Icon size={18} className={isActive ? 'text-[var(--color-brand-primary)]' : 'text-[var(--color-text-muted)]'} />
                {link.name}
              </Link>
            );
          })}
        </nav>

        {/* User Card */}
        {user && (
          <div className="mt-auto pt-6 border-t border-[var(--color-border)]">
            <div className="flex items-center gap-3 px-2">
              <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[var(--color-brand-primary)] to-[var(--color-brand-hover)] flex items-center justify-center text-white font-semibold shadow-sm">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate leading-none">{user.name}</p>
                <span className="text-[11px] font-medium text-[var(--color-text-muted)] mt-1 inline-block bg-[var(--color-bg-tertiary)] px-2 py-0.5 rounded-full">{user.role}</span>
              </div>
              <button 
                onClick={handleLogout}
                title="Logout" 
                className="p-2 text-[var(--color-text-muted)] hover:text-[var(--color-accent-danger)] rounded-lg hover:bg-[var(--color-bg-tertiary)] transition-colors"
              >
                <LogOut size={18} />
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* Main Container */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Top Header */}
        <header className="h-16 border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)] flex items-center justify-between px-6 sticky top-0 z-30 shadow-sm">
          <div className="flex items-center gap-4">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 rounded-lg hover:bg-[var(--color-bg-tertiary)] md:hidden">
              <Menu size={20} />
            </button>
            <h1 className="font-bold text-lg md:text-xl tracking-tight capitalize">
              {location.pathname === '/' ? 'Dashboard Overview' : location.pathname.slice(1).replace('-', ' ')}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {/* Theme Toggle */}
            <button 
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-lg hover:bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors"
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            {/* Notification Widget */}
            <div className="relative">
              <button 
                onClick={() => setNotifDropdownOpen(!notifDropdownOpen)}
                className="p-2 rounded-lg hover:bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors relative"
              >
                <Bell size={18} />
                {notifications.length > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 bg-[var(--color-accent-danger)] text-white text-[9px] font-bold rounded-full flex items-center justify-center animate-bounce">
                    {notifications.length}
                  </span>
                )}
              </button>

              {/* Notification Dropdown Drawer */}
              {notifDropdownOpen && (
                <div className="absolute right-0 mt-3 w-80 max-w-sm rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-secondary)] shadow-lg overflow-hidden z-50">
                  <div className="px-4 py-3 bg-[var(--color-bg-tertiary)] border-b border-[var(--color-border)] flex items-center justify-between">
                    <span className="font-semibold text-xs text-[var(--color-text-secondary)]">Stock Alerts ({notifications.length})</span>
                    {notifications.length > 0 && (
                      <button 
                        onClick={handleMarkAllRead}
                        className="text-[10px] font-semibold text-[var(--color-brand-primary)] hover:underline"
                      >
                        Clear All
                      </button>
                    )}
                  </div>
                  
                  <div className="divide-y divide-[var(--color-border)] max-h-72 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[var(--color-text-muted)]">
                        No critical stock alerts. All inventories are within normal levels!
                      </div>
                    ) : (
                      notifications.map((notif) => (
                        <div key={notif.id} className="p-3 text-xs flex gap-2 hover:bg-[var(--color-bg-tertiary)] transition-colors">
                          <div className="flex-1">
                            <span className={`inline-block px-1.5 py-0.5 rounded text-[8px] font-bold mb-1 ${
                              notif.type === 'Out of Stock' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                            }`}>
                              {notif.type}
                            </span>
                            <p className="text-[var(--color-text-secondary)] leading-tight">{notif.message}</p>
                            <span className="text-[9px] text-[var(--color-text-muted)] mt-1 inline-block">
                              {new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <button 
                            onClick={() => handleMarkOneRead(notif.id)}
                            className="text-[10px] text-[var(--color-text-muted)] hover:text-[var(--color-brand-primary)] self-start font-medium"
                          >
                            Mark Read
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Content Shell */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          {children}
        </main>
      </div>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div 
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-xs md:hidden"
        />
      )}
    </div>
  );
};
