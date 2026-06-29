import React, { useState } from 'react';
import { Search, Eye, RotateCcw, Calendar } from 'lucide-react';
import { useSales, useSale } from '../hooks/useApi';
import { Sale } from '../types';
import { formatCurrency, formatDate } from '../utils/format';
import { Table, Badge, Pagination, Spinner, Modal, EmptyState } from '../components/ui';
import api from '../services/api';
import toast from 'react-hot-toast';
import { useQueryClient } from '@tanstack/react-query';

const SalesHistoryPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [viewSaleId, setViewSaleId] = useState<string | null>(null);

  const { data, isLoading } = useSales({
    page, search: search || undefined,
    startDate: startDate || undefined, endDate: endDate || undefined,
  });

  const sales: Sale[] = data?.data || [];
  const pagination = data?.pagination;

  const statusVariant = (status: string) => {
    if (status === 'COMPLETED') return 'success';
    if (status === 'REFUNDED') return 'danger';
    if (status === 'PARTIAL_REFUND') return 'warning';
    return 'default';
  };

  return (
    <div className="p-6 space-y-5">
      <div>
        <h1 className="text-xl font-bold text-text-primary">Sales History</h1>
        <p className="text-sm text-text-secondary mt-0.5">{pagination?.total || 0} total transactions</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input className="input pl-9" placeholder="Search invoice or customer..." value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <input type="date" className="input w-40" value={startDate}
          onChange={e => { setStartDate(e.target.value); setPage(1); }} />
        <input type="date" className="input w-40" value={endDate}
          onChange={e => { setEndDate(e.target.value); setPage(1); }} />
        {(startDate || endDate || search) && (
          <button className="btn-secondary btn-sm" onClick={() => { setSearch(''); setStartDate(''); setEndDate(''); setPage(1); }}>
            Clear
          </button>
        )}
      </div>

      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-16"><Spinner /></div>
        ) : (
          <>
            <Table
              headers={['Invoice', 'Date', 'Cashier', 'Customer', 'Items', 'Total', 'Status', '']}
              isEmpty={sales.length === 0}
              emptyMessage="No sales found"
            >
              {sales.map(sale => (
                <tr key={sale.id} className="border-b border-surface-border hover:bg-surface/50 transition-colors">
                  <td className="px-4 py-3">
                    <span className="font-mono text-sm text-brand-light">{sale.invoiceNumber}</span>
                  </td>
                  <td className="px-4 py-3 text-sm text-text-secondary whitespace-nowrap">
                    {formatDate(sale.createdAt, 'long')}
                  </td>
                  <td className="px-4 py-3 text-sm text-text-primary">{(sale as any).cashier?.name}</td>
                  <td className="px-4 py-3 text-sm text-text-secondary">
                    {(sale as any).customer?.name || <span className="text-text-muted">Walk-in</span>}
                  </td>
                  <td className="px-4 py-3 text-sm text-text-secondary">
                    {(sale as any)._count?.items ?? '—'}
                  </td>
                  <td className="px-4 py-3 font-semibold pos-amount">{formatCurrency(sale.total)}</td>
                  <td className="px-4 py-3">
                    <Badge variant={statusVariant(sale.status)}>
                      {sale.status.replace('_', ' ').toLowerCase()}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => setViewSaleId(sale.id)}
                      className="btn-ghost btn-icon btn-sm text-text-muted hover:text-brand-light"
                    >
                      <Eye size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </Table>

            {pagination && pagination.totalPages > 1 && (
              <Pagination page={page} totalPages={pagination.totalPages} onPage={setPage} />
            )}
          </>
        )}
      </div>

      {viewSaleId && (
        <SaleDetailModal saleId={viewSaleId} onClose={() => setViewSaleId(null)} />
      )}
    </div>
  );
};

