import { Request, Response, NextFunction } from 'express';
import pool from '../config/db';
import { logActivity } from '../utils/auditLogger';
import { checkProductStockAlerts } from '../utils/notificationHelper';

// Get all sales invoices
export const getSales = async (req: Request, res: Response, next: NextFunction) => {
  const { search, customer_id, warehouse_id, payment_method } = req.query;

  try {
    let sql = `
      SELECT s.*, c.name as customer_name, w.name as warehouse_name 
      FROM sales s
      JOIN customers c ON s.customer_id = c.id
      JOIN warehouses w ON s.warehouse_id = w.id
    `;
    const whereClauses: string[] = [];
    const params: any[] = [];

    if (search) {
      whereClauses.push('(s.invoice_number LIKE ?)');
      params.push(`%${search}%`);
    }

    if (customer_id) {
      whereClauses.push('s.customer_id = ?');
      params.push(parseInt(customer_id as string, 10));
    }

    if (warehouse_id) {
      whereClauses.push('s.warehouse_id = ?');
      params.push(parseInt(warehouse_id as string, 10));
    }

    if (payment_method) {
      whereClauses.push('s.payment_method = ?');
      params.push(payment_method as string);
    }

    if (whereClauses.length > 0) {
      sql += ' WHERE ' + whereClauses.join(' AND ');
    }

    sql += ' ORDER BY s.sale_date DESC';

    const [sales] = await pool.query(sql, params);
    res.json({ success: true, data: sales });
  } catch (error) {
    next(error);
  }
};

// Get single sales invoice details (including items)
export const getSaleById = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;

  try {
    const [sales] = await pool.query(
      `SELECT s.*, c.name as customer_name, c.email as customer_email, c.phone as customer_phone, c.address as customer_address,
              w.name as warehouse_name, w.location as warehouse_location 
       FROM sales s
       JOIN customers c ON s.customer_id = c.id
       JOIN warehouses w ON s.warehouse_id = w.id
       WHERE s.id = ?`,
      [id]
    ) as any[];

    if (sales.length === 0) {
      return res.status(404).json({ success: false, message: 'Sales invoice not found.' });
    }

    const sale = sales[0];

    // Fetch items in the invoice
    const [items] = await pool.query(
      `SELECT si.*, pr.name as product_name, pr.sku as product_sku, pr.unit_type 
       FROM sale_items si
       JOIN products pr ON si.product_id = pr.id
       WHERE si.sale_id = ?`,
      [id]
    ) as any[];

    res.json({
      success: true,
      data: {
        ...sale,
        items
      }
    });
  } catch (error) {
    next(error);
  }
};

