import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { overview } from './stats.service.js';

export const statsRoutes = Router().get('/', requireAuth, requireRole('admin', 'volunteer'), async (_req, res) => {
  res.json(await overview());
});
