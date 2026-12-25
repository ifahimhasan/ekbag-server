import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { HttpError } from '../utils/http-error.js';

export const notFound: RequestHandler = (req, res) => {
  res.status(404).json({ message: `No route for ${req.method} ${req.path}` });
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);

  if (error instanceof ZodError) {
    res.status(400).json({
      message: error.issues[0]?.message ?? 'Check the form and try again',
      fields: Object.fromEntries(error.issues.map((issue) => [issue.path.join('.'), issue.message])),
    });
    return;
  }
  if (error instanceof HttpError) {
    res.status(error.status).json({ message: error.message });
    return;
  }
  // Bad JSON and oversized bodies from express.json()
  if (error?.type === 'entity.parse.failed' || error?.type === 'entity.too.large') {
    res.status(error.status).json({ message: 'The request could not be read' });
    return;
  }
  console.error(error);
  res.status(500).json({ message: 'Something went wrong on our side. Please try again.' });
};
