import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../config/db';
import { logActivity } from '../utils/auditLogger';
import { checkProductStockAlerts } from '../utils/notificationHelper';

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_987654321_abc123';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h'; // Longer session for e-commerce customers

// --- CUSTOMER AUTHENTICATION ---

export const customerRegister = async (req: Request, res: Response, next: NextFunction) => {
  const { name, email, password, phone, address } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
  }

  try {
    // Check if customer email exists
    const [existing] = await pool.query('SELECT id FROM customers WHERE email = ?', [email]) as any[];
    if (existing.length > 0) {
      return res.status(400).json({ success: false, message: 'A customer profile with this email already exists.' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Save customer
    const [result] = await pool.query(
      'INSERT INTO customers (name, email, password_hash, phone, address) VALUES (?, ?, ?, ?, ?)',
      [name, email, hashedPassword, phone || null, address || null]
    ) as any[];

    // Auto-create a shopping cart for this new customer
    await pool.query('INSERT INTO cart (customer_id) VALUES (?)', [result.insertId]);

    res.status(201).json({
      success: true,
      message: 'Registration successful! You can now log in.'
    });
  } catch (error) {
    next(error);
  }
};

export const customerLogin = async (req: Request, res: Response, next: NextFunction) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password are required.' });
  }

  try {
    const [customers] = await pool.query(
      'SELECT id, name, email, password_hash, phone, address FROM customers WHERE email = ?',
      [email]
    ) as any[];

    if (customers.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const customer = customers[0];

    // Verify password (in case of old seeded customers with null password_hash, they cannot log in)
    if (!customer.password_hash) {
      return res.status(401).json({ success: false, message: 'Account has no login credentials. Please register a new account.' });
    }

    const isMatch = await bcrypt.compare(password, customer.password_hash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    // Generate Customer JWT token
    const token = jwt.sign(
      { id: customer.id, name: customer.name, email: customer.email, role: 'Customer' },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN as any }
    );

    res.json({
      success: true,
      message: 'Login successful!',
      token,
      customer: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        address: customer.address
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getCustomerMe = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.customer) {
    return res.status(401).json({ success: false, message: 'Not authenticated as a customer.' });
  }

  try {
    const [customers] = await pool.query(
      'SELECT id, name, email, phone, address FROM customers WHERE id = ?',
      [req.customer.id]
    ) as any[];

    if (customers.length === 0) {
      return res.status(404).json({ success: false, message: 'Customer profile not found.' });
    }

    res.json({
      success: true,
      customer: customers[0]
    });
  } catch (error) {
    next(error);
  }
};

// --- SHOP CATALOGUE & PRODUCT VIEWS ---

export const getShopProducts = async (req: Request, res: Response, next: NextFunction) => {
  const { search, category_id } = req.query;

  try {
    let whereClauses: string[] = [];
    const params: any[] = [];

    if (search) {
      whereClauses.push('(p.name LIKE ? OR p.brand LIKE ? OR p.description LIKE ?)');
      const searchPattern = `%${search}%`;
      params.push(searchPattern, searchPattern, searchPattern);
    }

    if (category_id) {
      whereClauses.push('p.category_id = ?');
      params.push(parseInt(category_id as string, 10));
    }

    const whereSql = whereClauses.length > 0 ? 'WHERE ' + whereClauses.join(' AND ') : '';

    const dataSql = `
      SELECT p.id, p.name, p.sku, p.brand, p.selling_price, p.quantity, p.image_path, p.description, c.name as category_name
      FROM products p
      JOIN categories c ON p.category_id = c.id
      ${whereSql}
      ORDER BY p.name ASC
    `;

    const [products] = await pool.query(dataSql, params) as any[];

    res.json({
      success: true,
      data: products
    });
  } catch (error) {
    next(error);
  }
};

export const getShopProductById = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;

  try {
    const [products] = await pool.query(
      `SELECT p.id, p.name, p.sku, p.brand, p.selling_price, p.quantity, p.image_path, p.description, c.name as category_name
       FROM products p
       JOIN categories c ON p.category_id = c.id
       WHERE p.id = ?`,
      [id]
    ) as any[];

    if (products.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const product = products[0];

    // Fetch additional product images
    const [images] = await pool.query(
      'SELECT id, image_path FROM product_images WHERE product_id = ? ORDER BY id ASC',
      [id]
    ) as any[];

    res.json({
      success: true,
      data: {
        ...product,
        additional_images: images
      }
    });
  } catch (error) {
    next(error);
  }
};

// --- CUSTOMER CART MANAGEMENT ---

export const getCart = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.customer) {
    return res.status(401).json({ success: false, message: 'Not authenticated.' });
  }

  const customerId = req.customer.id;

  try {
    // Get or create cart for customer
    let [carts] = await pool.query('SELECT id FROM cart WHERE customer_id = ?', [customerId]) as any[];
    let cartId;

    if (carts.length === 0) {
      const [result] = await pool.query('INSERT INTO cart (customer_id) VALUES (?)', [customerId]) as any[];
      cartId = result.insertId;
    } else {
      cartId = carts[0].id;
    }

    // Fetch cart items
    const [items] = await pool.query(
      `SELECT ci.id, ci.product_id, ci.quantity, p.name, p.sku, p.brand, p.selling_price, p.quantity as stock_qty, p.image_path
       FROM cart_items ci
       JOIN products p ON ci.product_id = p.id
       WHERE ci.cart_id = ?`,
      [cartId]
    ) as any[];

    res.json({
      success: true,
      data: {
        cart_id: cartId,
        items
      }
    });
  } catch (error) {
    next(error);
  }
};

export const addToCart = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.customer) {
    return res.status(401).json({ success: false, message: 'Not authenticated.' });
  }

  const customerId = req.customer.id;
  const { product_id, quantity } = req.body;

  if (!product_id || quantity <= 0) {
    return res.status(400).json({ success: false, message: 'Valid product ID and quantity > 0 are required.' });
  }

  try {
    // Verify product exists and check inventory
    const [products] = await pool.query('SELECT id, name, quantity FROM products WHERE id = ?', [product_id]) as any[];
    if (products.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    const product = products[0];

    if (product.quantity < quantity) {
      return res.status(400).json({ success: false, message: `Insufficient stock. Maximum available: ${product.quantity}` });
    }

    // Get cart
    let [carts] = await pool.query('SELECT id FROM cart WHERE customer_id = ?', [customerId]) as any[];
    let cartId;
    if (carts.length === 0) {
      const [result] = await pool.query('INSERT INTO cart (customer_id) VALUES (?)', [customerId]) as any[];
      cartId = result.insertId;
    } else {
      cartId = carts[0].id;
    }

    // Check if item already in cart
    const [existing] = await pool.query(
      'SELECT id, quantity FROM cart_items WHERE cart_id = ? AND product_id = ?',
      [cartId, product_id]
    ) as any[];

    if (existing.length > 0) {
      const newQty = existing[0].quantity + quantity;
      if (product.quantity < newQty) {
        return res.status(400).json({ success: false, message: `Cannot add more. Total in cart: ${existing[0].quantity}. Stock available: ${product.quantity}` });
      }
      await pool.query(
        'UPDATE cart_items SET quantity = ? WHERE id = ?',
        [newQty, existing[0].id]
      );
    } else {
      await pool.query(
        'INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)',
        [cartId, product_id, quantity]
      );
    }

    res.json({
      success: true,
      message: `Added "${product.name}" to cart.`
    });
  } catch (error) {
    next(error);
  }
};

