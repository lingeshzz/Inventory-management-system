import { Router } from 'express';
import { getWarehouses, getStockMovements, adjustStock } from '../controllers/inventory.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';

const router = Router();

router.get('/warehouses', authenticateJWT, getWarehouses);
router.get('/stock-movements', authenticateJWT, getStockMovements);
router.post('/adjustment', authenticateJWT, authorizeRoles('Admin', 'Manager'), adjustStock);

export default router;
