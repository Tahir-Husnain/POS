import { Response, NextFunction } from 'express';
import prisma from '../prisma/client';
import { sendSuccess } from '../utils/response';
import { AuthRequest } from '../middleware/auth';

export const getDashboardStats = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const storeId = req.user!.storeId!;
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const yesterday = new Date(startOfDay);
    yesterday.setDate(yesterday.getDate() - 1);

    const [
      todaySales,
      yesterdaySales,
      monthSales,
      totalTransactions,
      topProducts,
      lowStockProducts,
      recentSales,
      hourlySales,
    ] = await Promise.all([
      prisma.sale.aggregate({
        where: { storeId, status: 'COMPLETED', createdAt: { gte: startOfDay, lte: endOfDay } },
        _sum: { total: true },
        _count: true,
      }),

      prisma.sale.aggregate({
        where: {
          storeId,
          status: 'COMPLETED',
          createdAt: {
            gte: new Date(yesterday.setHours(0, 0, 0, 0)),
            lte: new Date(yesterday.setHours(23, 59, 59, 999)),
          },
        },
        _sum: { total: true },
      }),

      prisma.sale.aggregate({
        where: { storeId, status: 'COMPLETED', createdAt: { gte: startOfMonth } },
        _sum: { total: true },
        _count: true,
      }),

      prisma.sale.count({ where: { storeId } }),

      prisma.saleItem.groupBy({
        by: ['productId', 'name'],
        where: {
          sale: { storeId, status: 'COMPLETED', createdAt: { gte: startOfMonth } },
        },
        _sum: { quantity: true, total: true },
        orderBy: { _sum: { total: 'desc' } },
        take: 5,
      }),

      prisma.product.findMany({
        where: { storeId, isActive: true, trackInventory: true, stock: { lte: 10 } },
        select: { id: true, name: true, stock: true, lowStockAlert: true },
        orderBy: { stock: 'asc' },
        take: 5,
      }),

      prisma.sale.findMany({
        where: { storeId },
        include: {
          cashier: { select: { name: true } },
          customer: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),

      prisma.$queryRaw<{ hour: number; total: number; count: number }[]>`
        SELECT 
          EXTRACT(HOUR FROM "createdAt") as hour,
          SUM(total)::float as total,
          COUNT(*)::int as count
        FROM sales
        WHERE "storeId" = ${storeId}
          AND status = 'COMPLETED'
          AND "createdAt" >= ${startOfDay}
          AND "createdAt" <= ${endOfDay}
        GROUP BY EXTRACT(HOUR FROM "createdAt")
        ORDER BY hour
      `,
    ]);

    const todayRevenue = Number(todaySales._sum.total || 0);
    const yesterdayRevenue = Number(yesterdaySales._sum.total || 0);
    const revenueGrowth = yesterdayRevenue
      ? ((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100
      : 0;

    return sendSuccess(res, {
      today: {
        revenue: todayRevenue,
        transactions: todaySales._count,
        growth: revenueGrowth,
      },
      month: {
        revenue: Number(monthSales._sum.total || 0),
        transactions: monthSales._count,
      },
      totalTransactions,
      topProducts,
      lowStockProducts,
      recentSales,
      hourlySales,
    });
  } catch (err) {
    next(err);
  }
};
