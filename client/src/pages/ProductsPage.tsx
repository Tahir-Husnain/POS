import React, { useState } from 'react';
import { Plus, Search, Edit2, Trash2, Package, Filter } from 'lucide-react';
import {
  useProducts, useCategories, useCreateProduct, useUpdateProduct, useDeleteProduct
} from '../hooks/useApi';
import { Product, Category } from '../types';
import { formatCurrency } from '../utils/format';
import { Table, Badge, EmptyState, Pagination, Spinner, Modal } from '../components/ui';

const ProductsPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const { data, isLoading } = useProducts({ search: search || undefined, categoryId: categoryFilter || undefined, page });
  const { data: categories = [] } = useCategories();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();

  const products: Product[] = data?.data || [];
  const pagination = data?.pagination;

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-text-primary">Products</h1>
          <p className="text-sm text-text-secondary mt-0.5">{pagination?.total || 0} total products</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary gap-2">
          <Plus size={16} /> Add Product
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input className="input pl-9" placeholder="Search products..." value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <select className="input w-48" value={categoryFilter}
          onChange={e => { setCategoryFilter(e.target.value); setPage(1); }}>
          <option value="">All Categories</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-16"><Spinner /></div>
        ) : (
          <>
            <Table
              headers={['Product', 'Category', 'Price', 'Stock', 'Status', 'Actions']}
              isEmpty={products.length === 0}
              emptyMessage="No products found"
            >
              {products.map(product => (
                <tr key={product.id} className="border-b border-surface-border hover:bg-surface/50 transition-colors">
                  <td className="px-4 py-3">
                    <div>
                      <p className="font-medium text-text-primary">{product.name}</p>
                      <p className="text-xs text-text-muted mt-0.5">
                        {product.sku && `SKU: ${product.sku}`}
                        {product.barcode && ` · ${product.barcode}`}
                      </p>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {product.category ? (
                      <span className="badge text-xs" style={{
                        backgroundColor: `${product.category.color}20`,
                        color: product.category.color || '#6366f1'
                      }}>
                        {product.category.name}
                      </span>
                    ) : <span className="text-text-muted text-xs">—</span>}
                  </td>
                  <td className="px-4 py-3 pos-amount font-semibold">{formatCurrency(product.price)}</td>
                  <td className="px-4 py-3">
                    <span className={`text-sm font-medium ${
                      product.stock === 0 ? 'text-danger' :
                      product.stock <= product.lowStockAlert ? 'text-warning' : 'text-text-primary'
                    }`}>
                      {product.trackInventory ? product.stock : '∞'}
                    </span>
                    {product.trackInventory && product.stock <= product.lowStockAlert && product.stock > 0 && (
                      <span className="text-xs text-warning ml-1">low</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={product.isActive ? 'success' : 'default'}>
                      {product.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <button onClick={() => setEditProduct(product)} className="btn-ghost btn-icon btn-sm text-text-muted hover:text-brand-light">
                        <Edit2 size={14} />
                      </button>
                      <button onClick={() => setDeleteConfirm(product.id)} className="btn-ghost btn-icon btn-sm text-text-muted hover:text-danger">
                        <Trash2 size={14} />
                      </button>
                    </div>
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

      {/* Create/Edit Modal */}
      {(showCreate || editProduct) && (
        <ProductFormModal
          product={editProduct}
          categories={categories}
          onClose={() => { setShowCreate(false); setEditProduct(null); }}
          onSave={async (data) => {
            if (editProduct) {
              await updateProduct.mutateAsync({ id: editProduct.id, data });
            } else {
              await createProduct.mutateAsync(data);
            }
            setShowCreate(false);
            setEditProduct(null);
          }}
          loading={createProduct.isPending || updateProduct.isPending}
        />
      )}

      {/* Delete confirm */}
      {deleteConfirm && (
        <Modal
          title="Delete Product"
          onClose={() => setDeleteConfirm(null)}
          footer={
            <div className="flex gap-3">
              <button className="btn-secondary flex-1" onClick={() => setDeleteConfirm(null)}>Cancel</button>
              <button
                className="btn-danger flex-1"
                onClick={async () => {
                  await deleteProduct.mutateAsync(deleteConfirm);
                  setDeleteConfirm(null);
                }}
              >
                Delete
              </button>
            </div>
          }
        >
          <p className="text-text-secondary text-sm">Are you sure you want to delete this product? This action cannot be undone.</p>
        </Modal>
      )}
    </div>
  );
};

// ─── Product Form Modal ───────────────────────────────────────────────────────
const ProductFormModal: React.FC<{
  product: Product | null;
  categories: Category[];
  onClose: () => void;
  onSave: (data: Partial<Product>) => Promise<void>;
  loading: boolean;
}> = ({ product, categories, onClose, onSave, loading }) => {
  const [form, setForm] = useState<Partial<Product>>(product || {
    name: '', price: 0, costPrice: 0, taxRate: 0, stock: 0, lowStockAlert: 10,
    unit: 'pcs', trackInventory: true, isActive: true,
  });

  const set = (key: keyof Product, value: any) => setForm(f => ({ ...f, [key]: value }));

  return (
    <Modal
      title={product ? 'Edit Product' : 'Add Product'}
      onClose={onClose}
      size="lg"
      footer={
        <div className="flex gap-3">
          <button className="btn-secondary flex-1" onClick={onClose}>Cancel</button>
          <button className="btn-primary flex-1" onClick={() => onSave(form)} disabled={loading}>
            {loading ? 'Saving...' : product ? 'Update Product' : 'Create Product'}
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <label className="label">Product Name *</label>
          <input className="input" placeholder="e.g. Coca Cola 330ml" value={form.name || ''}
            onChange={e => set('name', e.target.value)} />
        </div>

        <div>
          <label className="label">Category</label>
          <select className="input" value={form.categoryId || ''}
            onChange={e => set('categoryId', e.target.value || undefined)}>
            <option value="">No Category</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>

        <div>
          <label className="label">Unit</label>
          <select className="input" value={form.unit || 'pcs'} onChange={e => set('unit', e.target.value)}>
            {['pcs', 'kg', 'g', 'l', 'ml', 'box', 'pack', 'dozen'].map(u => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="label">Selling Price *</label>
          <input className="input" type="number" min="0" step="0.01" value={form.price || ''}
            onChange={e => set('price', parseFloat(e.target.value))} />
        </div>

        <div>
          <label className="label">Cost Price</label>
          <input className="input" type="number" min="0" step="0.01" value={form.costPrice || ''}
            onChange={e => set('costPrice', parseFloat(e.target.value))} />
        </div>

        <div>
          <label className="label">Tax Rate (%)</label>
          <input className="input" type="number" min="0" max="100" step="0.1" value={form.taxRate || 0}
            onChange={e => set('taxRate', parseFloat(e.target.value))} />
        </div>

        <div>
          <label className="label">SKU</label>
          <input className="input" placeholder="Optional" value={form.sku || ''}
            onChange={e => set('sku', e.target.value || undefined)} />
        </div>

        <div>
          <label className="label">Barcode</label>
          <input className="input" placeholder="EAN/UPC" value={form.barcode || ''}
            onChange={e => set('barcode', e.target.value || undefined)} />
        </div>

        <div className="col-span-2 border-t border-surface-border pt-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" className="rounded" checked={!!form.trackInventory}
              onChange={e => set('trackInventory', e.target.checked)} />
            <span className="text-sm text-text-secondary">Track inventory</span>
          </label>
        </div>

        {form.trackInventory && (
          <>
            <div>
              <label className="label">Current Stock</label>
              <input className="input" type="number" min="0" value={form.stock || 0}
                onChange={e => set('stock', parseInt(e.target.value))} />
            </div>
            <div>
              <label className="label">Low Stock Alert</label>
              <input className="input" type="number" min="0" value={form.lowStockAlert || 10}
                onChange={e => set('lowStockAlert', parseInt(e.target.value))} />
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};

export default ProductsPage;
