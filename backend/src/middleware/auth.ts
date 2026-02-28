import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '@clerk/backend';

declare global {
  namespace Express {
    interface Request {
      user?: {
        clerkId: string;
        email?: string;
      };
    }
  }
}

export const clerkAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: No token provided',
      });
    }

    const verified = await verifyToken(token, {
      secretKey: process.env.CLERK_SECRET_KEY,
    } as any);

    if (!verified || !verified.sub) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: Invalid token',
      });
    }

    req.user = {
      clerkId: verified.sub,
      email: verified.email_addresses?.[0]?.email_address,
    };
    next();
  } catch (error) {
    console.error('[Express] Auth error:', error);
    return res.status(401).json({
      success: false,
      message: 'Unauthorized: Token verification failed',
    });
  }
};

// Alias for backward compatibility
export const clerkAuthMiddleware = clerkAuth;
