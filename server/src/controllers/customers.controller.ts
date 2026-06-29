import { Response, NextFunction } from 'express';
import prisma from '../prisma/client';
import { sendSuccess, sendError, sendPaginated } from '../utils/response';
import { AuthRequest } from '../middleware/auth';

export const getCustomers = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const { page = '1', limit = '20', search } = req.query;
    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);

    const where = {
      storeId,
      ...(search && {
        OR: [
          { name: { contains: search as string, mode: 'insensitive' as const } },
          { phone: { contains: search as string } },
          { email: { contains: search as string } },
        ],
      }),
    };

    const [customers, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        include: { _count: { select: { sales: true } } },
        orderBy: { name: 'asc' },
        skip,
        take: parseInt(limit as string),
      }),
      prisma.customer.count({ where }),
    ]);

    return sendPaginated(res, customers, total, parseInt(page as string), parseInt(limit as string));
  } catch (err) { next(err); }
};

export const createCustomer = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const customer = await prisma.customer.create({ data: { ...req.body, storeId } });
    return sendSuccess(res, customer, 'Customer created', 201);
  } catch (err) { next(err); }
};

export const updateCustomer = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const { id } = req.params;
    const existing = await prisma.customer.findFirst({ where: { id, storeId } });
    if (!existing) return sendError(res, 'Customer not found', 404);
    const updated = await prisma.customer.update({ where: { id }, data: req.body });
    return sendSuccess(res, updated);
  } catch (err) { next(err); }
};