export const updateCart = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.customer) {
    return res.status(401).json({ success: false, message: 'Not authenticated.' });
  }

  const customerId = req.customer.id;
  const { product_id, quantity } = req.body;

  if (!product_id || quantity <= 0) {
    return res.status(400).json({ success: false, message: 'Valid product ID and quantity > 0 are required.' });
  }

  try {
    const [products] = await pool.query('SELECT name, quantity FROM products WHERE id = ?', [product_id]) as any[];
    if (products.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }
    const product = products[0];

    if (product.quantity < quantity) {
      return res.status(400).json({ success: false, message: `Insufficient stock. Available: ${product.quantity}` });
    }

    // Get cart
    const [carts] = await pool.query('SELECT id FROM cart WHERE customer_id = ?', [customerId]) as any[];
    if (carts.length === 0) {
      return res.status(400).json({ success: false, message: 'Cart not found.' });
    }
    const cartId = carts[0].id;

    await pool.query(
      'UPDATE cart_items SET quantity = ? WHERE cart_id = ? AND product_id = ?',
      [quantity, cartId, product_id]
    );

    res.json({
      success: true,
      message: `Updated "${product.name}" quantity to ${quantity}.`
    });
  } catch (error) {
    next(error);
  }
};

export const removeFromCart = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.customer) {
    return res.status(401).json({ success: false, message: 'Not authenticated.' });
  }

  const customerId = req.customer.id;
  const { product_id } = req.body;

  try {
    const [carts] = await pool.query('SELECT id FROM cart WHERE customer_id = ?', [customerId]) as any[];
    if (carts.length === 0) {
      return res.status(400).json({ success: false, message: 'Cart not found.' });
    }
    const cartId = carts[0].id;

    await pool.query(
      'DELETE FROM cart_items WHERE cart_id = ? AND product_id = ?',
      [cartId, product_id]
    );

    res.json({
      success: true,
      message: 'Item removed from cart.'
    });
  } catch (error) {
    next(error);
  }
};

