import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import prisma from '../prisma/client';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { sendSuccess, sendError } from '../utils/response';
import { AppError } from '../middleware/errorHandler';
import { AuthRequest } from '../middleware/auth';

export const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password, storeId } = req.body;

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        stores: { include: { store: true } },
        organization: true,
      },
    });

    if (!user || !user.isActive) {
      return sendError(res, 'Invalid credentials', 401);
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return sendError(res, 'Invalid credentials', 401);
    }

    // Determine active store
    const activeStoreId = storeId ||
      user.stores.find(s => s.isPrimary)?.storeId ||
      user.stores[0]?.storeId;

    const payload = {
      userId: user.id,
      role: user.role,
      organizationId: user.organizationId,
      storeId: activeStoreId,
    };

    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    // Store refresh token
    await prisma.refreshToken.create({
      data: {
        id: uuidv4(),
        userId: user.id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return sendSuccess(res, {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        organizationId: user.organizationId,
        storeId: activeStoreId,
        stores: user.stores.map(s => ({
          id: s.storeId,
          name: s.store.name,
          isPrimary: s.isPrimary,
        })),
      },
    }, 'Login successful');
  } catch (err) {
    next(err);
  }
};

export const refresh = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return sendError(res, 'Refresh token required', 400);

    const stored = await prisma.refreshToken.findUnique({
      where: { token: refreshToken },
    });

    if (!stored || stored.expiresAt < new Date()) {
      return sendError(res, 'Invalid or expired refresh token', 401);
    }

    const payload = verifyRefreshToken(refreshToken);
    const accessToken = generateAccessToken({
      userId: payload.userId,
      role: payload.role,
      organizationId: payload.organizationId,
      storeId: payload.storeId,
    });

    return sendSuccess(res, { accessToken }, 'Token refreshed');
  } catch {
    return sendError(res, 'Invalid refresh token', 401);
  }
};

export const logout = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) {
      await prisma.refreshToken.deleteMany({ where: { token: refreshToken } });
    }
    return sendSuccess(res, null, 'Logged out');
  } catch (err) {
    next(err);
  }
};

export const me = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        organizationId: true,
        stores: {
          include: { store: { select: { id: true, name: true, taxRate: true, currency: true } } },
        },
      },
    });

    if (!user) return sendError(res, 'User not found', 404);
    return sendSuccess(res, user);
  } catch (err) {
    next(err);
  }
};

export const registerOrganization = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orgName, storeName, adminEmail, adminPassword, adminName } = req.body;

    const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
    if (existing) return sendError(res, 'Email already in use', 409);

    const slug = orgName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    const hashedPassword = await bcrypt.hash(adminPassword, 12);

    const result = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: { name: orgName, slug: `${slug}-${uuidv4().slice(0, 6)}` },
      });

      const store = await tx.store.create({
        data: { organizationId: org.id, name: storeName },
      });

      const user = await tx.user.create({
        data: {
          organizationId: org.id,
          email: adminEmail,
          password: hashedPassword,
          name: adminName,
          role: 'ADMIN',
          stores: { create: { storeId: store.id, isPrimary: true } },
        },
      });

      return { org, store, user };
    });

    const payload = {
      userId: result.user.id,
      role: result.user.role,
      organizationId: result.org.id,
      storeId: result.store.id,
    };

    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    await prisma.refreshToken.create({
      data: {
        id: uuidv4(),
        userId: result.user.id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return sendSuccess(res, {
      accessToken,
      refreshToken,
      user: {
        id: result.user.id,
        email: result.user.email,
        name: result.user.name,
        role: result.user.role,
        organizationId: result.org.id,
        storeId: result.store.id,
      },
    }, 'Organization created', 201);
  } catch (err) {
    next(err);
  }
};
