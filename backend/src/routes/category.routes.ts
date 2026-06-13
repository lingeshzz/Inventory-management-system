import { Router } from 'express';
import { getCategories, createCategory, updateCategory, deleteCategory } from '../controllers/category.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', authenticateJWT, getCategories);
router.post('/', authenticateJWT, authorizeRoles('Admin', 'Manager'), createCategory);
router.put('/:id', authenticateJWT, authorizeRoles('Admin', 'Manager'), updateCategory);
router.delete('/:id', authenticateJWT, authorizeRoles('Admin', 'Manager'), deleteCategory);

export default router;
