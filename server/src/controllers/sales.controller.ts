import { Response, NextFunction } from 'express';
import prisma from '../prisma/client';
import { sendSuccess, sendError, sendPaginated } from '../utils/response';
import { AuthRequest } from '../middleware/auth';
import { generateInvoiceNumber } from '../utils/invoice';
import { getIO } from '../sockets';

interface CartItem {
  productId: string;
  quantity: number;
  price: number;
  discount: number;
  taxRate: number;
}

interface CreateSaleBody {
  items: CartItem[];
  customerId?: string;
  discountAmount: number;
  discountType?: 'percentage' | 'fixed';
  payments: { method: string; amount: number; reference?: string }[];
  notes?: string;
  offlineId?: string;
}

export const createSale = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const cashierId = req.user!.userId;
    const body: CreateSaleBody = req.body;

    // Check for duplicate offline sync
    if (body.offlineId) {
      const existing = await prisma.sale.findFirst({
        where: { storeId, offlineId: body.offlineId },
      });
      if (existing) return sendSuccess(res, existing, 'Sale already synced');
    }

    const invoiceNumber = await generateInvoiceNumber(storeId);

    // Fetch all products in one query
    const productIds = body.items.map(i => i.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds }, storeId, isActive: true },
    });

    const productMap = new Map(products.map(p => [p.id, p]));

    // Validate stock
    for (const item of body.items) {
      const product = productMap.get(item.productId);
      if (!product) return sendError(res, `Product ${item.productId} not found`, 404);
      if (product.trackInventory && product.stock < item.quantity) {
        return sendError(res, `Insufficient stock for ${product.name}`, 400);
      }
    }

    // Calculate totals
    let subtotal = 0;
    let taxAmount = 0;
    const saleItems = body.items.map(item => {
      const product = productMap.get(item.productId)!;
      const itemTotal = (item.price - item.discount) * item.quantity;
      const itemTax = itemTotal * (item.taxRate / 100);
      subtotal += itemTotal;
      taxAmount += itemTax;
      return {
        productId: item.productId,
        name: product.name,
        price: item.price,
        quantity: item.quantity,
        discount: item.discount,
        taxRate: item.taxRate,
        taxAmount: itemTax,
        total: itemTotal,
      };
    });

    const total = subtotal + taxAmount - body.discountAmount;
    const amountPaid = body.payments.reduce((sum, p) => sum + p.amount, 0);
    const changeAmount = Math.max(0, amountPaid - total);

    // Execute sale in a transaction
    const sale = await prisma.$transaction(async (tx) => {
      const created = await tx.sale.create({
        data: {
          storeId,
          cashierId,
          customerId: body.customerId,
          invoiceNumber,
          subtotal,
          discountAmount: body.discountAmount,
          discountType: body.discountType,
          taxAmount,
          total,
          amountPaid,
          changeAmount,
          notes: body.notes,
          offlineId: body.offlineId,
          syncedAt: body.offlineId ? new Date() : null,
          items: { create: saleItems },
          payments: {
            create: body.payments.map(p => ({
              method: p.method as any,
              amount: p.amount,
              reference: p.reference,
            })),
          },
        },
        include: {
          items: true,
          payments: true,
          cashier: { select: { name: true } },
          customer: { select: { name: true, phone: true } },
        },
      });

      // Deduct stock and log inventory
      for (const item of body.items) {
        const product = productMap.get(item.productId)!;
        if (!product.trackInventory) continue;

        const newStock = product.stock - item.quantity;
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: newStock },
        });

        await tx.inventoryLog.create({
          data: {
            storeId,
            productId: item.productId,
            action: 'SALE',
            quantity: -item.quantity,
            balanceBefore: product.stock,
            balanceAfter: newStock,
            referenceId: created.id,
          },
        });
      }

      return created;
    });

    // Emit real-time events
    const io = getIO();
    io.to(`store:${storeId}`).emit('sale:created', {
      saleId: sale.id,
      total: sale.total,
      invoiceNumber: sale.invoiceNumber,
    });

    // Emit stock updates
    body.items.forEach(item => {
      const product = productMap.get(item.productId)!;
      io.to(`store:${storeId}`).emit('stock:updated', {
        productId: item.productId,
        newStock: product.stock - item.quantity,
      });
    });

    return sendSuccess(res, sale, 'Sale created', 201);
  } catch (err) {
    next(err);
  }
};

