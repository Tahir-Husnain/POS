import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Search, Plus, Minus, Trash2, CreditCard, Banknote, Smartphone, X, Printer, Tag, User, ChevronDown } from 'lucide-react';
import { useCartStore } from '../store/cartStore';
import { useProducts, useCategories, useCreateSale, useProductByBarcode } from '../hooks/useApi';
import { Product, Customer, PaymentMethod } from '../types';
import { formatCurrency } from '../utils/format';
import { saveOfflineSale } from '../services/offlineDB';
import { v4 as uuidv4 } from 'uuid';
import toast from 'react-hot-toast';
import ReceiptModal from '../components/pos/ReceiptModal';
import CustomerSearch from '../components/pos/CustomerSearch';

const PAYMENT_METHODS: { method: PaymentMethod; label: string; icon: React.ReactNode }[] = [
  { method: 'CASH', label: 'Cash', icon: <Banknote size={16} /> },
  { method: 'CARD', label: 'Card', icon: <CreditCard size={16} /> },
  { method: 'DIGITAL_WALLET', label: 'Wallet', icon: <Smartphone size={16} /> },
];

const POSPage: React.FC = () => {
  const cart = useCartStore();
  const [search, setSearch] = useState('');
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [amountTendered, setAmountTendered] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [receiptSale, setReceiptSale] = useState<any>(null);
  const [showCustomerSearch, setShowCustomerSearch] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);
  const { data: productsData, isLoading: productsLoading } = useProducts({
    search: search || undefined,
    categoryId: activeCategoryId || undefined,
    page: 1,
  });
  const { data: categories } = useCategories();
  const createSale = useCreateSale();
  const scanBarcode = useProductByBarcode();

  const products: Product[] = productsData?.data || [];

  // Focus search on mount & keyboard shortcut
  useEffect(() => {
    searchRef.current?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'F2') { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === 'F10') { e.preventDefault(); if (cart.items.length > 0) setCheckoutOpen(true); }
      if (e.key === 'Escape') { setCheckoutOpen(false); setSearch(''); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [cart.items.length]);

  const handleBarcodeEnter = useCallback(async (barcode: string) => {
    if (!barcode.trim()) return;
    try {
      const product = await scanBarcode.mutateAsync(barcode);
      cart.addItem(product);
      setSearch('');
      toast.success(`Added: ${product.name}`, { duration: 1500 });
    } catch {
      toast.error('Product not found');
    }
  }, []);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && search.match(/^\d{8,}$/)) {
      handleBarcodeEnter(search);
    }
  };

  const total = cart.total();
  const tendered = parseFloat(amountTendered) || 0;
  const change = Math.max(0, tendered - total);

  const handleCheckout = async () => {
    if (cart.items.length === 0) return;

    const saleData = {
      items: cart.items.map(item => ({
        productId: item.product.id,
        quantity: item.quantity,
        price: item.price,
        discount: item.discount,
        taxRate: item.taxRate,
      })),
      customerId: cart.customer?.id,
      discountAmount: cart.discountAmount,
      discountType: cart.discountType,
      payments: [{ method: paymentMethod, amount: paymentMethod === 'CASH' ? tendered : total }],
      notes: cart.notes,
    };

    if (!navigator.onLine) {
      // Save offline
      const offlineSale = { ...saleData, offlineId: uuidv4(), createdAt: new Date().toISOString(), synced: false };
      await saveOfflineSale(offlineSale);
      toast.success('Sale saved offline — will sync when online', { icon: '📵' });
      cart.clearCart();
      setCheckoutOpen(false);
      setAmountTendered('');
      return;
    }

    try {
      const sale = await createSale.mutateAsync(saleData);
      setReceiptSale(sale);
      cart.clearCart();
      setCheckoutOpen(false);
      setAmountTendered('');
      toast.success(`Sale complete! Change: ${formatCurrency(change)}`);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Sale failed');
    }
  };

  const quickAmounts = [5, 10, 20, 50, 100].map(v => ({
    label: `$${v}`,
    value: String(Math.ceil(total / v) * v)
  }));

  return (
    <div className="flex h-full overflow-hidden">
      {/* ─── Products Panel ─────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 border-r border-surface-border">
        {/* Search bar */}
        <div className="px-4 py-3 border-b border-surface-border bg-surface-card">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              ref={searchRef}
              type="text"
              className="input pl-9 pr-4"
              placeholder="Search products or scan barcode... (F2)"
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={handleSearchKeyDown}
            />
          </div>
        </div>

        {/* Category filters */}
        <div className="flex gap-2 px-4 py-2 overflow-x-auto border-b border-surface-border bg-surface-card flex-shrink-0">
          <button
            onClick={() => setActiveCategoryId(null)}
            className={`flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              !activeCategoryId ? 'bg-brand text-white' : 'bg-surface text-text-secondary hover:bg-surface-hover'
            }`}
          >
            All
          </button>
          {categories?.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategoryId(activeCategoryId === cat.id ? null : cat.id)}
              className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeCategoryId === cat.id ? 'text-white' : 'bg-surface text-text-secondary hover:bg-surface-hover'
              }`}
              style={activeCategoryId === cat.id ? { backgroundColor: cat.color || '#6366f1' } : {}}
            >
              {cat.icon && <span>{cat.icon}</span>}
              {cat.name}
            </button>
          ))}
        </div>

        {/* Product grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {productsLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="card h-28 animate-pulse bg-surface-hover" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-text-muted">
              <Package size={48} className="mb-3 opacity-30" />
              <p>No products found</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onAdd={() => cart.addItem(product)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ─── Cart Panel ──────────────────────────────────────────── */}
      <div className="w-96 flex flex-col bg-surface-card flex-shrink-0">
        {/* Cart header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-surface-border">
          <h2 className="font-semibold text-text-primary">Cart ({cart.items.length})</h2>
          <div className="flex gap-2">
            <button
              onClick={() => setShowCustomerSearch(true)}
              className={`btn-sm flex items-center gap-1.5 ${cart.customer ? 'text-brand-light border border-brand' : 'btn-secondary'}`}
            >
              <User size={13} />
              {cart.customer ? cart.customer.name.split(' ')[0] : 'Customer'}
            </button>
            {cart.items.length > 0 && (
              <button onClick={cart.clearCart} className="btn-sm btn-ghost text-danger">
                <Trash2 size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Cart items */}
        <div className="flex-1 overflow-y-auto">
          {cart.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-text-muted text-sm gap-2">
              <ShoppingCart size={40} className="opacity-20" />
              <p>Cart is empty</p>
              <p className="text-xs">Tap a product or scan barcode</p>
            </div>
          ) : (
            <div className="divide-y divide-surface-border">
              {cart.items.map((item) => (
                <CartItemRow
                  key={item.product.id}
                  item={item}
                  onIncrement={() => cart.updateQuantity(item.product.id, item.quantity + 1)}
                  onDecrement={() => cart.updateQuantity(item.product.id, item.quantity - 1)}
                  onRemove={() => cart.removeItem(item.product.id)}
                  onPriceChange={(price) => cart.updateItemPrice(item.product.id, price)}
                  onDiscountChange={(disc) => cart.updateItemDiscount(item.product.id, disc)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Totals */}
        <div className="border-t border-surface-border p-4 space-y-2">
          <div className="flex justify-between text-sm text-text-secondary">
            <span>Subtotal</span>
            <span className="pos-amount">{formatCurrency(cart.subtotal())}</span>
          </div>
          {cart.taxAmount() > 0 && (
            <div className="flex justify-between text-sm text-text-secondary">
              <span>Tax</span>
              <span className="pos-amount">{formatCurrency(cart.taxAmount())}</span>
            </div>
          )}
          {cart.totalDiscount() > 0 && (
            <div className="flex justify-between text-sm text-success">
              <span>Discount</span>
              <span className="pos-amount">-{formatCurrency(cart.totalDiscount())}</span>
            </div>
          )}
          <div className="flex justify-between text-lg font-bold text-text-primary pt-2 border-t border-surface-border">
            <span>Total</span>
            <span className="pos-amount">{formatCurrency(total)}</span>
          </div>

          <button
            className="btn-success w-full btn-lg mt-3 text-base font-semibold"
            disabled={cart.items.length === 0}
            onClick={() => setCheckoutOpen(true)}
          >
            Checkout (F10)
          </button>
        </div>
      </div>

      {/* ─── Checkout Modal ──────────────────────────────────────── */}
      {checkoutOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md animate-fade-in">
            <div className="flex items-center justify-between p-5 border-b border-surface-border">
              <h2 className="text-lg font-semibold">Payment</h2>
              <button onClick={() => setCheckoutOpen(false)} className="btn-ghost btn-icon">
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Amount due */}
              <div className="bg-surface rounded-xl p-4 text-center">
                <p className="text-text-secondary text-sm mb-1">Amount Due</p>
                <p className="text-4xl font-bold pos-amount text-text-primary">{formatCurrency(total)}</p>
              </div>

              {/* Payment method */}
              <div>
                <p className="label">Payment Method</p>
                <div className="grid grid-cols-3 gap-2">
                  {PAYMENT_METHODS.map(({ method, label, icon }) => (
                    <button
                      key={method}
                      onClick={() => setPaymentMethod(method)}
                      className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all ${
                        paymentMethod === method
                          ? 'border-brand bg-brand-subtle text-brand-light'
                          : 'border-surface-border text-text-secondary hover:border-surface-hover'
                      }`}
                    >
                      {icon}
                      <span className="text-xs font-medium">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Cash tendered */}
              {paymentMethod === 'CASH' && (
                <div>
                  <label className="label">Amount Tendered</label>
                  <input
                    type="number"
                    className="input text-lg font-semibold pos-amount"
                    placeholder="0.00"
                    value={amountTendered}
                    onChange={e => setAmountTendered(e.target.value)}
                    autoFocus
                    min={0}
                    step="0.01"
                  />
                  {/* Quick amounts */}
                  <div className="flex gap-2 mt-2 flex-wrap">
                    <button className="btn-secondary btn-sm" onClick={() => setAmountTendered(String(total.toFixed(2)))}>
                      Exact
                    </button>
                    {quickAmounts.filter((v, i, arr) => arr.findIndex(x => x.value === v.value) === i).map((qa) => (
                      <button key={qa.value} className="btn-secondary btn-sm" onClick={() => setAmountTendered(qa.value)}>
                        {qa.label}
                      </button>
                    ))}
                  </div>

                  {tendered >= total && (
                    <div className="mt-3 bg-success/10 rounded-xl p-3 flex justify-between items-center">
                      <span className="text-sm text-success font-medium">Change</span>
                      <span className="text-xl font-bold text-success pos-amount">{formatCurrency(change)}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="p-5 border-t border-surface-border flex gap-3">
              <button className="btn-secondary flex-1" onClick={() => setCheckoutOpen(false)}>
                Cancel
              </button>
              <button
                className="btn-success flex-1 btn-lg"
                onClick={handleCheckout}
                disabled={paymentMethod === 'CASH' && tendered < total || createSale.isPending}
              >
                {createSale.isPending ? 'Processing...' : 'Complete Sale'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      {receiptSale && (
        <ReceiptModal sale={receiptSale} onClose={() => setReceiptSale(null)} />
      )}

      {/* Customer Search Modal */}
      {showCustomerSearch && (
        <CustomerSearch
          onSelect={(customer) => { cart.setCustomer(customer); setShowCustomerSearch(false); }}
          onClose={() => setShowCustomerSearch(false)}
        />
      )}
    </div>
  );
};

// ─── Sub-components ───────────────────────────────────────────────────────────

const ProductCard: React.FC<{ product: Product; onAdd: () => void }> = ({ product, onAdd }) => {
  const isLowStock = product.trackInventory && product.stock <= product.lowStockAlert;
  const outOfStock = product.trackInventory && product.stock === 0;

  return (
    <button
      onClick={onAdd}
      disabled={outOfStock}
      className={`card p-3 text-left transition-all active:scale-95 hover:border-brand/50 hover:bg-surface-hover ${
        outOfStock ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      {product.category && (
        <div
          className="w-full h-1 rounded-full mb-3 opacity-60"
          style={{ backgroundColor: product.category.color || '#6366f1' }}
        />
      )}
      <p className="text-sm font-medium text-text-primary leading-tight line-clamp-2 mb-2">{product.name}</p>
      <p className="text-base font-bold text-brand-light pos-amount">{formatCurrency(product.price)}</p>
      {product.trackInventory && (
        <p className={`text-xs mt-1 ${isLowStock ? 'text-warning' : 'text-text-muted'}`}>
          {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
        </p>
      )}
    </button>
  );
};

interface CartItemRowProps {
  item: ReturnType<typeof useCartStore.getState>['items'][0];
  onIncrement: () => void;
  onDecrement: () => void;
  onRemove: () => void;
  onPriceChange: (p: number) => void;
  onDiscountChange: (d: number) => void;
}

const CartItemRow: React.FC<CartItemRowProps> = ({
  item, onIncrement, onDecrement, onRemove, onPriceChange, onDiscountChange
}) => {
  const lineTotal = (item.price - item.discount) * item.quantity;

  return (
    <div className="px-4 py-3 hover:bg-surface/50 group">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-text-primary truncate">{item.product.name}</p>
          <div className="flex items-center gap-2 mt-1">
            <input
              type="number"
              value={item.price}
              onChange={e => onPriceChange(parseFloat(e.target.value) || 0)}
              className="w-20 text-xs bg-surface border border-surface-border rounded px-1.5 py-0.5 pos-amount text-text-secondary"
              step="0.01"
              min="0"
            />
            {item.discount > 0 && (
              <span className="text-xs text-success">-{formatCurrency(item.discount)}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button onClick={onDecrement} className="w-6 h-6 rounded bg-surface flex items-center justify-center hover:bg-surface-hover transition-colors">
            <Minus size={12} />
          </button>
          <span className="w-8 text-center text-sm font-semibold pos-amount">{item.quantity}</span>
          <button onClick={onIncrement} className="w-6 h-6 rounded bg-surface flex items-center justify-center hover:bg-surface-hover transition-colors">
            <Plus size={12} />
          </button>
        </div>

        <div className="text-right flex-shrink-0 w-20">
          <p className="text-sm font-semibold pos-amount">{formatCurrency(lineTotal)}</p>
          <button onClick={onRemove} className="text-text-muted hover:text-danger opacity-0 group-hover:opacity-100 transition-all mt-0.5">
            <X size={12} />
          </button>
        </div>
      </div>
    </div>
  );
};

// Fix missing import
const ShoppingCart = ({ size, className }: { size: number; className?: string }) =>
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/>
    <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>
  </svg>;

const Package = ({ size, className }: { size: number; className?: string }) =>
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/>
    <path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>
  </svg>;

export default POSPage;
