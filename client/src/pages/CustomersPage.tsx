import React, { useState } from 'react';
import { Plus, Search, Users } from 'lucide-react';
import { useCustomers } from '../hooks/useApi';
import { Customer } from '../types';
import { formatCurrency } from '../utils/format';
import { Table, EmptyState, Spinner, Modal } from '../components/ui';
import api from '../services/api';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';

const CustomersPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const { data: customers = [], isLoading } = useCustomers(search || undefined);
  const qc = useQueryClient();

  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '' });
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    if (!form.name) return;
    setCreating(true);
    try {
      await api.post('/customers', form);
      qc.invalidateQueries({ queryKey: ['customers'] });
      toast.success('Customer added');
      setShowCreate(false);
      setForm({ name: '', phone: '', email: '', address: '' });
    } catch {
      toast.error('Failed to create customer');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-text-primary">Customers</h1>
          <p className="text-sm text-text-secondary mt-0.5">{customers.length} customers</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary gap-2">
          <Plus size={16} /> Add Customer
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
        <input className="input pl-9" placeholder="Search by name, phone or email..."
          value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-16"><Spinner /></div>
        ) : customers.length === 0 ? (
          <EmptyState
            icon={<Users size={48} />}
            title="No customers found"
            description={search ? 'Try a different search term' : 'Add your first customer to get started'}
          />
        ) : (
          <Table headers={['Name', 'Phone', 'Email', 'Total Sales', 'Points', 'Credit']}>
            {customers.map((c: any) => (
              <tr key={c.id} className="border-b border-surface-border hover:bg-surface/50">
                <td className="px-4 py-3 font-medium text-text-primary">{c.name}</td>
                <td className="px-4 py-3 text-sm text-text-secondary">{c.phone || '—'}</td>
                <td className="px-4 py-3 text-sm text-text-secondary">{c.email || '—'}</td>
                <td className="px-4 py-3 text-sm text-text-secondary">{c._count?.sales || 0} sales</td>
                <td className="px-4 py-3 text-sm text-text-secondary">{c.points} pts</td>
                <td className="px-4 py-3 text-sm text-text-secondary">{formatCurrency(c.credit)}</td>
              </tr>
            ))}
          </Table>
        )}
      </div>

      {showCreate && (
        <Modal
          title="Add Customer"
          onClose={() => setShowCreate(false)}
          footer={
            <div className="flex gap-3">
              <button className="btn-secondary flex-1" onClick={() => setShowCreate(false)}>Cancel</button>
              <button className="btn-primary flex-1" onClick={handleCreate} disabled={!form.name || creating}>
                {creating ? 'Adding...' : 'Add Customer'}
              </button>
            </div>
          }
        >
          <div className="space-y-3">
            <div>
              <label className="label">Name *</label>
              <input autoFocus className="input" placeholder="Full name" value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div>
              <label className="label">Phone</label>
              <input className="input" placeholder="+1 555 0100" value={form.phone}
                onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
            </div>
            <div>
              <label className="label">Email</label>
              <input className="input" type="email" placeholder="customer@email.com" value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
            </div>
            <div>
              <label className="label">Address</label>
              <input className="input" placeholder="Street, City" value={form.address}
                onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default CustomersPage;
