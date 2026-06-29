import React, { useState } from 'react';
import { Plus, Package, Truck, ClipboardList } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { formatDate } from '../utils/format';
import { Table, Badge, Spinner, Modal, Pagination } from '../components/ui';
import toast from 'react-hot-toast';

type Tab = 'logs' | 'suppliers' | 'purchase';

const InventoryPage: React.FC = () => {
  const [tab, setTab] = useState<Tab>('logs');
  const [page, setPage] = useState(1);
  const [showNewSupplier, setShowNewSupplier] = useState(false);

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-text-primary">Inventory</h1>
          <p className="text-sm text-text-secondary mt-0.5">Stock management and purchase records</p>
        </div>
        {tab === 'suppliers' && (
          <button onClick={() => setShowNewSupplier(true)} className="btn-primary gap-2">
            <Plus size={16} /> Add Supplier
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-surface-card rounded-xl p-1 w-fit border border-surface-border">
        {([
          { key: 'logs', label: 'Activity Log', icon: <ClipboardList size={14} /> },
          { key: 'suppliers', label: 'Suppliers', icon: <Truck size={14} /> },
          { key: 'purchase', label: 'New Purchase', icon: <Plus size={14} /> },
        ] as { key: Tab; label: string; icon: React.ReactNode }[]).map(({ key, label, icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              tab === key ? 'bg-brand text-white' : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {icon}{label}
          </button>
        ))}
      </div>

      {tab === 'logs' && <InventoryLogs page={page} onPage={setPage} />}
      {tab === 'suppliers' && <SupplierList showNew={showNewSupplier} onCloseNew={() => setShowNewSupplier(false)} />}
      {tab === 'purchase' && <NewPurchaseForm onSuccess={() => setTab('logs')} />}
    </div>
  );
};

// ─── Inventory Logs ───────────────────────────────────────────────────────────
const InventoryLogs: React.FC<{ page: number; onPage: (p: number) => void }> = ({ page, onPage }) => {
  const { data, isLoading } = useQuery({
    queryKey: ['inventory-logs', page],
    queryFn: async () => {
      const res = await api.get('/inventory/logs', { params: { page, limit: 30 } });
      return res.data;
    },
  });

  const logs = data?.data || [];
  const pagination = data?.pagination;

  const actionVariant = (action: string) => {
    if (action === 'SALE') return 'danger';
    if (action === 'PURCHASE') return 'success';
    if (action === 'RETURN') return 'warning';
    return 'default';
  };

  return (
    <div className="card overflow-hidden">
      {isLoading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : (
        <>
          <Table
            headers={['Product', 'Action', 'Change', 'Before', 'After', 'Date', 'Notes']}
            isEmpty={logs.length === 0}
            emptyMessage="No inventory activity"
          >
            {logs.map((log: any) => (
              <tr key={log.id} className="border-b border-surface-border hover:bg-surface/50">
                <td className="px-4 py-3">
                  <p className="text-sm font-medium text-text-primary">{log.product?.name}</p>
                  {log.product?.sku && <p className="text-xs text-text-muted">{log.product.sku}</p>}
                </td>
                <td className="px-4 py-3">
                  <Badge variant={actionVariant(log.action)}>
                    {log.action.toLowerCase()}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <span className={`text-sm font-semibold ${log.quantity > 0 ? 'text-success' : 'text-danger'}`}>
                    {log.quantity > 0 ? '+' : ''}{log.quantity}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm text-text-secondary">{log.balanceBefore}</td>
                <td className="px-4 py-3 text-sm font-medium text-text-primary">{log.balanceAfter}</td>
                <td className="px-4 py-3 text-xs text-text-muted whitespace-nowrap">
                  {formatDate(log.createdAt, 'long')}
                </td>
                <td className="px-4 py-3 text-xs text-text-muted">{log.notes || '—'}</td>
              </tr>
            ))}
          </Table>
          {pagination && pagination.totalPages > 1 && (
            <Pagination page={page} totalPages={pagination.totalPages} onPage={onPage} />
          )}
        </>
      )}
    </div>
  );
};

// ─── Supplier List ─────────────────────────────────────────────────────────────
const SupplierList: React.FC<{ showNew: boolean; onCloseNew: () => void }> = ({ showNew, onCloseNew }) => {
  const qc = useQueryClient();
  const { data: suppliers = [], isLoading } = useQuery({
    queryKey: ['suppliers'],
    queryFn: async () => (await api.get('/inventory/suppliers')).data.data,
  });

  const [form, setForm] = useState({ name: '', email: '', phone: '', address: '' });
  const createSupplier = useMutation({
    mutationFn: (data: any) => api.post('/inventory/suppliers', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['suppliers'] });
      toast.success('Supplier added');
      onCloseNew();
    },
  });

  return (
    <>
      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-16"><Spinner /></div>
        ) : (
          <Table
            headers={['Name', 'Email', 'Phone', 'Address']}
            isEmpty={suppliers.length === 0}
            emptyMessage="No suppliers added yet"
          >
            {suppliers.map((s: any) => (
              <tr key={s.id} className="border-b border-surface-border hover:bg-surface/50">
                <td className="px-4 py-3 font-medium text-text-primary">{s.name}</td>
                <td className="px-4 py-3 text-sm text-text-secondary">{s.email || '—'}</td>
                <td className="px-4 py-3 text-sm text-text-secondary">{s.phone || '—'}</td>
                <td className="px-4 py-3 text-sm text-text-secondary">{s.address || '—'}</td>
              </tr>
            ))}
          </Table>
        )}
      </div>

      {showNew && (
        <Modal title="Add Supplier" onClose={onCloseNew}
          footer={
            <div className="flex gap-3">
              <button className="btn-secondary flex-1" onClick={onCloseNew}>Cancel</button>
              <button className="btn-primary flex-1" onClick={() => createSupplier.mutate(form)}
                disabled={!form.name || createSupplier.isPending}>
                {createSupplier.isPending ? 'Saving...' : 'Add Supplier'}
              </button>
            </div>
          }
        >
          <div className="space-y-3">
            {[
              { key: 'name', label: 'Name *', type: 'text', placeholder: 'Supplier Co.' },
              { key: 'email', label: 'Email', type: 'email', placeholder: 'contact@supplier.com' },
              { key: 'phone', label: 'Phone', type: 'text', placeholder: '+1 555 0100' },
              { key: 'address', label: 'Address', type: 'text', placeholder: '123 Street, City' },
            ].map(({ key, label, type, placeholder }) => (
              <div key={key}>
                <label className="label">{label}</label>
                <input className="input" type={type} placeholder={placeholder}
                  value={(form as any)[key]} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))} />
              </div>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
};

// ─── New Purchase Form ────────────────────────────────────────────────────────
const NewPurchaseForm: React.FC<{ onSuccess: () => void }> = ({ onSuccess }) => {
  const qc = useQueryClient();
  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers'],
    queryFn: async () => (await api.get('/inventory/suppliers')).data.data,
  });
  const { data: products = [] } = useQuery({
    queryKey: ['products', {}],
    queryFn: async () => (await api.get('/products?limit=500')).data.data,
  });

  const [form, setForm] = useState({ supplierId: '', referenceNo: '', notes: '' });
  const [items, setItems] = useState([{ productId: '', quantity: 1, costPrice: 0, total: 0 }]);

  const addItem = () => setItems(i => [...i, { productId: '', quantity: 1, costPrice: 0, total: 0 }]);
  const removeItem = (idx: number) => setItems(i => i.filter((_, ii) => ii !== idx));
  const updateItem = (idx: number, key: string, value: any) => {
    setItems(items => items.map((item, i) => {
      if (i !== idx) return item;
      const updated = { ...item, [key]: value };
      updated.total = updated.quantity * updated.costPrice;
      return updated;
    }));
  };

  const createPurchase = useMutation({
    mutationFn: (data: any) => api.post('/inventory/purchases', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['inventory-logs'] });
      toast.success('Purchase recorded & stock updated');
      onSuccess();
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed'),
  });

  const handleSubmit = () => {
    if (!form.supplierId || items.some(i => !i.productId || i.quantity < 1)) {
      toast.error('Fill all required fields');
      return;
    }
    createPurchase.mutate({ ...form, items });
  };

  return (
    <div className="card p-6 space-y-5 max-w-2xl">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Supplier *</label>
          <select className="input" value={form.supplierId}
            onChange={e => setForm(f => ({ ...f, supplierId: e.target.value }))}>
            <option value="">Select supplier</option>
            {suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Reference No.</label>
          <input className="input" placeholder="PO-001" value={form.referenceNo}
            onChange={e => setForm(f => ({ ...f, referenceNo: e.target.value }))} />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-medium text-text-secondary">Items</p>
          <button onClick={addItem} className="btn-secondary btn-sm gap-1"><Plus size={12} /> Add Item</button>
        </div>
        <div className="space-y-2">
          {items.map((item, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2 items-center">
              <select className="input col-span-5" value={item.productId}
                onChange={e => updateItem(idx, 'productId', e.target.value)}>
                <option value="">Select product</option>
                {(products as any[]).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <input type="number" className="input col-span-2" min="1" placeholder="Qty" value={item.quantity}
                onChange={e => updateItem(idx, 'quantity', parseInt(e.target.value))} />
              <input type="number" className="input col-span-3" min="0" step="0.01" placeholder="Cost/unit" value={item.costPrice || ''}
                onChange={e => updateItem(idx, 'costPrice', parseFloat(e.target.value))} />
              <span className="col-span-1 text-xs text-text-muted pos-amount">${item.total.toFixed(2)}</span>
              {items.length > 1 && (
                <button onClick={() => removeItem(idx)} className="col-span-1 btn-ghost btn-icon text-danger btn-sm">✕</button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div>
        <label className="label">Notes</label>
        <input className="input" placeholder="Optional notes" value={form.notes}
          onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
      </div>

      <div className="flex gap-3">
        <button className="btn-primary flex-1" onClick={handleSubmit} disabled={createPurchase.isPending}>
          {createPurchase.isPending ? 'Recording...' : 'Record Purchase & Update Stock'}
        </button>
      </div>
    </div>
  );
};

export default InventoryPage;
