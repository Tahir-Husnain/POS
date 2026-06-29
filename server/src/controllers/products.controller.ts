import { Response, NextFunction } from 'express';
import prisma from '../prisma/client';
import { sendSuccess, sendError, sendPaginated } from '../utils/response';
import { AuthRequest } from '../middleware/auth';

export const getProducts = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const { page = '1', limit = '50', search, categoryId, lowStock } = req.query;
    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const where = {
      storeId,
      isActive: true,
      ...(search && {
        OR: [
          { name: { contains: search as string, mode: 'insensitive' as const } },
          { barcode: { contains: search as string } },
          { sku: { contains: search as string } },
        ],
      }),
      ...(categoryId && { categoryId: categoryId as string }),
      ...(lowStock === 'true' && { stock: { lte: prisma.product.fields.lowStockAlert } }),
    };

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: { category: { select: { id: true, name: true, color: true } } },
        orderBy: { name: 'asc' },
        skip,
        take: parseInt(limit as string),
      }),
      prisma.product.count({ where }),
    ]);

    return sendPaginated(res, products, total, parseInt(page as string), parseInt(limit as string));
  } catch (err) {
    next(err);
  }
};

export const getLowStockProducts = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const products = await prisma.product.findMany({
      where: {
        storeId,
        isActive: true,
        trackInventory: true,
        stock: { lte: 10 },
      },
      include: { category: { select: { name: true } } },
      orderBy: { stock: 'asc' },
      take: 20,
    });
    return sendSuccess(res, products);
  } catch (err) {
    next(err);
  }
};

export const getProductByBarcode = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const { barcode } = req.params;

    const product = await prisma.product.findFirst({
      where: { storeId, barcode, isActive: true },
      include: { category: { select: { id: true, name: true } } },
    });

    if (!product) return sendError(res, 'Product not found', 404);
    return sendSuccess(res, product);
  } catch (err) {
    next(err);
  }
};

export const createProduct = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const data = req.body;

    const product = await prisma.product.create({
      data: { ...data, storeId },
      include: { category: { select: { id: true, name: true } } },
    });

    return sendSuccess(res, product, 'Product created', 201);
  } catch (err) {
    next(err);
  }
};

export const updateProduct = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const { id } = req.params;

    const product = await prisma.product.findFirst({ where: { id, storeId } });
    if (!product) return sendError(res, 'Product not found', 404);

    const updated = await prisma.product.update({
      where: { id },
      data: req.body,
      include: { category: { select: { id: true, name: true } } },
    });

    return sendSuccess(res, updated, 'Product updated');
  } catch (err) {
    next(err);
  }
};

export const deleteProduct = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const { id } = req.params;

    const product = await prisma.product.findFirst({ where: { id, storeId } });
    if (!product) return sendError(res, 'Product not found', 404);

    await prisma.product.update({ where: { id }, data: { isActive: false } });
    return sendSuccess(res, null, 'Product deleted');
  } catch (err) {
    next(err);
  }
};

export const adjustStock = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const { id } = req.params;
    const { quantity, notes } = req.body;

    const product = await prisma.product.findFirst({ where: { id, storeId } });
    if (!product) return sendError(res, 'Product not found', 404);

    const balanceBefore = product.stock;
    const balanceAfter = balanceBefore + quantity;

    if (balanceAfter < 0) return sendError(res, 'Insufficient stock', 400);

    await prisma.$transaction([
      prisma.product.update({ where: { id }, data: { stock: balanceAfter } }),
      prisma.inventoryLog.create({
        data: {
          storeId,
          productId: id,
          action: 'ADJUSTMENT',
          quantity,
          balanceBefore,
          balanceAfter,
          notes,
        },
      }),
    ]);

    return sendSuccess(res, { stock: balanceAfter }, 'Stock adjusted');
  } catch (err) {
    next(err);
  }
};
