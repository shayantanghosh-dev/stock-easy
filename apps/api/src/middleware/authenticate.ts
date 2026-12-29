import { NextFunction, Request, Response } from 'express';
import { DEMO_SHOP_ID, DEMO_USER_ID } from '../modules/auth/portfolio-demo';
import { ForbiddenError, UnauthorizedError } from '../utils/AppError';
import { verifyAccessToken } from '../utils/jwt';

/**
 * Verifies the Bearer access token and attaches req.auth. Synchronous throws are
 * caught by Express 4 and forwarded to the error middleware.
 */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing or malformed Authorization header');
  }

  try {
    const payload = verifyAccessToken(header.slice('Bearer '.length).trim());
    req.auth = { userId: payload.sub, role: payload.role, shopId: payload.shopId ?? null };
  } catch {
    throw new UnauthorizedError('Invalid or expired access token');
  }

  // Demo estimates and GETs are real; all persistent mutations and cost-bearing AI
  // calls are denied regardless of frontend controls or the client's payload.
  if ((req.auth.userId === DEMO_USER_ID || req.auth.shopId === DEMO_SHOP_ID) &&
      !['GET','HEAD','OPTIONS'].includes(req.method)) {
    throw new ForbiddenError('The sample workspace is read-only. No stock, billing, settings or AI changes are recorded.');
  }
  next();
}
