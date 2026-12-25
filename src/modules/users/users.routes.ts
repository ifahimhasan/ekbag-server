import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import * as controller from './users.controller.js';

export const userRoutes = Router()
  .use(requireAuth)
  .get('/me', controller.me)
  .patch('/me', controller.updateMe)
  .use(requireRole('admin'))
  .get('/', controller.list)
  .patch('/:id/status', controller.updateStatus)
  .patch('/:id/role', controller.updateRole);
