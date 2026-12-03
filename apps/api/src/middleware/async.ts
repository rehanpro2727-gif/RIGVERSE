import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Express 4 does not catch rejected promises from async handlers. Without this wrapper a
 * thrown AppError/ZodError/Prisma error leaves the request hanging and, on Node 20, the
 * unhandled rejection can crash the whole process. Forwarding to next() sends it to errorHandler.
 */
export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
