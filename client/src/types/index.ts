export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'CASHIER';
export type PaymentMethod = 'CASH' | 'CARD' | 'DIGITAL_WALLET' | 'CREDIT';
export type SaleStatus = 'COMPLETED' | 'REFUNDED' | 'PARTIAL_REFUND' | 'VOIDED';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  organizationId: string;
  storeId: string;
  stores: { id: string; name: string; isPrimary: boolean }[];
}

export interface Store {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  taxRate: number;
  currency: string;
  receiptFooter?: string;
}

export interface Category {
  id: string;
  name: string;
  color?: string;
  icon?: string;
  sortOrder: number;
  _count?: { products: number };
}

export interface Product {
  id: string;
  name: string;
  description?: string;
  sku?: string;
  barcode?: string;
  price: number;
  costPrice?: number;
  taxRate: number;
  stock: number;
  lowStockAlert: number;
  unit: string;
  imageUrl?: string;
  isActive: boolean;
  trackInventory: boolean;
  categoryId?: string;
  category?: { id: string; name: string; color?: string };
}

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  points: number;
  credit: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
  price: number;       // Unit price (can be overridden)
  discount: number;    // Per-item discount
  taxRate: number;
  get total(): number;
}

export interface Sale {
  id: string;
  invoiceNumber: string;
  subtotal: number;
  discountAmount: number;
  discountType?: string;
  taxAmount: number;
  total: number;
  amountPaid: number;
  changeAmount: number;
  status: SaleStatus;
  notes?: string;
  createdAt: string;
  cashier: { name: string };
  customer?: { name: string; phone?: string };
  items: SaleItem[];
  payments: Payment[];
}

export interface SaleItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  discount: number;
  taxAmount: number;
  total: number;
}

export interface Payment {
  method: PaymentMethod;
  amount: number;
  reference?: string;
}

export interface DashboardStats {
  today: { revenue: number; transactions: number; growth: number };
  month: { revenue: number; transactions: number };
  totalTransactions: number;
  topProducts: { productId: string; name: string; _sum: { quantity: number; total: number } }[];
  lowStockProducts: { id: string; name: string; stock: number; lowStockAlert: number }[];
  recentSales: Sale[];
  hourlySales: { hour: number; total: number; count: number }[];
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

// Offline sale stored in IndexedDB
export interface OfflineSale {
  offlineId: string;
  items: { productId: string; quantity: number; price: number; discount: number; taxRate: number }[];
  customerId?: string;
  discountAmount: number;
  discountType?: string;
  payments: { method: string; amount: number; reference?: string }[];
  notes?: string;
  createdAt: string;
  synced: boolean;
}
