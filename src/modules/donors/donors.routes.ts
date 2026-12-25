import { Router } from 'express';
import { countReach, searchDonors } from './donors.service.js';
import { reachQuery, searchQuery } from './donors.validation.js';

export const donorRoutes = Router()
  .get('/', async (req, res) => {
    res.json(await searchDonors(searchQuery.parse(req.query)));
  })
  .get('/reach', async (req, res) => {
    res.json(await countReach(reachQuery.parse(req.query)));
  });
