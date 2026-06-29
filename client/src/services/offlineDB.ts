import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { OfflineSale, Product, Category } from '../types';

interface POSDatabase extends DBSchema {
  offline_sales: {
    key: string;
    value: OfflineSale;
    indexes: { 'by-synced': boolean };
  };
  cached_products: {
    key: string;
    value: Product & { cachedAt: number };
  };
  cached_categories: {
    key: string;
    value: Category & { cachedAt: number };
  };
}

let db: IDBPDatabase<POSDatabase>;

export const initDB = async () => {
  db = await openDB<POSDatabase>('pos-offline', 1, {
    upgrade(db) {
      const salesStore = db.createObjectStore('offline_sales', { keyPath: 'offlineId' });
      salesStore.createIndex('by-synced', 'synced');

      db.createObjectStore('cached_products', { keyPath: 'id' });
      db.createObjectStore('cached_categories', { keyPath: 'id' });
    },
  });
  return db;
};

const getDB = async () => {
  if (!db) await initDB();
  return db;
};

// ─── Offline Sales ────────────────────────────────────────────────────────────
export const saveOfflineSale = async (sale: OfflineSale) => {
  const database = await getDB();
  await database.put('offline_sales', sale);
};

export const getPendingOfflineSales = async (): Promise<OfflineSale[]> => {
  const database = await getDB();
  const index = database.transaction('offline_sales').store.index('by-synced');
  return index.getAll(IDBKeyRange.only(false));
};

export const markSaleSynced = async (offlineId: string) => {
  const database = await getDB();
  const sale = await database.get('offline_sales', offlineId);
  if (sale) {
    await database.put('offline_sales', { ...sale, synced: true });
  }
};

export const getOfflineSalesCount = async (): Promise<number> => {
  const database = await getDB();
  const index = database.transaction('offline_sales').store.index('by-synced');
  return index.count(IDBKeyRange.only(false));
};

// ─── Product Cache ────────────────────────────────────────────────────────────
export const cacheProducts = async (products: Product[]) => {
  const database = await getDB();
  const tx = database.transaction('cached_products', 'readwrite');
  const now = Date.now();
  await Promise.all(products.map(p => tx.store.put({ ...p, cachedAt: now })));
  await tx.done;
};

export const getCachedProducts = async (): Promise<Product[]> => {
  const database = await getDB();
  const items = await database.getAll('cached_products');
  return items.map(({ cachedAt, ...p }) => p as Product);
};

export const searchCachedProducts = async (query: string): Promise<Product[]> => {
  const products = await getCachedProducts();
  const q = query.toLowerCase();
  return products.filter(p =>
    p.name.toLowerCase().includes(q) ||
    p.barcode?.includes(query) ||
    p.sku?.includes(query)
  );
};

export const getCachedProductByBarcode = async (barcode: string): Promise<Product | undefined> => {
  const products = await getCachedProducts();
  return products.find(p => p.barcode === barcode);
};

// ─── Category Cache ───────────────────────────────────────────────────────────
export const cacheCategories = async (categories: Category[]) => {
  const database = await getDB();
  const tx = database.transaction('cached_categories', 'readwrite');
  const now = Date.now();
  await Promise.all(categories.map(c => tx.store.put({ ...c, cachedAt: now })));
  await tx.done;
};

export const getCachedCategories = async (): Promise<Category[]> => {
  const database = await getDB();
  const items = await database.getAll('cached_categories');
  return items.map(({ cachedAt, ...c }) => c as Category);
};
