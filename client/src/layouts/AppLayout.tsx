import React, { useEffect, useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import {
  ShoppingCart, LayoutDashboard, Package, History,
  Users, Warehouse, LogOut, Wifi, WifiOff, Menu, X, Bell
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { connectSocket, disconnectSocket } from '../services/socket';
import { setupOnlineListener, syncOfflineSales, prefetchOfflineData } from '../services/syncService';
import { getOfflineSalesCount } from '../services/offlineDB';
import toast from 'react-hot-toast';

const navItems = [
  { to: '/pos', label: 'POS', icon: ShoppingCart, roles: ['ADMIN', 'CASHIER', 'SUPER_ADMIN'] },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'SUPER_ADMIN'] },
  { to: '/products', label: 'Products', icon: Package, roles: ['ADMIN', 'SUPER_ADMIN'] },
  { to: '/sales', label: 'Sales', icon: History, roles: ['ADMIN', 'CASHIER', 'SUPER_ADMIN'] },
  { to: '/customers', label: 'Customers', icon: Users, roles: ['ADMIN', 'CASHIER', 'SUPER_ADMIN'] },
  { to: '/inventory', label: 'Inventory', icon: Warehouse, roles: ['ADMIN', 'SUPER_ADMIN'] },
];

const AppLayout: React.FC = () => {
  const { user, accessToken, logout } = useAuthStore();
  const navigate = useNavigate();
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingSync, setPendingSync] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (accessToken) connectSocket(accessToken);
    setupOnlineListener();
    prefetchOfflineData();

    const checkPending = async () => {
      const count = await getOfflineSalesCount();
      setPendingSync(count);
    };
    checkPending();
    const interval = setInterval(checkPending, 10_000);

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      disconnectSocket();
      clearInterval(interval);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [accessToken]);

  const handleLogout = async () => {
    try {
      await fetch('/api/v1/auth/logout', { method: 'POST' });
    } catch {}
    logout();
    navigate('/login');
    toast.success('Logged out');
  };

  const visibleNav = navItems.filter(item => item.roles.includes(user?.role || ''));

  const Sidebar = () => (
    <aside className="flex flex-col w-60 h-full bg-surface-card border-r border-surface-border">
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-4 border-b border-surface-border">
        <div className="w-8 h-8 rounded-lg bg-brand flex items-center justify-center">
          <ShoppingCart size={16} className="text-white" />
        </div>
        <span className="font-semibold text-text-primary tracking-tight">NovaPOS</span>
      </div>

      {/* Store badge */}
      <div className="px-4 py-3 border-b border-surface-border">
        <p className="text-xs text-text-muted">Active Store</p>
        <p className="text-sm font-medium text-text-primary truncate">
          {user?.stores?.find(s => s.id === user.storeId)?.name || 'Main Store'}
        </p>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        {visibleNav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? 'bg-brand-subtle text-brand-light'
                  : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
              }`
            }
          >
            <Icon size={17} />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Status & User */}
      <div className="px-4 py-4 border-t border-surface-border space-y-3">
        {/* Online status */}
        <div className="flex items-center justify-between">
          <div className={`flex items-center gap-2 text-xs font-medium ${isOnline ? 'text-success' : 'text-warning'}`}>
            {isOnline ? <Wifi size={13} /> : <WifiOff size={13} />}
            {isOnline ? 'Online' : 'Offline'}
          </div>
          {pendingSync > 0 && (
            <button
              onClick={syncOfflineSales}
              className="text-xs text-warning bg-warning/10 px-2 py-0.5 rounded-full hover:bg-warning/20 transition-colors"
            >
              {pendingSync} pending
            </button>
          )}
        </div>

        {/* User */}
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-sm font-medium text-text-primary truncate">{user?.name}</p>
            <p className="text-xs text-text-muted capitalize">{user?.role?.toLowerCase()}</p>
          </div>
          <button onClick={handleLogout} className="btn-ghost btn-icon text-text-muted hover:text-danger" title="Logout">
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-surface">
      {/* Desktop sidebar */}
      <div className="hidden md:flex flex-shrink-0">
        <Sidebar />
      </div>

      {/* Mobile sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="w-60 flex-shrink-0">
            <Sidebar />
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile topbar */}
        <div className="md:hidden flex items-center justify-between px-4 py-3 border-b border-surface-border bg-surface-card">
          <button onClick={() => setSidebarOpen(true)} className="btn-ghost btn-icon">
            <Menu size={20} />
          </button>
          <span className="font-semibold">NovaPOS</span>
          <div className={isOnline ? 'text-success' : 'text-warning'}>
            {isOnline ? <Wifi size={18} /> : <WifiOff size={18} />}
          </div>
        </div>

        <main className="flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
