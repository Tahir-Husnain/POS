import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { Product, Category, Customer, Sale, DashboardStats } from '../types';
import toast from 'react-hot-toast';

// ─── Products ─────────────────────────────────────────────────────────────────
export const useProducts = (params?: { search?: string; categoryId?: string; page?: number }) => {
  return useQuery({
    queryKey: ['products', params],
    queryFn: async () => {
      const res = await api.get('/products', { params });
      return res.data;
    },
    staleTime: 30_000,
  });
};

export const useProductByBarcode = () => {
  return useMutation({
    mutationFn: async (barcode: string) => {
      const res = await api.get(`/products/barcode/${barcode}`);
      return res.data.data as Product;
    },
  });
};

export const useCreateProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<Product>) => {
      const res = await api.post('/products', data);
      return res.data.data as Product;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] });
      toast.success('Product created');
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to create product'),
  });
};

export const useUpdateProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Product> }) => {
      const res = await api.put(`/products/${id}`, data);
      return res.data.data as Product;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] });
      toast.success('Product updated');
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to update'),
  });
};

export const useDeleteProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/products/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['products'] });
      toast.success('Product deleted');
    },
  });
};

// ─── Categories ───────────────────────────────────────────────────────────────
export const useCategories = () => {
  return useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const res = await api.get('/categories');
      return res.data.data as Category[];
    },
    staleTime: 60_000,
  });
};

// ─── Sales ────────────────────────────────────────────────────────────────────
export const useCreateSale = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: any) => {
      const res = await api.post('/sales', data);
      return res.data.data as Sale;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sales'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
};

export const useSales = (params?: { page?: number; search?: string; startDate?: string; endDate?: string }) => {
  return useQuery({
    queryKey: ['sales', params],
    queryFn: async () => {
      const res = await api.get('/sales', { params });
      return res.data;
    },
  });
};

export const useSale = (id: string) => {
  return useQuery({
    queryKey: ['sales', id],
    queryFn: async () => {
      const res = await api.get(`/sales/${id}`);
      return res.data.data as Sale;
    },
    enabled: !!id,
  });
};

// ─── Customers ────────────────────────────────────────────────────────────────
export const useCustomers = (search?: string) => {
  return useQuery({
    queryKey: ['customers', search],
    queryFn: async () => {
      const res = await api.get('/customers', { params: { search } });
      return res.data.data as Customer[];
    },
  });
};

// ─── Dashboard ────────────────────────────────────────────────────────────────
export const useDashboard = () => {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => {
      const res = await api.get('/dashboard');
      return res.data.data as DashboardStats;
    },
    refetchInterval: 60_000,
  });
};
