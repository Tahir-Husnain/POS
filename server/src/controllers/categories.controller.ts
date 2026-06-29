import { Response, NextFunction } from 'express';
import prisma from '../prisma/client';
import { sendSuccess, sendError } from '../utils/response';
import { AuthRequest } from '../middleware/auth';

export const getCategories = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const categories = await prisma.category.findMany({
      where: { storeId, isActive: true },
      include: { _count: { select: { products: true } } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return sendSuccess(res, categories);
  } catch (err) { next(err); }
};

export const createCategory = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const category = await prisma.category.create({
      data: { ...req.body, storeId },
    });
    return sendSuccess(res, category, 'Category created', 201);
  } catch (err) { next(err); }
};

export const updateCategory = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const { id } = req.params;
    const existing = await prisma.category.findFirst({ where: { id, storeId } });
    if (!existing) return sendError(res, 'Category not found', 404);
    const updated = await prisma.category.update({ where: { id }, data: req.body });
    return sendSuccess(res, updated);
  } catch (err) { next(err); }
};

export const deleteCategory = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const { id } = req.params;
    const existing = await prisma.category.findFirst({ where: { id, storeId } });
    if (!existing) return sendError(res, 'Category not found', 404);
    await prisma.category.update({ where: { id }, data: { isActive: false } });
    return sendSuccess(res, null, 'Category deleted');
  } catch (err) { next(err); }
};
