import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  const hashedPassword = await bcrypt.hash('admin123', 12);

  const org = await prisma.organization.upsert({
    where: { slug: 'demo-store' },
    update: {},
    create: { name: 'Demo Store', slug: 'demo-store', subscriptionPlan: 'PROFESSIONAL' },
  });

  const store = await prisma.store.upsert({
    where: { id: 'demo-store-id' },
    update: {},
    create: {
      id: 'demo-store-id',
      organizationId: org.id,
      name: 'Main Branch',
      address: '123 Commerce Street',
      phone: '+1-555-0100',
      email: 'main@demostore.com',
      taxRate: 8.5,
      currency: 'USD',
      receiptFooter: 'Thank you for shopping with us!',
    },
  });

  const admin = await prisma.user.upsert({
    where: { email: 'admin@demo.com' },
    update: {},
    create: {
      organizationId: org.id,
      email: 'admin@demo.com',
      password: hashedPassword,
      name: 'Admin User',
      role: 'ADMIN',
      stores: { create: { storeId: store.id, isPrimary: true } },
    },
  });

  await prisma.user.upsert({
    where: { email: 'cashier@demo.com' },
    update: {},
    create: {
      organizationId: org.id,
      email: 'cashier@demo.com',
      password: hashedPassword,
      name: 'Jane Cashier',
      role: 'CASHIER',
      pin: '1234',
      stores: { create: { storeId: store.id, isPrimary: true } },
    },
  });

  const categories = await Promise.all([
    prisma.category.upsert({
      where: { storeId_name: { storeId: store.id, name: 'Beverages' } },
      update: {},
      create: { storeId: store.id, name: 'Beverages', color: '#3B82F6', icon: '🥤', sortOrder: 1 },
    }),
    prisma.category.upsert({
      where: { storeId_name: { storeId: store.id, name: 'Snacks' } },
      update: {},
      create: { storeId: store.id, name: 'Snacks', color: '#F59E0B', icon: '🍿', sortOrder: 2 },
    }),
    prisma.category.upsert({
      where: { storeId_name: { storeId: store.id, name: 'Electronics' } },
      update: {},
      create: { storeId: store.id, name: 'Electronics', color: '#8B5CF6', icon: '📱', sortOrder: 3 },
    }),
  ]);

  const products = [
    { name: 'Coca Cola 330ml', price: 1.99, costPrice: 0.80, barcode: '5000112637922', stock: 150, categoryId: categories[0].id },
    { name: 'Mineral Water 500ml', price: 0.99, costPrice: 0.30, barcode: '5000112637923', stock: 200, categoryId: categories[0].id },
    { name: 'Orange Juice 1L', price: 3.49, costPrice: 1.50, barcode: '5000112637924', stock: 80, categoryId: categories[0].id },
    { name: 'Lays Chips 150g', price: 2.49, costPrice: 1.00, barcode: '5000112637925', stock: 120, categoryId: categories[1].id },
    { name: 'Chocolate Bar 50g', price: 1.49, costPrice: 0.60, barcode: '5000112637926', stock: 8, lowStockAlert: 15, categoryId: categories[1].id },
    { name: 'USB-C Cable 1m', price: 12.99, costPrice: 5.00, barcode: '5000112637927', stock: 45, categoryId: categories[2].id },
    { name: 'Phone Case Universal', price: 9.99, costPrice: 3.50, barcode: '5000112637928', stock: 30, categoryId: categories[2].id },
    { name: 'Screen Protector', price: 7.99, costPrice: 2.00, barcode: '5000112637929', stock: 5, lowStockAlert: 10, categoryId: categories[2].id },
  ];

  for (const product of products) {
    await prisma.product.upsert({
      where: { storeId_barcode: { storeId: store.id, barcode: product.barcode } },
      update: {},
      create: {
        storeId: store.id,
        ...product,
        taxRate: 8.5,
        unit: 'pcs',
      },
    });
  }

  console.log('✅ Seed complete!');
  console.log('   Admin: admin@demo.com / admin123');
  console.log('   Cashier: cashier@demo.com / admin123');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
