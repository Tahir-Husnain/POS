import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, TokenPayload } from '../utils/jwt';
import { sendError } from '../utils/response';
import { UserRole } from '@prisma/client';

export interface AuthRequest extends Request {
  user?: TokenPayload;
}

export const authenticate = (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return sendError(res, 'Authorization token required', 401);
  }

  const token = authHeader.split(' ')[1];
  try {
    req.user = verifyAccessToken(token);
    next();
  } catch {
    return sendError(res, 'Invalid or expired token', 401);
  }
};

export const authorize = (...roles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) return sendError(res, 'Unauthorized', 401);
    if (!roles.includes(req.user.role as UserRole)) {
      return sendError(res, 'Insufficient permissions', 403);
    }
    next();
  };
};

export const requireStore = (req: AuthRequest, res: Response, next: NextFunction) => {
  const storeId = req.headers['x-store-id'] as string || req.user?.storeId;
  if (!storeId) return sendError(res, 'Store context required', 400);
  req.user = { ...req.user!, storeId };
  next();
};
