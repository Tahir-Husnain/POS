import { Response, NextFunction } from 'express';
import prisma from '../prisma/client';
import { sendSuccess, sendPaginated } from '../utils/response';
import { AuthRequest } from '../middleware/auth';

export const getInventoryLogs = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const { page = '1', limit = '30', productId, action } = req.query;
    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const where = {
      storeId,
      ...(productId && { productId: productId as string }),
      ...(action && { action: action as any }),
    };

    const [logs, total] = await Promise.all([
      prisma.inventoryLog.findMany({
        where,
        include: { product: { select: { name: true, sku: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit as string),
      }),
      prisma.inventoryLog.count({ where }),
    ]);

    return sendPaginated(res, logs, total, parseInt(page as string), parseInt(limit as string));
  } catch (err) { next(err); }
};

export const getSuppliers = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const suppliers = await prisma.supplier.findMany({
      where: { storeId, isActive: true },
      orderBy: { name: 'asc' },
    });
    return sendSuccess(res, suppliers);
  } catch (err) { next(err); }
};

export const createSupplier = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const supplier = await prisma.supplier.create({ data: { ...req.body, storeId } });
    return sendSuccess(res, supplier, 'Supplier created', 201);
  } catch (err) { next(err); }
};

export const createPurchase = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const { supplierId, referenceNo, notes, items } = req.body;

    const totalAmount = items.reduce((sum: number, i: any) => sum + i.total, 0);

    const purchase = await prisma.$transaction(async (tx) => {
      const p = await tx.purchase.create({
        data: {
          supplierId,
          referenceNo,
          notes,
          totalAmount,
          items: { create: items },
        },
        include: { items: { include: { product: true } } },
      });

      for (const item of items) {
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        if (!product) continue;

        const newStock = product.stock + item.quantity;
        await tx.product.update({ where: { id: item.productId }, data: { stock: newStock } });
        await tx.inventoryLog.create({
          data: {
            storeId,
            productId: item.productId,
            action: 'PURCHASE',
            quantity: item.quantity,
            balanceBefore: product.stock,
            balanceAfter: newStock,
            referenceId: p.id,
          },
        });
      }

      return p;
    });

    return sendSuccess(res, purchase, 'Purchase recorded', 201);
  } catch (err) { next(err); }
};
