import { Router } from 'express';
import { 
  getProducts, 
  getProductById, 
  createProduct, 
  updateProduct, 
  deleteProduct,
  uploadProductImages,
  deleteProductImage
} from '../controllers/product.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';
import { upload } from '../middlewares/upload.middleware';

const router = Router();

router.get('/', authenticateJWT, getProducts);
router.get('/:id', authenticateJWT, getProductById);
router.post('/', authenticateJWT, authorizeRoles('Admin', 'Manager'), upload.single('image'), createProduct);
router.put('/:id', authenticateJWT, authorizeRoles('Admin', 'Manager'), upload.single('image'), updateProduct);
router.delete('/:id', authenticateJWT, authorizeRoles('Admin', 'Manager'), deleteProduct);
router.post('/:id/images', authenticateJWT, authorizeRoles('Admin', 'Manager'), upload.array('images', 10), uploadProductImages);
router.delete('/:id/images/:imageId', authenticateJWT, authorizeRoles('Admin', 'Manager'), deleteProductImage);

export default router;
