import { Router } from 'express';
import { getSales, getSaleById, createSale } from '../controllers/sale.controller';
import { authenticateJWT } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', authenticateJWT, getSales);
router.get('/:id', authenticateJWT, getSaleById);
router.post('/', authenticateJWT, createSale);

export default router;
