import api from './api';
import {
  getPendingOfflineSales,
  markSaleSynced,
  getOfflineSalesCount,
  cacheProducts,
  cacheCategories,
} from './offlineDB';
import toast from 'react-hot-toast';

let syncInProgress = false;

export const syncOfflineSales = async () => {
  if (syncInProgress || !navigator.onLine) return;

  const count = await getOfflineSalesCount();
  if (count === 0) return;

  syncInProgress = true;
  const toastId = toast.loading(`Syncing ${count} offline sale${count > 1 ? 's' : ''}...`);

  try {
    const pendingSales = await getPendingOfflineSales();
    let synced = 0;
    let failed = 0;

    for (const sale of pendingSales) {
      try {
        await api.post('/sales', sale);
        await markSaleSynced(sale.offlineId);
        synced++;
      } catch {
        failed++;
      }
    }

    if (synced > 0) {
      toast.success(`${synced} sale${synced > 1 ? 's' : ''} synced successfully`, { id: toastId });
    }
    if (failed > 0) {
      toast.error(`${failed} sale${failed > 1 ? 's' : ''} failed to sync`, { id: toastId });
    }
  } catch {
    toast.error('Sync failed', { id: toastId });
  } finally {
    syncInProgress = false;
  }
};

export const prefetchOfflineData = async () => {
  if (!navigator.onLine) return;
  try {
    const [productsRes, categoriesRes] = await Promise.all([
      api.get('/products?limit=500'),
      api.get('/categories'),
    ]);
    await Promise.all([
      cacheProducts(productsRes.data.data),
      cacheCategories(categoriesRes.data.data),
    ]);
  } catch {
    // Silent fail — cached data will be used
  }
};

export const setupOnlineListener = () => {
  window.addEventListener('online', () => {
    toast.success('Back online — syncing...', { icon: '🌐' });
    syncOfflineSales();
    prefetchOfflineData();
  });

  window.addEventListener('offline', () => {
    toast.error('You are offline. Sales will be saved locally.', {
      icon: '📵',
      duration: 5000,
    });
  });
};
