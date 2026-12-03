import { Router } from 'express';
import { asyncHandler } from '../middleware/async.js';
import {
  createBuild,
  deleteBuild,
  getBuild,
  listBuilds,
  updateBuild,
} from '../controllers/build.controller.js';

const router = Router();

router.get('/', asyncHandler(listBuilds));
router.post('/', asyncHandler(createBuild));
router.get('/:id', asyncHandler(getBuild));
router.put('/:id', asyncHandler(updateBuild));
router.delete('/:id', asyncHandler(deleteBuild));

export default router;