export const getSales = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const { page = '1', limit = '20', search, startDate, endDate, status } = req.query;
    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const where = {
      storeId,
      ...(search && {
        OR: [
          { invoiceNumber: { contains: search as string } },
          { customer: { name: { contains: search as string, mode: 'insensitive' as const } } },
        ],
      }),
      ...(status && { status: status as any }),
      ...(startDate && endDate && {
        createdAt: {
          gte: new Date(startDate as string),
          lte: new Date(endDate as string),
        },
      }),
    };

    const [sales, total] = await Promise.all([
      prisma.sale.findMany({
        where,
        include: {
          cashier: { select: { name: true } },
          customer: { select: { name: true } },
          _count: { select: { items: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit as string),
      }),
      prisma.sale.count({ where }),
    ]);

    return sendPaginated(res, sales, total, parseInt(page as string), parseInt(limit as string));
  } catch (err) {
    next(err);
  }
};

export const getSale = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const { id } = req.params;

    const sale = await prisma.sale.findFirst({
      where: { id, storeId },
      include: {
        items: { include: { product: { select: { imageUrl: true } } } },
        payments: true,
        cashier: { select: { name: true } },
        customer: true,
        refunds: true,
      },
    });

    if (!sale) return sendError(res, 'Sale not found', 404);
    return sendSuccess(res, sale);
  } catch (err) {
    next(err);
  }
};

export const refundSale = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const { id } = req.params;
    const { amount, reason, restoreStock = true } = req.body;

    const sale = await prisma.sale.findFirst({
      where: { id, storeId },
      include: { items: true },
    });

    if (!sale) return sendError(res, 'Sale not found', 404);
    if (sale.status === 'REFUNDED') return sendError(res, 'Sale already refunded', 400);

    const existingRefunds = await prisma.refund.aggregate({
      where: { saleId: id },
      _sum: { amount: true },
    });

    const refundedSoFar = Number(existingRefunds._sum.amount || 0);
    const maxRefund = Number(sale.total) - refundedSoFar;

    if (amount > maxRefund) {
      return sendError(res, `Cannot refund more than ${maxRefund}`, 400);
    }

    await prisma.$transaction(async (tx) => {
      await tx.refund.create({ data: { saleId: id, amount, reason } });

      const isFullRefund = amount >= maxRefund;
      await tx.sale.update({
        where: { id },
        data: { status: isFullRefund ? 'REFUNDED' : 'PARTIAL_REFUND' },
      });

      if (restoreStock && isFullRefund) {
        for (const item of sale.items) {
          const product = await tx.product.findUnique({ where: { id: item.productId } });
          if (!product || !product.trackInventory) continue;

          const newStock = product.stock + item.quantity;
          await tx.product.update({ where: { id: item.productId }, data: { stock: newStock } });
          await tx.inventoryLog.create({
            data: {
              storeId,
              productId: item.productId,
              action: 'RETURN',
              quantity: item.quantity,
              balanceBefore: product.stock,
              balanceAfter: newStock,
              referenceId: id,
              notes: `Refund: ${reason}`,
            },
          });
        }
      }
    });

    return sendSuccess(res, null, 'Refund processed');
  } catch (err) {
    next(err);
  }
};

// Offline sync — batch process offline sales
export const syncOfflineSales = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const { sales }: { sales: (CreateSaleBody & { createdAt: string })[] } = req.body;

    const results = [];
    for (const saleData of sales) {
      try {
        // Reuse create logic by calling internally
        const fakeReq = { ...req, body: saleData } as AuthRequest;
        let syncResult: any = null;

        if (saleData.offlineId) {
          const existing = await prisma.sale.findFirst({
            where: { storeId, offlineId: saleData.offlineId },
          });
          if (existing) {
            results.push({ offlineId: saleData.offlineId, status: 'already_synced', saleId: existing.id });
            continue;
          }
        }

        results.push({ offlineId: saleData.offlineId, status: 'queued' });
      } catch (err: any) {
        results.push({ offlineId: saleData.offlineId, status: 'error', error: err.message });
      }
    }

    return sendSuccess(res, { results }, 'Sync processed');
  } catch (err) {
    next(err);
  }
};
