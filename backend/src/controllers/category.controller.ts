import { Request, Response, NextFunction } from 'express';
import pool from '../config/db';
import { logActivity } from '../utils/auditLogger';

// Get all categories (with optional search)
export const getCategories = async (req: Request, res: Response, next: NextFunction) => {
  const { search } = req.query;

  try {
    let sql = 'SELECT * FROM categories';
    const params: any[] = [];

    if (search) {
      sql += ' WHERE name LIKE ? OR description LIKE ?';
      params.push(`%${search}%`, `%${search}%`);
    }

    sql += ' ORDER BY name ASC';

    const [rows] = await pool.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (error) {
    next(error);
  }
};

// Create category
export const createCategory = async (req: Request, res: Response, next: NextFunction) => {
  const { name, description } = req.body;

  if (!name) {
    return res.status(400).json({ success: false, message: 'Category name is required.' });
  }

  try {
    // Check if category name exists
    const [existing] = await pool.query('SELECT id FROM categories WHERE name = ?', [name]) as any[];
    if (existing.length > 0) {
      return res.status(400).json({ success: false, message: 'Category already exists.' });
    }

    const [result] = await pool.query(
      'INSERT INTO categories (name, description) VALUES (?, ?)',
      [name, description || null]
    ) as any[];

    if (req.user) {
      await logActivity(
        req.user.id,
        req.user.email,
        'Create Category',
        'Categories',
        `Created category "${name}" (ID: ${result.insertId}).`,
        req.ip || '127.0.0.1'
      );
    }

    res.status(201).json({
      success: true,
      message: 'Category created successfully!',
      data: { id: result.insertId, name, description }
    });
  } catch (error) {
    next(error);
  }
};

// Update category
export const updateCategory = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;
  const { name, description } = req.body;

  if (!name) {
    return res.status(400).json({ success: false, message: 'Category name is required.' });
  }

  try {
    // Check if category exists
    const [existing] = await pool.query('SELECT id FROM categories WHERE id = ?', [id]) as any[];
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    // Check unique constraint excluding current id
    const [duplicate] = await pool.query('SELECT id FROM categories WHERE name = ? AND id != ?', [name, id]) as any[];
    if (duplicate.length > 0) {
      return res.status(400).json({ success: false, message: 'Another category with this name already exists.' });
    }

    await pool.query(
      'UPDATE categories SET name = ?, description = ? WHERE id = ?',
      [name, description || null, id]
    );

    if (req.user) {
      await logActivity(
        req.user.id,
        req.user.email,
        'Update Category',
        'Categories',
        `Updated category (ID: ${id}) to "${name}".`,
        req.ip || '127.0.0.1'
      );
    }

    res.json({
      success: true,
      message: 'Category updated successfully!',
      data: { id: Number(id), name, description }
    });
  } catch (error) {
    next(error);
  }
};

// Delete category
export const deleteCategory = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;

  try {
    // Check if category exists
    const [existing] = await pool.query('SELECT name FROM categories WHERE id = ?', [id]) as any[];
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Category not found.' });
    }

    const categoryName = existing[0].name;

    // Check if category is used by products
    const [products] = await pool.query('SELECT id FROM products WHERE category_id = ? LIMIT 1', [id]) as any[];
    if (products.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete category. It is currently linked to one or more products.'
      });
    }

    await pool.query('DELETE FROM categories WHERE id = ?', [id]);

    if (req.user) {
      await logActivity(
        req.user.id,
        req.user.email,
        'Delete Category',
        'Categories',
        `Deleted category "${categoryName}" (ID: ${id}).`,
        req.ip || '127.0.0.1'
      );
    }

    res.json({
      success: true,
      message: 'Category deleted successfully!'
    });
  } catch (error) {
    next(error);
  }
};
