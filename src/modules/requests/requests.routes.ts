import { Router } from 'express';
import { requireActive, requireAuth, requireRole } from '../../middleware/auth.js';
import * as controller from './requests.controller.js';

export const requestRoutes = Router()
  // Public: pending requests only
  .get('/', controller.listOpen)
  // Everything below needs a valid JWT
  .use(requireAuth)
  .get('/mine', controller.listMine)
  .get('/all', requireRole('admin', 'volunteer'), controller.listAll)
  .post('/', requireActive, controller.create)
  .get('/:id', controller.getOne)
  .patch('/:id', controller.update)
  .delete('/:id', controller.remove)
  .patch('/:id/status', controller.setStatus)
  .post('/:id/donate', requireActive, controller.donate);