// --- CUSTOMER CHECKOUT (PLACE ORDER) ---

export const checkout = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.customer) {
    return res.status(401).json({ success: false, message: 'Not authenticated.' });
  }

  const customerId = req.customer.id;
  const { shipping_address, payment_method, discount, tax, warehouse_id } = req.body;

  if (!shipping_address) {
    return res.status(400).json({ success: false, message: 'Shipping address is required.' });
  }

  // Use selected warehouse, or fall back to default Central Warehouse (ID: 1)
  const orderWarehouseId = parseInt(warehouse_id as string, 10) || 1;

  const dbConnection = await pool.getConnection();

  try {
    await dbConnection.beginTransaction();

    // 1. Get Cart
    const [carts] = await dbConnection.query('SELECT id FROM cart WHERE customer_id = ?', [customerId]) as any[];
    if (carts.length === 0) {
      await dbConnection.rollback();
      return res.status(400).json({ success: false, message: 'Your shopping cart is empty.' });
    }
    const cartId = carts[0].id;

    // 2. Get Cart Items
    const [cartItems] = await dbConnection.query(
      `SELECT ci.product_id, ci.quantity, p.name, p.sku, p.selling_price
       FROM cart_items ci
       JOIN products p ON ci.product_id = p.id
       WHERE ci.cart_id = ?`,
      [cartId]
    ) as any[];

    if (cartItems.length === 0) {
      await dbConnection.rollback();
      return res.status(400).json({ success: false, message: 'Your shopping cart is empty.' });
    }

    // 3. Verify Stock and calculate subtotal
    let subtotal = 0;
    for (const item of cartItems) {
      // Check stock specifically in selected Warehouse
      const [whStock] = await dbConnection.query(
        'SELECT quantity FROM warehouse_stock WHERE product_id = ? AND warehouse_id = ?',
        [item.product_id, orderWarehouseId]
      ) as any[];

      const availableQty = whStock.length > 0 ? whStock[0].quantity : 0;
      if (availableQty < item.quantity) {
        await dbConnection.rollback();
        return res.status(400).json({
          success: false,
          message: `Insufficient inventory for "${item.name}" in selected warehouse. Available: ${availableQty}, requested: ${item.quantity}.`
        });
      }

      subtotal += item.quantity * parseFloat(item.selling_price);
    }

    const discountAmount = parseFloat(discount as string) || 0.00;
    const taxAmount = parseFloat(tax as string) || 0.00;
    const totalAmount = subtotal - discountAmount + taxAmount;

    // 4. Create Order Number
    const uniqueSuffix = Date.now().toString().slice(-6);
    const orderNumber = `ORD-${uniqueSuffix}-${Math.floor(100 + Math.random() * 900)}`;

    // 5. Insert Order
    const [orderResult] = await dbConnection.query(
      `INSERT INTO orders (order_number, customer_id, warehouse_id, status, discount, tax, total_amount, shipping_address, payment_method) 
       VALUES (?, ?, ?, 'Pending', ?, ?, ?, ?, ?)`,
      [orderNumber, customerId, orderWarehouseId, discountAmount, taxAmount, totalAmount, shipping_address, payment_method || 'Card']
    ) as any[];

    const orderId = orderResult.insertId;

    // 6. Insert Order Items & deduct stock
    for (const item of cartItems) {
      // Create order item
      await dbConnection.query(
        'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)',
        [orderId, item.product_id, item.quantity, item.selling_price]
      );

      // Decrement warehouse stock
      await dbConnection.query(
        'UPDATE warehouse_stock SET quantity = quantity - ? WHERE product_id = ? AND warehouse_id = ?',
        [item.quantity, item.product_id, orderWarehouseId]
      );

      // Decrement global cached product stock
      await dbConnection.query(
        'UPDATE products SET quantity = quantity - ? WHERE id = ?',
        [item.quantity, item.product_id]
      );

      // Create Stock Movement log
      await dbConnection.query(
        `INSERT INTO stock_movements (product_id, warehouse_id, movement_type, quantity, reference_id, reference_type, description) 
         VALUES (?, ?, 'Stock Out', ?, ?, 'Sale', ?)`,
        [item.product_id, orderWarehouseId, -item.quantity, orderId, `E-Commerce Checkout Order ${orderNumber}`]
      );
    }

    // 7. Empty customer cart items
    await dbConnection.query('DELETE FROM cart_items WHERE cart_id = ?', [cartId]);

    await dbConnection.commit();

    // 8. Re-check low stock notifications outside transaction
    for (const item of cartItems) {
      await checkProductStockAlerts(item.product_id);
    }

    res.status(201).json({
      success: true,
      message: 'Order placed successfully!',
      data: {
        id: orderId,
        order_number: orderNumber,
        total_amount: totalAmount,
        status: 'Pending'
      }
    });
  } catch (error) {
    await dbConnection.rollback();
    next(error);
  } finally {
    dbConnection.release();
  }
};

