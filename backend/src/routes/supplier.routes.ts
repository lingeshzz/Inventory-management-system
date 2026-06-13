import { Router } from 'express';
import { getSuppliers, getSupplierById, createSupplier, updateSupplier, deleteSupplier } from '../controllers/supplier.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', authenticateJWT, getSuppliers);
router.get('/:id', authenticateJWT, getSupplierById);
router.post('/', authenticateJWT, authorizeRoles('Admin', 'Manager'), createSupplier);
router.put('/:id', authenticateJWT, authorizeRoles('Admin', 'Manager'), updateSupplier);
router.delete('/:id', authenticateJWT, authorizeRoles('Admin', 'Manager'), deleteSupplier);

export default router;
