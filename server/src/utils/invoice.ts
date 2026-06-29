import prisma from '../prisma/client';

export const generateInvoiceNumber = async (storeId: string): Promise<string> => {
  const today = new Date();
  const prefix = `INV-${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}`;

  // Count today's sales for this store
  const count = await prisma.sale.count({
    where: {
      storeId,
      createdAt: {
        gte: new Date(today.setHours(0, 0, 0, 0)),
      },
    },
  });

  return `${prefix}-${String(count + 1).padStart(4, '0')}`;
};