// --- CUSTOMER ORDER HISTORY ---

export const getCustomerOrders = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.customer) {
    return res.status(401).json({ success: false, message: 'Not authenticated.' });
  }

  const customerId = req.customer.id;

  try {
    const [orders] = await pool.query(
      `SELECT o.*, w.name as warehouse_name 
       FROM orders o
       JOIN warehouses w ON o.warehouse_id = w.id
       WHERE o.customer_id = ? 
       ORDER BY o.order_date DESC`,
      [customerId]
    ) as any[];

    res.json({
      success: true,
      data: orders
    });
  } catch (error) {
    next(error);
  }
};

export const getCustomerOrderById = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.customer) {
    return res.status(401).json({ success: false, message: 'Not authenticated.' });
  }

  const customerId = req.customer.id;
  const { id } = req.params;

  try {
    const [orders] = await pool.query(
      `SELECT o.*, w.name as warehouse_name, c.name as customer_name, c.email as customer_email, c.phone as customer_phone
       FROM orders o
       JOIN warehouses w ON o.warehouse_id = w.id
       JOIN customers c ON o.customer_id = c.id
       WHERE o.id = ? AND o.customer_id = ?`,
      [id, customerId]
    ) as any[];

    if (orders.length === 0) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const order = orders[0];

    // Fetch items
    const [items] = await pool.query(
      `SELECT oi.*, p.name as product_name, p.sku as product_sku, p.unit_type
       FROM order_items oi
       JOIN products p ON oi.product_id = p.id
       WHERE oi.order_id = ?`,
      [id]
    ) as any[];

    res.json({
      success: true,
      data: {
        ...order,
        items
      }
    });
  } catch (error) {
    next(error);
  }
};

// --- ADMIN ORDER MANAGEMENT ---

