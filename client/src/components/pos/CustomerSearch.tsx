import React, { useState } from 'react';
import { Search, X, UserPlus } from 'lucide-react';
import { Customer } from '../../types';
import { useCustomers } from '../../hooks/useApi';
import api from '../../services/api';
import toast from 'react-hot-toast';

interface CustomerSearchProps {
  onSelect: (customer: Customer) => void;
  onClose: () => void;
}

const CustomerSearch: React.FC<CustomerSearchProps> = ({ onSelect, onClose }) => {
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', email: '' });
  const [creating, setCreating] = useState(false);

  const { data: customers = [], isLoading } = useCustomers(search || undefined);

  const handleCreate = async () => {
    if (!newCustomer.name.trim()) return;
    setCreating(true);
    try {
      const res = await api.post('/customers', newCustomer);
      onSelect(res.data.data);
      toast.success('Customer added');
    } catch {
      toast.error('Failed to create customer');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-md animate-fade-in">
        <div className="flex items-center justify-between p-4 border-b border-surface-border">
          <h2 className="font-semibold">Select Customer</h2>
          <button onClick={onClose} className="btn-ghost btn-icon"><X size={18} /></button>
        </div>

        {!showCreate ? (
          <>
            <div className="p-4 border-b border-surface-border">
              <div className="relative">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                <input
                  autoFocus
                  className="input pl-9"
                  placeholder="Search by name or phone..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto divide-y divide-surface-border">
              {isLoading ? (
                <p className="text-center text-text-muted text-sm py-6">Searching...</p>
              ) : customers.length === 0 ? (
                <p className="text-center text-text-muted text-sm py-6">No customers found</p>
              ) : (
                customers.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => onSelect(c)}
                    className="w-full text-left px-4 py-3 hover:bg-surface-hover transition-colors"
                  >
                    <p className="text-sm font-medium text-text-primary">{c.name}</p>
                    {c.phone && <p className="text-xs text-text-muted">{c.phone}</p>}
                  </button>
                ))
              )}
            </div>

            <div className="p-4 border-t border-surface-border flex gap-2">
              <button onClick={() => onSelect({ id: '', name: 'Walk-in Customer', phone: '', email: '', points: 0, credit: 0 })} className="btn-secondary flex-1 text-sm">
                Walk-in
              </button>
              <button onClick={() => setShowCreate(true)} className="btn-primary flex-1 text-sm gap-1.5">
                <UserPlus size={14} /> New Customer
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="p-4 space-y-3">
              <div>
                <label className="label">Name *</label>
                <input autoFocus className="input" placeholder="Customer name" value={newCustomer.name}
                  onChange={e => setNewCustomer(c => ({ ...c, name: e.target.value }))} />
              </div>
              <div>
                <label className="label">Phone</label>
                <input className="input" placeholder="+1 555 0100" value={newCustomer.phone}
                  onChange={e => setNewCustomer(c => ({ ...c, phone: e.target.value }))} />
              </div>
              <div>
                <label className="label">Email</label>
                <input className="input" type="email" placeholder="customer@email.com" value={newCustomer.email}
                  onChange={e => setNewCustomer(c => ({ ...c, email: e.target.value }))} />
              </div>
            </div>
            <div className="p-4 border-t border-surface-border flex gap-2">
              <button onClick={() => setShowCreate(false)} className="btn-secondary flex-1">Back</button>
              <button onClick={handleCreate} disabled={creating || !newCustomer.name} className="btn-primary flex-1">
                {creating ? 'Creating...' : 'Create & Select'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default CustomerSearch;
