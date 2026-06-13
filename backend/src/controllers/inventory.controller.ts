import { Request, Response, NextFunction } from 'express';
import pool from '../config/db';
import { logActivity } from '../utils/auditLogger';
import { checkProductStockAlerts } from '../utils/notificationHelper';

// Get all warehouses
export const getWarehouses = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [warehouses] = await pool.query('SELECT * FROM warehouses ORDER BY name ASC');
    res.json({ success: true, data: warehouses });
  } catch (error) {
    next(error);
  }
};

// Get stock movements list (paginated, with filters)
export const getStockMovements = async (req: Request, res: Response, next: NextFunction) => {
  const page = parseInt(req.query.page as string || '1', 10);
  const limit = parseInt(req.query.limit as string || '15', 10);
  const offset = (page - 1) * limit;

  const { product_id, warehouse_id, movement_type } = req.query;

  try {
    let sql = `
      SELECT sm.*, p.name as product_name, p.sku as product_sku, w.name as warehouse_name 
      FROM stock_movements sm
      JOIN products p ON sm.product_id = p.id
      JOIN warehouses w ON sm.warehouse_id = w.id
    `;
    const whereClauses: string[] = [];
    const params: any[] = [];

    if (product_id) {
      whereClauses.push('sm.product_id = ?');
      params.push(parseInt(product_id as string, 10));
    }

    if (warehouse_id) {
      whereClauses.push('sm.warehouse_id = ?');
      params.push(parseInt(warehouse_id as string, 10));
    }

    if (movement_type) {
      whereClauses.push('sm.movement_type = ?');
      params.push(movement_type as string);
    }

    if (whereClauses.length > 0) {
      sql += ' WHERE ' + whereClauses.join(' AND ');
    }

    // Count query
    const countSql = `SELECT COUNT(*) as total FROM stock_movements sm ${whereClauses.length > 0 ? 'WHERE ' + whereClauses.join(' AND ') : ''}`;
    const [countRows] = await pool.query(countSql, params) as any[];
    const total = countRows[0].total;

    sql += ' ORDER BY sm.created_at DESC LIMIT ? OFFSET ?';

    const [movements] = await pool.query(sql, [...params, limit, offset]) as any[];

    res.json({
      success: true,
      data: movements,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    next(error);
  }
};

// Manually Adjust Stock (Adjustment)
export const adjustStock = async (req: Request, res: Response, next: NextFunction) => {
  const { product_id, warehouse_id, quantity, description } = req.body; // quantity can be positive (add) or negative (sub)

  if (!product_id || !warehouse_id || quantity === undefined || quantity === 0) {
    return res.status(400).json({ success: false, message: 'Product, warehouse, and non-zero adjustment quantity are required.' });
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // 1. Verify product and warehouse exist
    const [product] = await connection.query('SELECT name, sku, quantity FROM products WHERE id = ?', [product_id]) as any[];
    if (product.length === 0) {
      throw new Error(`Product with ID ${product_id} not found.`);
    }

    const [warehouse] = await connection.query('SELECT name FROM warehouses WHERE id = ?', [warehouse_id]) as any[];
    if (warehouse.length === 0) {
      throw new Error(`Warehouse with ID ${warehouse_id} not found.`);
    }

    // 2. Fetch existing warehouse stock
    const [warehouseStock] = await connection.query(
      'SELECT quantity FROM warehouse_stock WHERE product_id = ? AND warehouse_id = ? FOR UPDATE',
      [product_id, warehouse_id]
    ) as any[];

    const currentQty = warehouseStock.length > 0 ? warehouseStock[0].quantity : 0;
    const newQty = currentQty + quantity;

    if (newQty < 0) {
      throw new Error(`Deduction failed. Cannot adjust stock below 0. Current stock: ${currentQty}, deduction requested: ${Math.abs(quantity)}.`);
    }

    // 3. Update stock levels
    if (warehouseStock.length > 0) {
      await connection.query(
        'UPDATE warehouse_stock SET quantity = ? WHERE product_id = ? AND warehouse_id = ?',
        [newQty, product_id, warehouse_id]
      );
    } else {
      await connection.query(
        'INSERT INTO warehouse_stock (product_id, warehouse_id, quantity, reserved_quantity, opening_stock) VALUES (?, ?, ?, 0, 0)',
        [product_id, warehouse_id, newQty]
      );
    }

    // 4. Update global products total cached quantity
    await connection.query(
      'UPDATE products SET quantity = quantity + ? WHERE id = ?',
      [quantity, product_id]
    );

    // 5. Log Stock Movement
    const movementDesc = description || `Manual stock adjustment of ${quantity > 0 ? '+' : ''}${quantity} units.`;
    const [smResult] = await connection.query(
      `INSERT INTO stock_movements (product_id, warehouse_id, movement_type, quantity, reference_id, reference_type, description) 
       VALUES (?, ?, 'Adjustment', ?, NULL, 'Manual', ?)`,
      [product_id, warehouse_id, quantity, movementDesc]
    ) as any[];

    // Commit Transaction
    await connection.commit();

    // Log User activity
    if (req.user) {
      await logActivity(
        req.user.id,
        req.user.email,
        'Stock Adjustment',
        'Inventory',
        `Adjusted stock for "${product[0].name}" in "${warehouse[0].name}" by ${quantity > 0 ? '+' : ''}${quantity} units. Description: ${movementDesc}`,
        req.ip || '127.0.0.1'
      );
    }

    // Check alerts
    await checkProductStockAlerts(product_id);

    res.json({
      success: true,
      message: 'Stock adjusted successfully!',
      data: {
        product_id,
        warehouse_id,
        new_warehouse_quantity: newQty,
        adjustment: quantity
      }
    });
  } catch (error: any) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};