export const getAdminOrders = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [orders] = await pool.query(
      `SELECT o.*, w.name as warehouse_name, c.name as customer_name, c.email as customer_email
       FROM orders o
       JOIN warehouses w ON o.warehouse_id = w.id
       JOIN customers c ON o.customer_id = c.id
       ORDER BY o.order_date DESC`
    ) as any[];

    res.json({
      success: true,
      data: orders
    });
  } catch (error) {
    next(error);
  }
};

export const updateOrderStatus = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;
  const { status } = req.body;

  const validStatuses = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid order status parameter.' });
  }

  const dbConnection = await pool.getConnection();

  try {
    await dbConnection.beginTransaction();

    // Get order details
    const [orders] = await dbConnection.query('SELECT * FROM orders WHERE id = ?', [id]) as any[];
    if (orders.length === 0) {
      await dbConnection.rollback();
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const order = orders[0];
    const oldStatus = order.status;

    if (oldStatus === status) {
      await dbConnection.rollback();
      return res.json({ success: true, message: 'Order status is already set to ' + status });
    }

    // Update status
    await dbConnection.query('UPDATE orders SET status = ? WHERE id = ?', [status, id]);

    // Handle cancellation: RESTORE STOCK
    if (status === 'Cancelled' && oldStatus !== 'Cancelled') {
      // Get order items
      const [items] = await dbConnection.query('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [id]) as any[];

      for (const item of items) {
        // Increment warehouse stock
        await dbConnection.query(
          'UPDATE warehouse_stock SET quantity = quantity + ? WHERE product_id = ? AND warehouse_id = ?',
          [item.quantity, item.product_id, order.warehouse_id]
        );

        // Increment cached global product stock
        await dbConnection.query(
          'UPDATE products SET quantity = quantity + ? WHERE id = ?',
          [item.quantity, item.product_id]
        );

        // Create Counter Stock Movement log
        await dbConnection.query(
          `INSERT INTO stock_movements (product_id, warehouse_id, movement_type, quantity, reference_id, reference_type, description) 
           VALUES (?, ?, 'Stock In', ?, ?, 'Adjustment', ?)`,
          [item.product_id, order.warehouse_id, item.quantity, id, `Cancelled E-Commerce Order ${order.order_number} Restocked`]
        );
      }
    }
    // Handle reverse-cancellation: (in case transitioned from Cancelled back to Pending/Processing)
    else if (oldStatus === 'Cancelled' && status !== 'Cancelled') {
      const [items] = await dbConnection.query('SELECT product_id, quantity FROM order_items WHERE order_id = ?', [id]) as any[];

      for (const item of items) {
        // Decrement warehouse stock
        await dbConnection.query(
          'UPDATE warehouse_stock SET quantity = quantity - ? WHERE product_id = ? AND warehouse_id = ?',
          [item.quantity, item.product_id, order.warehouse_id]
        );

        // Decrement cached global product stock
        await dbConnection.query(
          'UPDATE products SET quantity = quantity - ? WHERE id = ?',
          [item.quantity, item.product_id]
        );

        // Create Stock Movement log
        await dbConnection.query(
          `INSERT INTO stock_movements (product_id, warehouse_id, movement_type, quantity, reference_id, reference_type, description) 
           VALUES (?, ?, 'Stock Out', ?, ?, 'Sale', ?)`,
          [item.product_id, order.warehouse_id, -item.quantity, id, `Re-opened E-Commerce Order ${order.order_number}`]
        );
      }
    }

    await dbConnection.commit();

    // Log Activity (requires authenticated Admin/Staff from request user)
    if (req.user) {
      await logActivity(
        req.user.id,
        req.user.email,
        'Update Order Status',
        'Orders',
        `Changed order status of "${order.order_number}" from "${oldStatus}" to "${status}".`,
        req.ip || '127.0.0.1'
      );
    }

    res.json({
      success: true,
      message: `Order status updated to "${status}" successfully!`
    });
  } catch (error) {
    await dbConnection.rollback();
    next(error);
  } finally {
    dbConnection.release();
  }
};
