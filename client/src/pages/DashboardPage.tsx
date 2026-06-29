import React from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar
} from 'recharts';
import {
  DollarSign, ShoppingCart, TrendingUp, AlertTriangle, Package
} from 'lucide-react';
import { useDashboard } from '../hooks/useApi';
import { StatCard, Badge, Spinner } from '../components/ui';
import { formatCurrency, formatDate } from '../utils/format';

const DashboardPage: React.FC = () => {
  const { data: stats, isLoading } = useDashboard();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!stats) return null;

  // Fill hourly data with zeros for missing hours
  const hourlyData = Array.from({ length: 24 }, (_, h) => {
    const found = stats.hourlySales.find(s => s.hour === h);
    return { hour: `${String(h).padStart(2, '0')}:00`, revenue: found?.total || 0, sales: found?.count || 0 };
  });

  return (
    <div className="p-6 space-y-6 overflow-auto">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-text-primary">Dashboard</h1>
        <p className="text-sm text-text-secondary mt-0.5">{formatDate(new Date(), 'long')}</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Today's Revenue"
          value={formatCurrency(stats.today.revenue)}
          growth={stats.today.growth}
          subtitle="vs yesterday"
          icon={<DollarSign size={18} />}
          color="brand"
        />
        <StatCard
          title="Today's Sales"
          value={stats.today.transactions}
          subtitle="transactions"
          icon={<ShoppingCart size={18} />}
          color="success"
        />
        <StatCard
          title="Monthly Revenue"
          value={formatCurrency(stats.month.revenue)}
          subtitle={`${stats.month.transactions} sales`}
          icon={<TrendingUp size={18} />}
          color="warning"
        />
        <StatCard
          title="Total Sales"
          value={stats.totalTransactions.toLocaleString()}
          subtitle="all time"
          icon={<Package size={18} />}
          color="brand"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Hourly revenue chart */}
        <div className="card p-5 lg:col-span-2">
          <h3 className="text-sm font-semibold text-text-primary mb-4">Today's Revenue by Hour</h3>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={hourlyData}>
              <defs>
                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
              <XAxis
                dataKey="hour"
                tick={{ fontSize: 10, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
                interval={3}
              />
              <YAxis
                tick={{ fontSize: 10, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
                tickFormatter={v => `$${v}`}
              />
              <Tooltip
                contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8, fontSize: 12 }}
                formatter={(v: number) => [formatCurrency(v), 'Revenue']}
              />
              <Area type="monotone" dataKey="revenue" stroke="#6366f1" fill="url(#colorRevenue)" strokeWidth={2} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Top products */}
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-text-primary mb-4">Top Products (Month)</h3>
          <div className="space-y-3">
            {stats.topProducts.length === 0 ? (
              <p className="text-sm text-text-muted text-center py-8">No sales yet</p>
            ) : (
              stats.topProducts.map((product, i) => (
                <div key={product.productId} className="flex items-center gap-3">
                  <span className="text-xs font-bold text-text-muted w-4">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-text-primary truncate">{product.name}</p>
                    <p className="text-xs text-text-muted">{product._sum.quantity} units</p>
                  </div>
                  <span className="text-xs font-semibold text-brand-light pos-amount">
                    {formatCurrency(product._sum.total || 0)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Low stock alerts */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle size={16} className="text-warning" />
            <h3 className="text-sm font-semibold text-text-primary">Low Stock Alerts</h3>
            {stats.lowStockProducts.length > 0 && (
              <span className="badge bg-warning/15 text-warning text-xs ml-auto">
                {stats.lowStockProducts.length} items
              </span>
            )}
          </div>
          {stats.lowStockProducts.length === 0 ? (
            <p className="text-sm text-text-muted text-center py-4">All products well stocked ✓</p>
          ) : (
            <div className="space-y-2">
              {stats.lowStockProducts.map(p => (
                <div key={p.id} className="flex items-center justify-between py-2 border-b border-surface-border last:border-0">
                  <p className="text-sm text-text-primary truncate flex-1">{p.name}</p>
                  <div className="flex items-center gap-2 ml-3">
                    <div className="w-24 h-1.5 bg-surface rounded-full overflow-hidden">
                      <div
                        className="h-full bg-warning rounded-full"
                        style={{ width: `${Math.min(100, (p.stock / p.lowStockAlert) * 100)}%` }}
                      />
                    </div>
                    <span className={`text-xs font-semibold ${p.stock === 0 ? 'text-danger' : 'text-warning'}`}>
                      {p.stock}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent sales */}
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-text-primary mb-4">Recent Sales</h3>
          <div className="space-y-2">
            {stats.recentSales.length === 0 ? (
              <p className="text-sm text-text-muted text-center py-4">No sales yet today</p>
            ) : (
              stats.recentSales.slice(0, 6).map(sale => (
                <div key={sale.id} className="flex items-center justify-between py-2 border-b border-surface-border last:border-0">
                  <div>
                    <p className="text-xs font-medium text-text-primary">{sale.invoiceNumber}</p>
                    <p className="text-xs text-text-muted">{sale.cashier?.name} · {formatDate(sale.createdAt, 'time')}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold pos-amount">{formatCurrency(sale.total)}</p>
                    <Badge variant={sale.status === 'COMPLETED' ? 'success' : sale.status === 'REFUNDED' ? 'danger' : 'warning'}>
                      {sale.status.toLowerCase()}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
