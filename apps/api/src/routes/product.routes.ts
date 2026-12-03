import { Router } from 'express';
import { asyncHandler } from '../middleware/async.js';
import {
  createProduct,
  deleteProduct,
  getProduct,
  listProducts,
  updateProduct,
} from '../controllers/product.controller.js';

const router = Router();

router.get('/', asyncHandler(listProducts));
router.post('/', asyncHandler(createProduct));
router.get('/:id', asyncHandler(getProduct));
router.put('/:id', asyncHandler(updateProduct));
router.delete('/:id', asyncHandler(deleteProduct));

export default router;
