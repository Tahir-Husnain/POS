import React from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { cn, formatCurrency, pct } from '../../utils/format';

// ─── Stat Card ────────────────────────────────────────────────────────────────
interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  growth?: number;
  icon?: React.ReactNode;
  color?: 'brand' | 'success' | 'warning' | 'danger';
}

export const StatCard: React.FC<StatCardProps> = ({ title, value, subtitle, growth, icon, color = 'brand' }) => {
  const colorMap = {
    brand: 'text-brand-light bg-brand-subtle',
    success: 'text-success bg-success/10',
    warning: 'text-warning bg-warning/10',
    danger: 'text-danger bg-danger/10',
  };

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between mb-3">
        <p className="text-sm text-text-secondary">{title}</p>
        {icon && (
          <div className={cn('p-2 rounded-lg', colorMap[color])}>
            {icon}
          </div>
        )}
      </div>
      <p className="text-2xl font-bold text-text-primary pos-amount">{value}</p>
      {(subtitle || growth !== undefined) && (
        <div className="flex items-center gap-2 mt-2">
          {growth !== undefined && (
            <span className={cn('flex items-center gap-0.5 text-xs font-medium', growth >= 0 ? 'text-success' : 'text-danger')}>
              {growth >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
              {pct(Math.abs(growth))}
            </span>
          )}
          {subtitle && <span className="text-xs text-text-muted">{subtitle}</span>}
        </div>
      )}
    </div>
  );
};

// ─── Badge ────────────────────────────────────────────────────────────────────
type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info';

export const Badge: React.FC<{ variant?: BadgeVariant; children: React.ReactNode }> = ({
  variant = 'default', children
}) => {
  const variants: Record<BadgeVariant, string> = {
    default: 'bg-surface text-text-secondary',
    success: 'bg-success/15 text-success',
    warning: 'bg-warning/15 text-warning',
    danger: 'bg-danger/15 text-danger',
    info: 'bg-brand-subtle text-brand-light',
  };
  return <span className={cn('badge', variants[variant])}>{children}</span>;
};

// ─── Modal wrapper ────────────────────────────────────────────────────────────
export const Modal: React.FC<{
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
}> = ({ title, onClose, children, footer, size = 'md' }) => {
  const sizes = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-2xl' };
  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className={cn('card w-full animate-fade-in', sizes[size])}>
        <div className="flex items-center justify-between p-5 border-b border-surface-border">
          <h2 className="font-semibold text-text-primary">{title}</h2>
          <button onClick={onClose} className="btn-ghost btn-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <div className="p-5 overflow-y-auto max-h-[70vh]">{children}</div>
        {footer && <div className="p-5 border-t border-surface-border">{footer}</div>}
      </div>
    </div>
  );
};

// ─── Table ────────────────────────────────────────────────────────────────────
export const Table: React.FC<{
  headers: string[];
  children: React.ReactNode;
  emptyMessage?: string;
  isEmpty?: boolean;
}> = ({ headers, children, emptyMessage = 'No data', isEmpty }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-surface-border">
          {headers.map(h => (
            <th key={h} className="text-left text-xs font-medium text-text-secondary px-4 py-3">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {isEmpty ? (
          <tr><td colSpan={headers.length} className="text-center text-text-muted py-12">{emptyMessage}</td></tr>
        ) : children}
      </tbody>
    </table>
  </div>
);

// ─── Spinner ──────────────────────────────────────────────────────────────────
export const Spinner: React.FC<{ size?: 'sm' | 'md' | 'lg' }> = ({ size = 'md' }) => {
  const sizes = { sm: 'w-4 h-4', md: 'w-8 h-8', lg: 'w-12 h-12' };
  return (
    <div className={cn('border-2 border-surface-border border-t-brand rounded-full animate-spin', sizes[size])} />
  );
};

// ─── Empty state ──────────────────────────────────────────────────────────────
export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center py-16 text-center">
    <div className="text-text-muted opacity-30 mb-4">{icon}</div>
    <p className="font-medium text-text-primary mb-1">{title}</p>
    {description && <p className="text-sm text-text-muted mb-4">{description}</p>}
    {action}
  </div>
);

// ─── Pagination ───────────────────────────────────────────────────────────────
export const Pagination: React.FC<{
  page: number;
  totalPages: number;
  onPage: (p: number) => void;
}> = ({ page, totalPages, onPage }) => (
  <div className="flex items-center justify-between px-4 py-3 border-t border-surface-border">
    <p className="text-xs text-text-muted">Page {page} of {totalPages}</p>
    <div className="flex gap-2">
      <button
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
        className="btn-secondary btn-sm disabled:opacity-40"
      >
        Previous
      </button>
      <button
        disabled={page >= totalPages}
        onClick={() => onPage(page + 1)}
        className="btn-secondary btn-sm disabled:opacity-40"
      >
        Next
      </button>
    </div>
  </div>
);
