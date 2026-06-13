import { Request, Response, NextFunction } from 'express';
import pool from '../config/db';
import { logActivity } from '../utils/auditLogger';
import { checkProductStockAlerts } from '../utils/notificationHelper';

// Get all purchase orders (with supplier & warehouse names)
export const getPurchases = async (req: Request, res: Response, next: NextFunction) => {
  const { search, supplier_id, warehouse_id, payment_status } = req.query;

  try {
    let sql = `
      SELECT p.*, s.name as supplier_name, w.name as warehouse_name 
      FROM purchases p
      JOIN suppliers s ON p.supplier_id = s.id
      JOIN warehouses w ON p.warehouse_id = w.id
    `;
    const whereClauses: string[] = [];
    const params: any[] = [];

    if (search) {
      whereClauses.push('(p.purchase_number LIKE ? OR p.invoice_number LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    if (supplier_id) {
      whereClauses.push('p.supplier_id = ?');
      params.push(parseInt(supplier_id as string, 10));
    }

    if (warehouse_id) {
      whereClauses.push('p.warehouse_id = ?');
      params.push(parseInt(warehouse_id as string, 10));
    }

    if (payment_status) {
      whereClauses.push('p.payment_status = ?');
      params.push(payment_status as string);
    }

    if (whereClauses.length > 0) {
      sql += ' WHERE ' + whereClauses.join(' AND ');
    }

    sql += ' ORDER BY p.purchase_date DESC';

    const [purchases] = await pool.query(sql, params);
    res.json({ success: true, data: purchases });
  } catch (error) {
    next(error);
  }
};

// Get single purchase order details (including items)
export const getPurchaseById = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;

  try {
    const [purchases] = await pool.query(
      `SELECT p.*, s.name as supplier_name, s.company_name as supplier_company, 
              w.name as warehouse_name, w.location as warehouse_location 
       FROM purchases p
       JOIN suppliers s ON p.supplier_id = s.id
       JOIN warehouses w ON p.warehouse_id = w.id
       WHERE p.id = ?`,
      [id]
    ) as any[];

    if (purchases.length === 0) {
      return res.status(404).json({ success: false, message: 'Purchase order not found.' });
    }

    const purchase = purchases[0];

    // Fetch items in the purchase order
    const [items] = await pool.query(
      `SELECT pi.*, pr.name as product_name, pr.sku as product_sku, pr.unit_type 
       FROM purchase_items pi
       JOIN products pr ON pi.product_id = pr.id
       WHERE pi.purchase_id = ?`,
      [id]
    ) as any[];

    res.json({
      success: true,
      data: {
        ...purchase,
        items
      }
    });
  } catch (error) {
    next(error);
  }
};

