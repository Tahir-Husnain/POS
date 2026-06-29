import { Router } from 'express';
import { body, param } from 'express-validator';
import { validate } from '../middleware/validate';
import { authenticate, authorize, requireStore } from '../middleware/auth';
import * as auth from '../controllers/auth.controller';
import * as products from '../controllers/products.controller';
import * as categories from '../controllers/categories.controller';
import * as sales from '../controllers/sales.controller';
import * as customers from '../controllers/customers.controller';
import * as inventory from '../controllers/inventory.controller';
import * as dashboard from '../controllers/dashboard.controller';

const router = Router();

// ─── Auth ─────────────────────────────────────────────────────────────────────
router.post('/auth/register',
  [body('orgName').notEmpty(), body('adminEmail').isEmail(), body('adminPassword').isLength({ min: 8 }), body('adminName').notEmpty(), body('storeName').notEmpty()],
  validate,
  auth.registerOrganization
);

router.post('/auth/login',
  [body('email').isEmail(), body('password').notEmpty()],
  validate,
  auth.login
);

router.post('/auth/refresh',
  [body('refreshToken').notEmpty()],
  validate,
  auth.refresh
);

router.post('/auth/logout', auth.logout);

router.get('/auth/me', authenticate, auth.me);

// ─── Dashboard ────────────────────────────────────────────────────────────────
router.get('/dashboard', authenticate, requireStore, dashboard.getDashboardStats);

// ─── Products ─────────────────────────────────────────────────────────────────
router.get('/products', authenticate, requireStore, products.getProducts);
router.get('/products/low-stock', authenticate, requireStore, products.getLowStockProducts);
router.get('/products/barcode/:barcode', authenticate, requireStore, products.getProductByBarcode);

router.post('/products',
  authenticate,
  requireStore,
  authorize('ADMIN', 'SUPER_ADMIN'),
  [body('name').notEmpty(), body('price').isNumeric()],
  validate,
  products.createProduct
);

router.put('/products/:id',
  authenticate,
  requireStore,
  authorize('ADMIN', 'SUPER_ADMIN'),
  products.updateProduct
);

router.delete('/products/:id',
  authenticate,
  requireStore,
  authorize('ADMIN', 'SUPER_ADMIN'),
  products.deleteProduct
);

router.post('/products/:id/adjust-stock',
  authenticate,
  requireStore,
  authorize('ADMIN', 'SUPER_ADMIN'),
  [body('quantity').isNumeric()],
  validate,
  products.adjustStock
);

// ─── Categories ───────────────────────────────────────────────────────────────
router.get('/categories', authenticate, requireStore, categories.getCategories);

router.post('/categories',
  authenticate,
  requireStore,
  authorize('ADMIN', 'SUPER_ADMIN'),
  [body('name').notEmpty()],
  validate,
  categories.createCategory
);

router.put('/categories/:id', authenticate, requireStore, authorize('ADMIN', 'SUPER_ADMIN'), categories.updateCategory);
router.delete('/categories/:id', authenticate, requireStore, authorize('ADMIN', 'SUPER_ADMIN'), categories.deleteCategory);

// ─── Sales ────────────────────────────────────────────────────────────────────
router.get('/sales', authenticate, requireStore, sales.getSales);
router.get('/sales/:id', authenticate, requireStore, sales.getSale);

router.post('/sales',
  authenticate,
  requireStore,
  [
    body('items').isArray({ min: 1 }),
    body('items.*.productId').notEmpty(),
    body('items.*.quantity').isInt({ min: 1 }),
    body('payments').isArray({ min: 1 }),
  ],
  validate,
  sales.createSale
);

router.post('/sales/:id/refund',
  authenticate,
  requireStore,
  authorize('ADMIN', 'SUPER_ADMIN'),
  [body('amount').isNumeric()],
  validate,
  sales.refundSale
);

router.post('/sales/sync/offline', authenticate, requireStore, sales.syncOfflineSales);

// ─── Customers ────────────────────────────────────────────────────────────────
router.get('/customers', authenticate, requireStore, customers.getCustomers);
router.post('/customers', authenticate, requireStore, [body('name').notEmpty()], validate, customers.createCustomer);
router.put('/customers/:id', authenticate, requireStore, customers.updateCustomer);

// ─── Inventory ────────────────────────────────────────────────────────────────
router.get('/inventory/logs', authenticate, requireStore, inventory.getInventoryLogs);
router.get('/inventory/suppliers', authenticate, requireStore, inventory.getSuppliers);

router.post('/inventory/suppliers',
  authenticate,
  requireStore,
  authorize('ADMIN', 'SUPER_ADMIN'),
  [body('name').notEmpty()],
  validate,
  inventory.createSupplier
);

router.post('/inventory/purchases',
  authenticate,
  requireStore,
  authorize('ADMIN', 'SUPER_ADMIN'),
  [body('supplierId').notEmpty(), body('items').isArray({ min: 1 })],
  validate,
  inventory.createPurchase
);

export default router;
