import { Router } from 'express';
import { z } from 'zod';
import { currentUser, requireAuth } from '../../middleware/auth.js';
import { pageQuery } from '../../utils/pagination.js';
import { confirmPayment, createIntent, listFundings } from './fundings.service.js';
import { confirmBody, intentBody } from './fundings.validation.js';

const listQuery = z.object(pageQuery);

export const fundingRoutes = Router()
  .use(requireAuth)
  .get('/', async (req, res) => {
    const { page, limit } = listQuery.parse(req.query);
    res.json(await listFundings(page, limit));
  })
  .post('/intent', async (req, res) => {
    res.status(201).json(await createIntent(currentUser(req), intentBody.parse(req.body).amount));
  })
  .post('/confirm', async (req, res) => {
    res.json(await confirmPayment(currentUser(req), confirmBody.parse(req.body).paymentIntentId));
  });
