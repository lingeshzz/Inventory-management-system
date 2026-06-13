import { Request, Response, NextFunction } from 'express';
import pool from '../config/db';
import { logActivity } from '../utils/auditLogger';

// Get all customers (with optional search)
export const getCustomers = async (req: Request, res: Response, next: NextFunction) => {
  const { search } = req.query;

  try {
    let sql = 'SELECT * FROM customers';
    const params: any[] = [];

    if (search) {
      sql += ' WHERE name LIKE ? OR email LIKE ? OR phone LIKE ?';
      const searchPattern = `%${search}%`;
      params.push(searchPattern, searchPattern, searchPattern);
    }

    sql += ' ORDER BY name ASC';

    const [customers] = await pool.query(sql, params);
    res.json({ success: true, data: customers });
  } catch (error) {
    next(error);
  }
};

// Get customer details by ID (including purchase history)
export const getCustomerById = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;

  try {
    const [customers] = await pool.query('SELECT * FROM customers WHERE id = ?', [id]) as any[];
    if (customers.length === 0) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    const customer = customers[0];

    // Fetch customer's sale invoices
    const [sales] = await pool.query(
      `SELECT s.id, s.invoice_number, s.sale_date, s.total_amount, s.payment_method, w.name as warehouse_name 
       FROM sales s
       JOIN warehouses w ON s.warehouse_id = w.id
       WHERE s.customer_id = ?
       ORDER BY s.sale_date DESC LIMIT 20`,
      [id]
    ) as any[];

    res.json({
      success: true,
      data: {
        ...customer,
        sales
      }
    });
  } catch (error) {
    next(error);
  }
};

// Create customer
export const createCustomer = async (req: Request, res: Response, next: NextFunction) => {
  const { name, email, phone, address } = req.body;

  if (!name) {
    return res.status(400).json({ success: false, message: 'Customer name is required.' });
  }

  try {
    const [result] = await pool.query(
      'INSERT INTO customers (name, email, phone, address) VALUES (?, ?, ?, ?)',
      [name, email || null, phone || null, address || null]
    ) as any[];

    if (req.user) {
      await logActivity(
        req.user.id,
        req.user.email,
        'Create Customer',
        'Customers',
        `Created customer "${name}" (ID: ${result.insertId}).`,
        req.ip || '127.0.0.1'
      );
    }

    res.status(201).json({
      success: true,
      message: 'Customer created successfully!',
      data: { id: result.insertId, name, email, phone, address }
    });
  } catch (error) {
    next(error);
  }
};

// Update customer
export const updateCustomer = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;
  const { name, email, phone, address } = req.body;

  if (!name) {
    return res.status(400).json({ success: false, message: 'Customer name is required.' });
  }

  try {
    const [existing] = await pool.query('SELECT id FROM customers WHERE id = ?', [id]) as any[];
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    await pool.query(
      'UPDATE customers SET name = ?, email = ?, phone = ?, address = ? WHERE id = ?',
      [name, email || null, phone || null, address || null, id]
    );

    if (req.user) {
      await logActivity(
        req.user.id,
        req.user.email,
        'Update Customer',
        'Customers',
        `Updated customer details for "${name}" (ID: ${id}).`,
        req.ip || '127.0.0.1'
      );
    }

    res.json({
      success: true,
      message: 'Customer updated successfully!',
      data: { id: Number(id), name, email, phone, address }
    });
  } catch (error) {
    next(error);
  }
};

// Delete customer
export const deleteCustomer = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;

  try {
    const [existing] = await pool.query('SELECT name FROM customers WHERE id = ?', [id]) as any[];
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    const customerName = existing[0].name;

    // Check if customer has linked sales
    const [sales] = await pool.query('SELECT id FROM sales WHERE customer_id = ? LIMIT 1', [id]) as any[];
    if (sales.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete customer. They have transaction/invoice history associated with them.'
      });
    }

    await pool.query('DELETE FROM customers WHERE id = ?', [id]);

    if (req.user) {
      await logActivity(
        req.user.id,
        req.user.email,
        'Delete Customer',
        'Customers',
        `Deleted customer "${customerName}" (ID: ${id}).`,
        req.ip || '127.0.0.1'
      );
    }

    res.json({
      success: true,
      message: 'Customer deleted successfully!'
    });
  } catch (error) {
    next(error);
  }
};
