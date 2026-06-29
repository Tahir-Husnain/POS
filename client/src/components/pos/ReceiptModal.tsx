import React, { useRef } from 'react';
import { X, Printer, Download } from 'lucide-react';
import { Sale } from '../../types';
import { formatCurrency, formatDate } from '../../utils/format';
import { useAuthStore } from '../../store/authStore';

interface ReceiptModalProps {
  sale: Sale;
  onClose: () => void;
}

const ReceiptModal: React.FC<ReceiptModalProps> = ({ sale, onClose }) => {
  const { user } = useAuthStore();
  const receiptRef = useRef<HTMLDivElement>(null);

  const handlePrint = () => window.print();

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-sm animate-fade-in">
        {/* Actions */}
        <div className="flex items-center justify-between p-4 border-b border-surface-border print:hidden">
          <h2 className="font-semibold">Receipt</h2>
          <div className="flex gap-2">
            <button onClick={handlePrint} className="btn-secondary btn-sm gap-1.5">
              <Printer size={14} /> Print
            </button>
            <button onClick={onClose} className="btn-ghost btn-icon">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Receipt body */}
        <div id="receipt" ref={receiptRef} className="p-5 font-mono text-sm">
          {/* Header */}
          <div className="text-center mb-4">
            <p className="text-base font-bold text-text-primary">
              {user?.stores?.find(s => s.id === user.storeId)?.name || 'NovaPOS'}
            </p>
            <p className="text-xs text-text-muted mt-0.5">Point of Sale Receipt</p>
          </div>

          <div className="border-t border-dashed border-surface-border my-3" />

          {/* Meta */}
          <div className="space-y-1 text-xs text-text-secondary mb-3">
            <div className="flex justify-between">
              <span>Invoice</span>
              <span className="font-semibold">{sale.invoiceNumber}</span>
            </div>
            <div className="flex justify-between">
              <span>Date</span>
              <span>{formatDate(sale.createdAt, 'long')}</span>
            </div>
            <div className="flex justify-between">
              <span>Cashier</span>
              <span>{sale.cashier?.name}</span>
            </div>
            {sale.customer && (
              <div className="flex justify-between">
                <span>Customer</span>
                <span>{sale.customer.name}</span>
              </div>
            )}
          </div>

          <div className="border-t border-dashed border-surface-border my-3" />

          {/* Items */}
          <div className="space-y-2 mb-3">
            {sale.items.map((item, i) => (
              <div key={i}>
                <div className="flex justify-between text-text-primary">
                  <span className="flex-1 truncate">{item.name}</span>
                  <span className="pos-amount ml-2">{formatCurrency(item.total)}</span>
                </div>
                <div className="text-xs text-text-muted">
                  {item.quantity} × {formatCurrency(item.price)}
                  {item.discount > 0 && ` − ${formatCurrency(item.discount)} disc`}
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-dashed border-surface-border my-3" />

          {/* Totals */}
          <div className="space-y-1 text-xs">
            <div className="flex justify-between text-text-secondary">
              <span>Subtotal</span>
              <span className="pos-amount">{formatCurrency(sale.subtotal)}</span>
            </div>
            {sale.taxAmount > 0 && (
              <div className="flex justify-between text-text-secondary">
                <span>Tax</span>
                <span className="pos-amount">{formatCurrency(sale.taxAmount)}</span>
              </div>
            )}
            {sale.discountAmount > 0 && (
              <div className="flex justify-between text-success">
                <span>Discount</span>
                <span className="pos-amount">-{formatCurrency(sale.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-text-primary pt-1 border-t border-surface-border mt-1">
              <span>TOTAL</span>
              <span className="pos-amount">{formatCurrency(sale.total)}</span>
            </div>
          </div>

          <div className="border-t border-dashed border-surface-border my-3" />

          {/* Payments */}
          <div className="space-y-1 text-xs">
            {sale.payments.map((p, i) => (
              <div key={i} className="flex justify-between text-text-secondary">
                <span>{p.method.replace('_', ' ')}</span>
                <span className="pos-amount">{formatCurrency(p.amount)}</span>
              </div>
            ))}
            {sale.changeAmount > 0 && (
              <div className="flex justify-between text-warning font-medium">
                <span>Change</span>
                <span className="pos-amount">{formatCurrency(sale.changeAmount)}</span>
              </div>
            )}
          </div>

          <div className="border-t border-dashed border-surface-border my-3" />

          <p className="text-center text-xs text-text-muted">Thank you for your purchase!</p>
          <p className="text-center text-xs text-text-muted mt-1">Powered by NovaPOS</p>
        </div>

        <div className="p-4 border-t border-surface-border print:hidden">
          <button onClick={onClose} className="btn-secondary w-full">
            New Sale
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReceiptModal;
