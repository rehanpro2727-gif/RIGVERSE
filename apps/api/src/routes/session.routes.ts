import { Router } from 'express';
import { asyncHandler } from '../middleware/async.js';
import {
  createSession,
  deleteSession,
  getSession,
  listSessions,
  updateSession,
} from '../controllers/session.controller.js';

const router = Router();

router.get('/', asyncHandler(listSessions));
router.post('/', asyncHandler(createSession));
router.get('/:id', asyncHandler(getSession));
router.put('/:id', asyncHandler(updateSession));
router.delete('/:id', asyncHandler(deleteSession));

export default router;
