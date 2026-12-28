import { toNodeHandler } from 'better-auth/node';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { connect, ensureIndexes } from './config/db.js';
import { env } from './config/env.js';
import { auth } from './lib/auth.js';
import { errorHandler, notFound } from './middleware/error.js';
import { assistantRoutes } from './modules/assistant/assistant.routes.js';
import { contactRoutes } from './modules/contact/contact.routes.js';
import { donorRoutes } from './modules/donors/donors.routes.js';
import { fundingRoutes } from './modules/fundings/fundings.routes.js';
import { requestRoutes } from './modules/requests/requests.routes.js';
import { statsRoutes } from './modules/stats/stats.routes.js';
import { userRoutes } from './modules/users/users.routes.js';

export const app = express();

app.set('trust proxy', 1); // Vercel sits in front of the app
app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));

app.get('/', (_req, res) => {
  res.json({ name: 'Ekbag API', status: 'ok' });
});

app.use(async (_req, _res, next) => {
  await connect();
  await ensureIndexes();
  next();
});

// Better Auth reads the raw body, so it must come before express.json()
app.all('/api/auth/{*path}', toNodeHandler(auth));

app.use(express.json({ limit: '50kb' }));

app.use('/api/users', userRoutes);
app.use('/api/donors', donorRoutes);
app.use('/api/donation-requests', requestRoutes);
app.use('/api/fundings', fundingRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/assistant', assistantRoutes);
app.use('/api/contact', contactRoutes);

app.use(notFound);
app.use(errorHandler);
