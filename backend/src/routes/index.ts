import { Router } from 'express';
import authRoutes from './auth.routes';
import categoryRoutes from './category.routes';
import productRoutes from './product.routes';
import supplierRoutes from './supplier.routes';
import customerRoutes from './customer.routes';
import purchaseRoutes from './purchase.routes';
import saleRoutes from './sale.routes';
import inventoryRoutes from './inventory.routes';
import reportRoutes from './report.routes';
import notificationRoutes from './notification.routes';
import auditLogRoutes from './auditLog.routes';
import ecommerceRoutes from './ecommerce.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/categories', categoryRoutes);
router.use('/products', productRoutes);
router.use('/suppliers', supplierRoutes);
router.use('/customers', customerRoutes);
router.use('/purchases', purchaseRoutes);
router.use('/sales', saleRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/reports', reportRoutes);
router.use('/notifications', notificationRoutes);
router.use('/audit-logs', auditLogRoutes);
router.use('/ecommerce', ecommerceRoutes);

export default router;
