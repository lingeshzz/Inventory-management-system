import { Router } from 'express';
import { getCustomers, getCustomerById, createCustomer, updateCustomer, deleteCustomer } from '../controllers/customer.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', authenticateJWT, getCustomers);
router.get('/:id', authenticateJWT, getCustomerById);
router.post('/', authenticateJWT, createCustomer);
router.put('/:id', authenticateJWT, updateCustomer);
router.delete('/:id', authenticateJWT, authorizeRoles('Admin', 'Manager'), deleteCustomer);

export default router;
