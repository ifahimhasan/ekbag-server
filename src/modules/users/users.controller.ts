import type { RequestHandler } from 'express';
import { currentUser } from '../../middleware/auth.js';
import { objectId } from '../../utils/validation.js';
import * as service from './users.service.js';
import { profileBody, roleBody, statusBody, userListQuery } from './users.validation.js';

export const me: RequestHandler = (req, res) => {
  res.json(service.toUser(currentUser(req)));
};

export const updateMe: RequestHandler = async (req, res) => {
  res.json(await service.updateProfile(currentUser(req), profileBody.parse(req.body)));
};

export const list: RequestHandler = async (req, res) => {
  res.json(await service.listUsers(userListQuery.parse(req.query)));
};

export const updateStatus: RequestHandler = async (req, res) => {
  const { status } = statusBody.parse(req.body);
  res.json(await service.setStatus(currentUser(req), objectId.parse(req.params.id), status));
};

export const updateRole: RequestHandler = async (req, res) => {
  const { role } = roleBody.parse(req.body);
  res.json(await service.setRole(currentUser(req), objectId.parse(req.params.id), role));
};
