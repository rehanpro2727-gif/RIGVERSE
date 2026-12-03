import { Router } from 'express';
import { asyncHandler } from '../middleware/async.js';
import {
  createPriceRecord,
  deletePriceRecord,
  getPriceRecord,
  listPriceRecords,
} from '../controllers/price.controller.js';

const router = Router();

router.get('/', asyncHandler(listPriceRecords));
router.post('/', asyncHandler(createPriceRecord));
router.get('/:id', asyncHandler(getPriceRecord));
router.delete('/:id', asyncHandler(deletePriceRecord));

export default router;
