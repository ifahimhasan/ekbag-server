import { toNodeHandler } from 'better-auth/node';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { ensureIndexes } from './config/db.js';
import { env } from './config/env.js';
import { auth } from './lib/auth.js';
import { errorHandler, notFound } from './middleware/error.js';

export const app = express();

app.set('trust proxy', 1); // Vercel sits in front of the app
app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));

app.get('/', (_req, res) => {
  res.json({ name: 'Ekbag API', status: 'ok' });
});

app.use(async (_req, _res, next) => {
  await ensureIndexes();
  next();
});

// Better Auth reads the raw body, so it must come before express.json()
app.all('/api/auth/{*path}', toNodeHandler(auth));

app.use(express.json({ limit: '50kb' }));

app.use(notFound);
app.use(errorHandler);
