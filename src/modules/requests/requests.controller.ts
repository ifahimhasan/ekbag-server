import type { RequestHandler } from 'express';
import { currentUser } from '../../middleware/auth.js';
import { objectId } from '../../utils/validation.js';
import * as service from './requests.service.js';
import { createBody, listQuery, publicQuery, statusBody, updateBody } from './requests.validation.js';

export const listOpen: RequestHandler = async (req, res) => {
  res.json(await service.listOpen(publicQuery.parse(req.query)));
};

export const listMine: RequestHandler = async (req, res) => {
  res.json(await service.listMine(currentUser(req), listQuery.parse(req.query)));
};

export const listAll: RequestHandler = async (req, res) => {
  res.json(await service.listAll(listQuery.parse(req.query)));
};

export const getOne: RequestHandler = async (req, res) => {
  res.json(await service.getOne(currentUser(req), objectId.parse(req.params.id)));
};

export const create: RequestHandler = async (req, res) => {
  res.status(201).json(await service.create(currentUser(req), createBody.parse(req.body)));
};

export const update: RequestHandler = async (req, res) => {
  res.json(await service.update(currentUser(req), objectId.parse(req.params.id), updateBody.parse(req.body)));
};

export const remove: RequestHandler = async (req, res) => {
  await service.remove(currentUser(req), objectId.parse(req.params.id));
  res.status(204).end();
};

export const setStatus: RequestHandler = async (req, res) => {
  const { status } = statusBody.parse(req.body);
  res.json(await service.setStatus(currentUser(req), objectId.parse(req.params.id), status));
};

export const donate: RequestHandler = async (req, res) => {
  res.json(await service.donate(currentUser(req), objectId.parse(req.params.id)));
};
