import { NextFunction, Request, Response } from 'express';

export class AppError extends Error {
  statusCode: number;
  isOperational: boolean;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export const errorHandler = (
  err: Error | AppError,
  _req: Request,
  res: Response,
  _next: NextFunction,
) => {
  let statusCode = 500;
  let message = 'Internal server error';
  let details: unknown;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
  } else if (err.name === 'ZodError') {
    statusCode = 400;
    message = 'Validation error';
    details = (err as Error & { issues?: unknown }).issues;
  } else if (err.name === 'PrismaClientKnownRequestError') {
    const code = (err as Error & { code?: string }).code;
    if (code === 'P2025') {
      // update/delete on an id that does not exist
      statusCode = 404;
      message = 'Record not found';
    } else if (code === 'P2002') {
      statusCode = 409;
      message = 'A record with this value already exists';
    } else {
      statusCode = 400;
      message = 'Database request failed';
    }
  }

  if (statusCode >= 500) console.error(err);

  res.status(statusCode).json({
    success: false,
    error: message,
    ...(details !== undefined && { details }),
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};

export const notFound = (_req: Request, _res: Response, next: NextFunction) => {
  next(new AppError('Route not found', 404));
};
