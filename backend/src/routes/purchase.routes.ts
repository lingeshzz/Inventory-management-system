import { Router } from 'express';
import { getPurchases, getPurchaseById, createPurchase } from '../controllers/purchase.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', authenticateJWT, getPurchases);
router.get('/:id', authenticateJWT, getPurchaseById);
router.post('/', authenticateJWT, authorizeRoles('Admin', 'Manager'), createPurchase);

export default router;
