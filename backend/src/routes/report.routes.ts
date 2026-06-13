import { Router } from 'express';
import {
  getDashboardSummary,
  getInventoryReport,
  getSalesReport,
  getPurchaseReport,
  getSupplierReport,
  getCustomerReport,
  getProfitLossReport
} from '../controllers/report.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';

const router = Router();

router.get('/dashboard', authenticateJWT, getDashboardSummary);
router.get('/inventory', authenticateJWT, authorizeRoles('Admin', 'Manager'), getInventoryReport);
router.get('/sales', authenticateJWT, authorizeRoles('Admin', 'Manager'), getSalesReport);
router.get('/purchases', authenticateJWT, authorizeRoles('Admin', 'Manager'), getPurchaseReport);
router.get('/suppliers', authenticateJWT, authorizeRoles('Admin', 'Manager'), getSupplierReport);
router.get('/customers', authenticateJWT, authorizeRoles('Admin', 'Manager'), getCustomerReport);
router.get('/profit-loss', authenticateJWT, authorizeRoles('Admin', 'Manager'), getProfitLossReport);

export default router;