// ─── Sale Detail Modal ────────────────────────────────────────────────────────
const SaleDetailModal: React.FC<{ saleId: string; onClose: () => void }> = ({ saleId, onClose }) => {
  const { data: sale, isLoading } = useSale(saleId);
  const qc = useQueryClient();
  const [refunding, setRefunding] = useState(false);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');

  const handleRefund = async () => {
    if (!sale || !refundAmount) return;
    try {
      await api.post(`/sales/${saleId}/refund`, {
        amount: parseFloat(refundAmount),
        reason: refundReason,
      });
      qc.invalidateQueries({ queryKey: ['sales'] });
      qc.invalidateQueries({ queryKey: ['sales', saleId] });
      toast.success('Refund processed');
      setRefunding(false);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Refund failed');
    }
  };

  return (
    <Modal
      title={sale ? `Invoice ${sale.invoiceNumber}` : 'Loading...'}
      onClose={onClose}
      size="lg"
      footer={
        sale && sale.status === 'COMPLETED' ? (
          refunding ? (
            <div className="space-y-3">
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="label">Refund Amount</label>
                  <input className="input" type="number" min="0" max={sale.total}
                    step="0.01" value={refundAmount} onChange={e => setRefundAmount(e.target.value)}
                    placeholder={`Max: ${formatCurrency(sale.total)}`} />
                </div>
                <div className="flex-1">
                  <label className="label">Reason</label>
                  <input className="input" value={refundReason} onChange={e => setRefundReason(e.target.value)}
                    placeholder="Optional reason" />
                </div>
              </div>
              <div className="flex gap-2">
                <button className="btn-secondary flex-1" onClick={() => setRefunding(false)}>Cancel</button>
                <button className="btn-danger flex-1" onClick={handleRefund} disabled={!refundAmount}>
                  Process Refund
                </button>
              </div>
            </div>
          ) : (
            <button className="btn-secondary gap-2" onClick={() => setRefunding(true)}>
              <RotateCcw size={14} /> Issue Refund
            </button>
          )
        ) : null
      }
    >
      {isLoading ? (
        <div className="flex justify-center py-8"><Spinner /></div>
      ) : sale ? (
        <div className="space-y-4">
          {/* Info grid */}
          <div className="grid grid-cols-2 gap-3 text-sm">
            {[
              ['Date', formatDate(sale.createdAt, 'long')],
              ['Cashier', sale.cashier?.name],
              ['Customer', sale.customer?.name || 'Walk-in'],
              ['Status', sale.status],
            ].map(([label, value]) => (
              <div key={label} className="bg-surface rounded-lg p-3">
                <p className="text-xs text-text-muted mb-1">{label}</p>
                <p className="font-medium text-text-primary">{value}</p>
              </div>
            ))}
          </div>

          {/* Items */}
          <div>
            <p className="text-xs font-medium text-text-secondary mb-2">Items</p>
            <div className="divide-y divide-surface-border border border-surface-border rounded-lg overflow-hidden">
              {sale.items.map((item, i) => (
                <div key={i} className="flex items-center justify-between px-4 py-2.5 bg-surface/50">
                  <div>
                    <p className="text-sm font-medium text-text-primary">{item.name}</p>
                    <p className="text-xs text-text-muted">{item.quantity} × {formatCurrency(item.price)}</p>
                  </div>
                  <p className="font-semibold pos-amount">{formatCurrency(item.total)}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Totals */}
          <div className="bg-surface rounded-lg p-4 space-y-2 text-sm">
            <div className="flex justify-between text-text-secondary">
              <span>Subtotal</span><span className="pos-amount">{formatCurrency(sale.subtotal)}</span>
            </div>
            {sale.taxAmount > 0 && (
              <div className="flex justify-between text-text-secondary">
                <span>Tax</span><span className="pos-amount">{formatCurrency(sale.taxAmount)}</span>
              </div>
            )}
            {sale.discountAmount > 0 && (
              <div className="flex justify-between text-success">
                <span>Discount</span><span className="pos-amount">-{formatCurrency(sale.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-text-primary pt-2 border-t border-surface-border">
              <span>Total</span><span className="pos-amount">{formatCurrency(sale.total)}</span>
            </div>
            {sale.changeAmount > 0 && (
              <div className="flex justify-between text-warning">
                <span>Change Given</span><span className="pos-amount">{formatCurrency(sale.changeAmount)}</span>
              </div>
            )}
          </div>

          {/* Payments */}
          <div>
            <p className="text-xs font-medium text-text-secondary mb-2">Payments</p>
            <div className="space-y-1">
              {sale.payments.map((p, i) => (
                <div key={i} className="flex justify-between text-sm">
                  <span className="text-text-secondary capitalize">{p.method.replace('_', ' ').toLowerCase()}</span>
                  <span className="font-medium pos-amount">{formatCurrency(p.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </Modal>
  );
};

export default SalesHistoryPage;
