import { Request, Response, NextFunction, RequestHandler } from 'express';

export function asyncHandler(fn: RequestHandler): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction) {
  console.error('[API Error]', err);
  res.status(500).json({
    error: err.message || 'Internal Server Error',
    hint: err.message?.includes('SQLite') || err.message?.includes('database')
      ? 'Run: cd backend && npx prisma db push && npm run db:seed'
      : undefined,
  });
}
