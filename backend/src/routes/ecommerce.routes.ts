import { Router } from 'express';
import { 
  customerRegister, 
  customerLogin, 
  getCustomerMe, 
  getShopProducts, 
  getShopProductById, 
  getCart, 
  addToCart, 
  updateCart, 
  removeFromCart, 
  checkout, 
  getCustomerOrders, 
  getCustomerOrderById,
  getAdminOrders,
  updateOrderStatus
} from '../controllers/ecommerce.controller';
import { authenticateCustomerJWT, authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';

const router = Router();

// --- PUBLIC ROUTES (No auth) ---
router.post('/auth/register', customerRegister);
router.post('/auth/login', customerLogin);
router.get('/products', getShopProducts);
router.get('/products/:id', getShopProductById);

// --- CUSTOMER PROTECTED ROUTES (Customer token required) ---
router.get('/auth/me', authenticateCustomerJWT, getCustomerMe);
router.get('/cart', authenticateCustomerJWT, getCart);
router.post('/cart/add', authenticateCustomerJWT, addToCart);
router.put('/cart/update', authenticateCustomerJWT, updateCart);
router.post('/cart/remove', authenticateCustomerJWT, removeFromCart);
router.post('/orders', authenticateCustomerJWT, checkout);
router.get('/orders', authenticateCustomerJWT, getCustomerOrders);
router.get('/orders/:id', authenticateCustomerJWT, getCustomerOrderById);

// --- ADMIN PROTECTED ROUTES (Admin/Staff token required) ---
router.get('/admin/orders', authenticateJWT, authorizeRoles('Admin', 'Manager'), getAdminOrders);
router.put('/admin/orders/:id/status', authenticateJWT, authorizeRoles('Admin', 'Manager'), updateOrderStatus);

export default router;
