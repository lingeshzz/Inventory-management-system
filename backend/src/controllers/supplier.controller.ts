import { Request, Response, NextFunction } from 'express';
import pool from '../config/db';
import { logActivity } from '../utils/auditLogger';

// Get all suppliers (with optional search)
export const getSuppliers = async (req: Request, res: Response, next: NextFunction) => {
  const { search } = req.query;

  try {
    let sql = 'SELECT * FROM suppliers';
    const params: any[] = [];

    if (search) {
      sql += ' WHERE name LIKE ? OR company_name LIKE ? OR contact_person LIKE ? OR email LIKE ?';
      const searchPattern = `%${search}%`;
      params.push(searchPattern, searchPattern, searchPattern, searchPattern);
    }

    sql += ' ORDER BY name ASC';

    const [suppliers] = await pool.query(sql, params);
    res.json({ success: true, data: suppliers });
  } catch (error) {
    next(error);
  }
};

// Get supplier details by ID (including recent purchases)
export const getSupplierById = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;

  try {
    const [suppliers] = await pool.query('SELECT * FROM suppliers WHERE id = ?', [id]) as any[];
    if (suppliers.length === 0) {
      return res.status(404).json({ success: false, message: 'Supplier not found.' });
    }

    const supplier = suppliers[0];

    // Fetch associated purchase records
    const [purchases] = await pool.query(
      `SELECT p.id, p.purchase_number, p.purchase_date, p.payment_status, p.total_amount, w.name as warehouse_name 
       FROM purchases p
       JOIN warehouses w ON p.warehouse_id = w.id
       WHERE p.supplier_id = ?
       ORDER BY p.purchase_date DESC LIMIT 20`,
      [id]
    ) as any[];

    res.json({
      success: true,
      data: {
        ...supplier,
        purchases
      }
    });
  } catch (error) {
    next(error);
  }
};

// Create supplier
export const createSupplier = async (req: Request, res: Response, next: NextFunction) => {
  const { name, company_name, contact_person, email, phone, address } = req.body;

  if (!name || !company_name) {
    return res.status(400).json({ success: false, message: 'Supplier name and company name are required.' });
  }

  try {
    const [result] = await pool.query(
      `INSERT INTO suppliers (name, company_name, contact_person, email, phone, address) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [name, company_name, contact_person || null, email || null, phone || null, address || null]
    ) as any[];

    if (req.user) {
      await logActivity(
        req.user.id,
        req.user.email,
        'Create Supplier',
        'Suppliers',
        `Created supplier "${name}" from company "${company_name}" (ID: ${result.insertId}).`,
        req.ip || '127.0.0.1'
      );
    }

    res.status(201).json({
      success: true,
      message: 'Supplier created successfully!',
      data: { id: result.insertId, name, company_name, contact_person, email, phone, address }
    });
  } catch (error) {
    next(error);
  }
};

// Update supplier
export const updateSupplier = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;
  const { name, company_name, contact_person, email, phone, address } = req.body;

  if (!name || !company_name) {
    return res.status(400).json({ success: false, message: 'Supplier name and company name are required.' });
  }

  try {
    const [existing] = await pool.query('SELECT id FROM suppliers WHERE id = ?', [id]) as any[];
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Supplier not found.' });
    }

    await pool.query(
      `UPDATE suppliers 
       SET name = ?, company_name = ?, contact_person = ?, email = ?, phone = ?, address = ? 
       WHERE id = ?`,
      [name, company_name, contact_person || null, email || null, phone || null, address || null, id]
    );

    if (req.user) {
      await logActivity(
        req.user.id,
        req.user.email,
        'Update Supplier',
        'Suppliers',
        `Updated supplier "${name}" (ID: ${id}).`,
        req.ip || '127.0.0.1'
      );
    }

    res.json({
      success: true,
      message: 'Supplier updated successfully!',
      data: { id: Number(id), name, company_name, contact_person, email, phone, address }
    });
  } catch (error) {
    next(error);
  }
};

// Delete supplier
export const deleteSupplier = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;

  try {
    const [existing] = await pool.query('SELECT name FROM suppliers WHERE id = ?', [id]) as any[];
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Supplier not found.' });
    }

    const supplierName = existing[0].name;

    // Check if supplier has linked purchases
    const [purchases] = await pool.query('SELECT id FROM purchases WHERE supplier_id = ? LIMIT 1', [id]) as any[];
    if (purchases.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete supplier. They have historical purchase logs associated with them.'
      });
    }

    await pool.query('DELETE FROM suppliers WHERE id = ?', [id]);

    if (req.user) {
      await logActivity(
        req.user.id,
        req.user.email,
        'Delete Supplier',
        'Suppliers',
        `Deleted supplier "${supplierName}" (ID: ${id}).`,
        req.ip || '127.0.0.1'
      );
    }

    res.json({
      success: true,
      message: 'Supplier deleted successfully!'
    });
  } catch (error) {
    next(error);
  }
};