// Create a Sales Invoice (Stock Out)
export const createSale = async (req: Request, res: Response, next: NextFunction) => {
  const {
    customer_id,
    warehouse_id,
    discount, // Numerical discount amount
    tax,      // Numerical tax amount
    payment_method,
    items // Array of { product_id, quantity, selling_price }
  } = req.body;

  if (!customer_id || !warehouse_id || !items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, message: 'Customer, target warehouse, and at least one product item are required.' });
  }

  const connection = await pool.getConnection();

  try {
    // Start transaction
    await connection.beginTransaction();

    // 1. Verify customer and warehouse exist
    const [customer] = await connection.query('SELECT name FROM customers WHERE id = ?', [customer_id]) as any[];
    if (customer.length === 0) {
      throw new Error(`Customer with ID ${customer_id} not found.`);
    }

    const [warehouse] = await connection.query('SELECT name FROM warehouses WHERE id = ?', [warehouse_id]) as any[];
    if (warehouse.length === 0) {
      throw new Error(`Warehouse with ID ${warehouse_id} not found.`);
    }

    // 2. Perform Stock Validation for all items before writing any data
    for (const item of items) {
      const { product_id, quantity } = item;
      if (!product_id || !quantity || quantity <= 0) {
        throw new Error('Invalid sale item details. Quantity must be greater than 0.');
      }

      // Check stock in the warehouse
      const [warehouseStock] = await connection.query(
        'SELECT quantity FROM warehouse_stock WHERE product_id = ? AND warehouse_id = ? FOR UPDATE',
        [product_id, warehouse_id]
      ) as any[];

      const availableQuantity = warehouseStock.length > 0 ? warehouseStock[0].quantity : 0;
      if (availableQuantity < quantity) {
        // Find product name for user-friendly message
        const [productInfo] = await connection.query('SELECT name, sku FROM products WHERE id = ?', [product_id]) as any[];
        const productName = productInfo.length > 0 ? productInfo[0].name : `Product ID ${product_id}`;
        throw new Error(`Insufficient stock for "${productName}" in warehouse "${warehouse[0].name}". Requested: ${quantity}, Available: ${availableQuantity}.`);
      }
    }

    // 3. Generate unique invoice number
    const uniqueSuffix = Date.now().toString().slice(-6);
    const invoice_number = `INV-${uniqueSuffix}`;

    // 4. Calculate total amount
    let subtotal = 0;
    for (const item of items) {
      subtotal += item.quantity * item.selling_price;
    }

    const discountAmount = Number(discount) || 0.00;
    const taxAmount = Number(tax) || 0.00;
    const total_amount = subtotal - discountAmount + taxAmount;

    // 5. Insert Sale Main Record
    const [saleResult] = await connection.query(
      `INSERT INTO sales (invoice_number, customer_id, warehouse_id, discount, tax, total_amount, payment_method) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [invoice_number, customer_id, warehouse_id, discountAmount, taxAmount, total_amount, payment_method || 'Cash']
    ) as any[];

    const saleId = saleResult.insertId;

    // 6. Process items and deduct inventory
    for (const item of items) {
      const { product_id, quantity, selling_price } = item;

      // a. Insert Sale Item
      await connection.query(
        'INSERT INTO sale_items (sale_id, product_id, quantity, selling_price) VALUES (?, ?, ?, ?)',
        [saleId, product_id, quantity, selling_price]
      );

      // b. Deduct stock from warehouse_stock
      await connection.query(
        'UPDATE warehouse_stock SET quantity = quantity - ? WHERE product_id = ? AND warehouse_id = ?',
        [quantity, product_id, warehouse_id]
      );

      // c. Deduct stock from global cached products.quantity
      await connection.query(
        'UPDATE products SET quantity = quantity - ? WHERE id = ?',
        [quantity, product_id]
      );

      // d. Deduct from batches using FIFO (First In First Out) by expiry date, then batch id
      let remainingToDeduct = quantity;
      const [batches] = await connection.query(
        `SELECT id, quantity FROM product_batches 
         WHERE product_id = ? AND warehouse_id = ? AND quantity > 0 
         ORDER BY expiry_date ASC, id ASC FOR UPDATE`,
        [product_id, warehouse_id]
      ) as any[];

      for (const batch of batches) {
        if (remainingToDeduct <= 0) break;

        if (batch.quantity >= remainingToDeduct) {
          await connection.query(
            'UPDATE product_batches SET quantity = quantity - ? WHERE id = ?',
            [remainingToDeduct, batch.id]
          );
          remainingToDeduct = 0;
        } else {
          await connection.query(
            'UPDATE product_batches SET quantity = 0 WHERE id = ?',
            [batch.id]
          );
          remainingToDeduct -= batch.quantity;
        }
      }

      // e. Log Stock Movement
      await connection.query(
        `INSERT INTO stock_movements (product_id, warehouse_id, movement_type, quantity, reference_id, reference_type, description) 
         VALUES (?, ?, 'Stock Out', ?, ?, 'Sale', ?)`,
        [
          product_id,
          warehouse_id,
          -quantity, // Negative for stock out
          saleId,
          'Sale',
          `Stock out via Sales Invoice ${invoice_number}. Sold at: $${selling_price}.`
        ]
      );
    }

    // Commit Transaction
    await connection.commit();

    // Log Activity
    if (req.user) {
      await logActivity(
        req.user.id,
        req.user.email,
        'Create Sales Invoice',
        'Sales',
        `Created sales invoice ${invoice_number} for customer ${customer[0].name}. Total items: ${items.length}, total sale: $${total_amount.toFixed(2)}.`,
        req.ip || '127.0.0.1'
      );
    }

    // Check alerts asynchronously for all items
    for (const item of items) {
      await checkProductStockAlerts(item.product_id);
    }

    res.status(201).json({
      success: true,
      message: 'Sales invoice created successfully and stock reduced!',
      data: {
        id: saleId,
        invoice_number,
        total_amount,
        payment_method: payment_method || 'Cash'
      }
    });
  } catch (error: any) {
    // Rollback transaction on failure
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};
