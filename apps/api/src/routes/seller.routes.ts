import { Router } from 'express';
import { asyncHandler } from '../middleware/async.js';
import {
  createSeller,
  deleteSeller,
  getSeller,
  listSellers,
  updateSeller,
} from '../controllers/seller.controller.js';

const router = Router();

router.get('/', asyncHandler(listSellers));
router.post('/', asyncHandler(createSeller));
router.get('/:id', asyncHandler(getSeller));
router.put('/:id', asyncHandler(updateSeller));
router.delete('/:id', asyncHandler(deleteSeller));

export default router;