// Create a Purchase Order (Stock In)
export const createPurchase = async (req: Request, res: Response, next: NextFunction) => {
  const {
    supplier_id,
    warehouse_id,
    invoice_number,
    payment_status,
    items // Array of { product_id, quantity, cost_price, batch_number, expiry_date }
  } = req.body;

  if (!supplier_id || !warehouse_id || !items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, message: 'Supplier, target warehouse, and at least one product item are required.' });
  }

  const connection = await pool.getConnection();

  try {
    // Start transaction
    await connection.beginTransaction();

    // 1. Verify supplier and warehouse exist
    const [supplier] = await connection.query('SELECT name FROM suppliers WHERE id = ?', [supplier_id]) as any[];
    if (supplier.length === 0) {
      throw new Error(`Supplier with ID ${supplier_id} not found.`);
    }

    const [warehouse] = await connection.query('SELECT name FROM warehouses WHERE id = ?', [warehouse_id]) as any[];
    if (warehouse.length === 0) {
      throw new Error(`Warehouse with ID ${warehouse_id} not found.`);
    }

    // 2. Generate unique purchase order number
    const uniqueSuffix = Date.now().toString().slice(-6);
    const purchase_number = `PO-${uniqueSuffix}`;

    // 3. Calculate total cost amount
    let total_amount = 0;
    for (const item of items) {
      if (!item.product_id || !item.quantity || item.quantity <= 0 || !item.cost_price || item.cost_price < 0) {
        throw new Error('Invalid purchase item details. Ensure quantity > 0 and cost_price >= 0.');
      }
      total_amount += item.quantity * item.cost_price;
    }

    // 4. Insert Purchase Order main record
    const [purchaseResult] = await connection.query(
      `INSERT INTO purchases (purchase_number, supplier_id, warehouse_id, invoice_number, payment_status, total_amount) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [purchase_number, supplier_id, warehouse_id, invoice_number || null, payment_status || 'Pending', total_amount]
    ) as any[];

    const purchaseId = purchaseResult.insertId;

    // 5. Loop and insert items, update inventory
    for (const item of items) {
      const { product_id, quantity, cost_price, batch_number, expiry_date } = item;

      // Ensure product exists
      const [product] = await connection.query('SELECT name, sku, quantity FROM products WHERE id = ?', [product_id]) as any[];
      if (product.length === 0) {
        throw new Error(`Product with ID ${product_id} not found.`);
      }

      // a. Insert Purchase Item
      await connection.query(
        `INSERT INTO purchase_items (purchase_id, product_id, batch_number, expiry_date, quantity, cost_price) 
         VALUES (?, ?, ?, ?, ?, ?)`,
        [purchaseId, product_id, batch_number || null, expiry_date || null, quantity, cost_price]
      );

      // b. Update/Insert stock in warehouse_stock
      const [warehouseStock] = await connection.query(
        'SELECT quantity FROM warehouse_stock WHERE product_id = ? AND warehouse_id = ? FOR UPDATE',
        [product_id, warehouse_id]
      ) as any[];

      if (warehouseStock.length > 0) {
        await connection.query(
          'UPDATE warehouse_stock SET quantity = quantity + ? WHERE product_id = ? AND warehouse_id = ?',
          [quantity, product_id, warehouse_id]
        );
      } else {
        await connection.query(
          'INSERT INTO warehouse_stock (product_id, warehouse_id, quantity, reserved_quantity, opening_stock) VALUES (?, ?, ?, 0, 0)',
          [product_id, warehouse_id, quantity]
        );
      }

      // c. Update global cached products.quantity
      await connection.query(
        'UPDATE products SET quantity = quantity + ? WHERE id = ?',
        [quantity, product_id]
      );

      // d. If batch is specified, record batch details
      if (batch_number) {
        const [existingBatch] = await connection.query(
          'SELECT id FROM product_batches WHERE product_id = ? AND warehouse_id = ? AND batch_number = ? FOR UPDATE',
          [product_id, warehouse_id, batch_number]
        ) as any[];

        if (existingBatch.length > 0) {
          await connection.query(
            'UPDATE product_batches SET quantity = quantity + ? WHERE id = ?',
            [quantity, existingBatch[0].id]
          );
        } else {
          await connection.query(
            `INSERT INTO product_batches (product_id, warehouse_id, batch_number, quantity, manufacturing_date, expiry_date) 
             VALUES (?, ?, ?, ?, NULL, ?)`,
            [product_id, warehouse_id, batch_number, quantity, expiry_date || null]
          );
        }
      }

      // e. Log Stock Movement
      await connection.query(
        `INSERT INTO stock_movements (product_id, warehouse_id, movement_type, quantity, reference_id, reference_type, description) 
         VALUES (?, ?, 'Stock In', ?, ?, 'Purchase', ?)`,
        [
          product_id,
          warehouse_id,
          quantity,
          purchaseId,
          'Purchase',
          `Stock in via Purchase Order ${purchase_number}. Cost price: $${cost_price}.`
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
        'Create Purchase Order',
        'Purchases',
        `Created purchase order ${purchase_number} for supplier ${supplier[0].name}. Total items: ${items.length}, total cost: $${total_amount.toFixed(2)}.`,
        req.ip || '127.0.0.1'
      );
    }

    // Check alerts asynchronously for all items
    for (const item of items) {
      await checkProductStockAlerts(item.product_id);
    }

    res.status(201).json({
      success: true,
      message: 'Purchase order created and stock received successfully!',
      data: {
        id: purchaseId,
        purchase_number,
        total_amount,
        payment_status: payment_status || 'Pending'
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
