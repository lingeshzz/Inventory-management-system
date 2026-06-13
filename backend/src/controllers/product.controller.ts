import { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import pool from '../config/db';
import { logActivity } from '../utils/auditLogger';
import { checkProductStockAlerts } from '../utils/notificationHelper';

// Get list of products with search, filter, pagination, and sorting
export const getProducts = async (req: Request, res: Response, next: NextFunction) => {
  const page = parseInt(req.query.page as string || '1', 10);
  const limit = parseInt(req.query.limit as string || '10', 10);
  const offset = (page - 1) * limit;

  const { search, category_id, stock_status, sortBy, sortOrder } = req.query;

  try {
    let whereClauses: string[] = [];
    const params: any[] = [];

    // Search filter
    if (search) {
      whereClauses.push('(p.name LIKE ? OR p.sku LIKE ? OR p.barcode LIKE ? OR p.brand LIKE ?)');
      const searchPattern = `%${search}%`;
      params.push(searchPattern, searchPattern, searchPattern, searchPattern);
    }

    // Category filter
    if (category_id) {
      whereClauses.push('p.category_id = ?');
      params.push(parseInt(category_id as string, 10));
    }

    // Stock level status filter
    if (stock_status === 'low') {
      whereClauses.push('p.quantity <= p.reorder_level AND p.quantity > 0');
    } else if (stock_status === 'out') {
      whereClauses.push('p.quantity <= 0');
    } else if (stock_status === 'alert') {
      whereClauses.push('p.quantity <= p.reorder_level');
    }

    const whereSql = whereClauses.length > 0 ? 'WHERE ' + whereClauses.join(' AND ') : '';

    // Count query
    const countSql = `SELECT COUNT(*) as total FROM products p ${whereSql}`;
    const [countRows] = await pool.query(countSql, params) as any[];
    const total = countRows[0].total;

    // Sorting
    let sortField = 'p.name';
    const allowedSortFields = ['name', 'sku', 'cost_price', 'selling_price', 'quantity', 'reorder_level', 'created_at'];
    if (sortBy && allowedSortFields.includes(sortBy as string)) {
      sortField = 'p.' + sortBy;
    }
    const order = (sortOrder as string)?.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

    // Data query
    let dataSql = `
      SELECT p.*, c.name as category_name 
      FROM products p
      JOIN categories c ON p.category_id = c.id
      ${whereSql}
      ORDER BY ${sortField} ${order}
      LIMIT ? OFFSET ?
    `;

    // Limit and Offset parameters must be numbers in mysql2 pool.query
    const [products] = await pool.query(dataSql, [...params, limit, offset]) as any[];

    res.json({
      success: true,
      data: products,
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

// Get single product details (including warehouse stocks)
export const getProductById = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;

  try {
    const [products] = await pool.query(
      `SELECT p.*, c.name as category_name 
       FROM products p
       JOIN categories c ON p.category_id = c.id
       WHERE p.id = ?`,
      [id]
    ) as any[];

    if (products.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const product = products[0];

    // Fetch warehouse stock levels
    const [warehouseStocks] = await pool.query(
      `SELECT ws.quantity, ws.reserved_quantity, w.name as warehouse_name, w.location 
       FROM warehouse_stock ws
       JOIN warehouses w ON ws.warehouse_id = w.id
       WHERE ws.product_id = ?`,
      [id]
    ) as any[];

    // Fetch batch details if available
    const [batches] = await pool.query(
      `SELECT pb.*, w.name as warehouse_name 
       FROM product_batches pb
       JOIN warehouses w ON pb.warehouse_id = w.id
       WHERE pb.product_id = ? AND pb.quantity > 0`,
      [id]
    ) as any[];

    // Fetch additional images
    const [additionalImages] = await pool.query(
      'SELECT id, image_path FROM product_images WHERE product_id = ? ORDER BY id ASC',
      [id]
    ) as any[];

    res.json({
      success: true,
      data: {
        ...product,
        warehouse_stocks: warehouseStocks,
        batches,
        additional_images: additionalImages
      }
    });
  } catch (error) {
    next(error);
  }
};

// Create product
export const createProduct = async (req: Request, res: Response, next: NextFunction) => {
  const {
    name,
    category_id,
    brand,
    cost_price,
    selling_price,
    reorder_level,
    unit_type,
    description
  } = req.body;

  let sku = req.body.sku;
  let barcode = req.body.barcode;

  if (!name || !category_id) {
    return res.status(400).json({ success: false, message: 'Product name and Category are required.' });
  }

  try {
    // Check category exists
    const [category] = await pool.query('SELECT id FROM categories WHERE id = ?', [category_id]) as any[];
    if (category.length === 0) {
      return res.status(400).json({ success: false, message: 'Invalid category selection.' });
    }

    // Auto-generate SKU if empty
    if (!sku) {
      const uniqueSuffix = Date.now().toString().slice(-6);
      sku = `SKU-${name.slice(0, 3).toUpperCase()}-${uniqueSuffix}`;
    }

    // Auto-generate Barcode if empty
    if (!barcode) {
      barcode = 'BAR' + Math.floor(100000000000 + Math.random() * 900000000000).toString();
    }

    // Check unique SKU
    const [existingSku] = await pool.query('SELECT id FROM products WHERE sku = ?', [sku]) as any[];
    if (existingSku.length > 0) {
      return res.status(400).json({ success: false, message: `Product with SKU "${sku}" already exists.` });
    }

    // Check unique Barcode
    const [existingBarcode] = await pool.query('SELECT id FROM products WHERE barcode = ?', [barcode]) as any[];
    if (existingBarcode.length > 0) {
      return res.status(400).json({ success: false, message: `Product with Barcode "${barcode}" already exists.` });
    }

    // Image path
    let imagePath = null;
    if (req.file) {
      imagePath = 'uploads/' + req.file.filename;
    }

    const [result] = await pool.query(
      `INSERT INTO products (name, sku, barcode, category_id, brand, cost_price, selling_price, quantity, reorder_level, unit_type, image_path, description) 
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`,
      [
        name,
        sku,
        barcode,
        category_id,
        brand || null,
        cost_price || 0.00,
        selling_price || 0.00,
        reorder_level || 10,
        unit_type || 'pcs',
        imagePath,
        description || null
      ]
    ) as any[];

    // Insert 0 quantity stock record for all existing warehouses
    const [warehouses] = await pool.query('SELECT id FROM warehouses') as any[];
    for (const w of warehouses) {
      await pool.query(
        'INSERT INTO warehouse_stock (product_id, warehouse_id, quantity, reserved_quantity, opening_stock) VALUES (?, ?, 0, 0, 0)',
        [result.insertId, w.id]
      );
    }

    if (req.user) {
      await logActivity(
        req.user.id,
        req.user.email,
        'Create Product',
        'Products',
        `Created product "${name}" (SKU: ${sku}, ID: ${result.insertId}).`,
        req.ip || '127.0.0.1'
      );
    }

    // Check and create stock alerts
    await checkProductStockAlerts(result.insertId);

    res.status(201).json({
      success: true,
      message: 'Product created successfully!',
      data: {
        id: result.insertId,
        name,
        sku,
        barcode,
        category_id,
        brand,
        cost_price,
        selling_price,
        quantity: 0,
        reorder_level,
        unit_type,
        image_path: imagePath,
        description
      }
    });
  } catch (error) {
    // If database insert fails, clean up the uploaded image file
    if (req.file) {
      const filePath = path.join(__dirname, '../../uploads', req.file.filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    next(error);
  }
};

// Update product
export const updateProduct = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;
  const {
    name,
    category_id,
    brand,
    cost_price,
    selling_price,
    reorder_level,
    unit_type,
    description,
    sku,
    barcode
  } = req.body;

  if (!name || !category_id) {
    return res.status(400).json({ success: false, message: 'Product name and Category are required.' });
  }

  try {
    // Check product exists
    const [existing] = await pool.query('SELECT image_path, sku, name FROM products WHERE id = ?', [id]) as any[];
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const oldProduct = existing[0];

    // Verify category exists
    const [category] = await pool.query('SELECT id FROM categories WHERE id = ?', [category_id]) as any[];
    if (category.length === 0) {
      return res.status(400).json({ success: false, message: 'Invalid category selection.' });
    }

    // Check unique SKU if modified
    if (sku && sku !== oldProduct.sku) {
      const [existingSku] = await pool.query('SELECT id FROM products WHERE sku = ? AND id != ?', [sku, id]) as any[];
      if (existingSku.length > 0) {
        return res.status(400).json({ success: false, message: `Product with SKU "${sku}" already exists.` });
      }
    }

    // Handle Image upload
    let imagePath = oldProduct.image_path;
    if (req.file) {
      imagePath = 'uploads/' + req.file.filename;

      // Delete old file
      if (oldProduct.image_path) {
        const oldFilePath = path.join(__dirname, '../../', oldProduct.image_path);
        if (fs.existsSync(oldFilePath)) {
          fs.unlinkSync(oldFilePath);
        }
      }
    }

    await pool.query(
      `UPDATE products 
       SET name = ?, sku = ?, barcode = ?, category_id = ?, brand = ?, cost_price = ?, selling_price = ?, reorder_level = ?, unit_type = ?, image_path = ?, description = ? 
       WHERE id = ?`,
      [
        name,
        sku || oldProduct.sku,
        barcode || null,
        category_id,
        brand || null,
        cost_price || 0.00,
        selling_price || 0.00,
        reorder_level || 10,
        unit_type || 'pcs',
        imagePath,
        description || null,
        id
      ]
    );

    if (req.user) {
      await logActivity(
        req.user.id,
        req.user.email,
        'Update Product',
        'Products',
        `Updated product "${name}" (ID: ${id}).`,
        req.ip || '127.0.0.1'
      );
    }

    // Re-check alerts
    await checkProductStockAlerts(Number(id));

    res.json({
      success: true,
      message: 'Product updated successfully!',
      data: {
        id: Number(id),
        name,
        sku,
        category_id,
        brand,
        cost_price,
        selling_price,
        reorder_level,
        unit_type,
        image_path: imagePath,
        description
      }
    });
  } catch (error) {
    // If update fails, clean up the uploaded image file
    if (req.file) {
      const filePath = path.join(__dirname, '../../uploads', req.file.filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    next(error);
  }
};

// Delete product
export const deleteProduct = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;

  try {
    const [existing] = await pool.query('SELECT name, image_path FROM products WHERE id = ?', [id]) as any[];
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const product = existing[0];

    // Check if the product has transaction references (purchase_items, sale_items)
    const [purchases] = await pool.query('SELECT id FROM purchase_items WHERE product_id = ? LIMIT 1', [id]) as any[];
    const [sales] = await pool.query('SELECT id FROM sale_items WHERE product_id = ? LIMIT 1', [id]) as any[];

    if (purchases.length > 0 || sales.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete product. It has historical purchase or sale transactions attached.'
      });
    }

    // First delete warehouse stock and batches referencing it (to avoid constraint blocks if cascade is RESTRICT on children)
    await pool.query('DELETE FROM warehouse_stock WHERE product_id = ?', [id]);
    await pool.query('DELETE FROM product_batches WHERE product_id = ?', [id]);
    await pool.query('DELETE FROM stock_movements WHERE product_id = ?', [id]);

    // Delete product
    await pool.query('DELETE FROM products WHERE id = ?', [id]);

    // Clean up local image file
    if (product.image_path) {
      const filePath = path.join(__dirname, '../../', product.image_path);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    if (req.user) {
      await logActivity(
        req.user.id,
        req.user.email,
        'Delete Product',
        'Products',
        `Deleted product "${product.name}" (ID: ${id}).`,
        req.ip || '127.0.0.1'
      );
    }

    res.json({
      success: true,
      message: 'Product deleted successfully!'
    });
  } catch (error) {
    next(error);
  }
};

// Upload multiple additional images for product
export const uploadProductImages = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;

  try {
    // Check product exists
    const [products] = await pool.query('SELECT name FROM products WHERE id = ?', [id]) as any[];
    if (products.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    if (!req.files || (req.files as any[]).length === 0) {
      return res.status(400).json({ success: false, message: 'Please upload at least one image.' });
    }

    const files = req.files as Express.Multer.File[];
    const insertedImages = [];

    for (const file of files) {
      const imagePath = 'uploads/' + file.filename;
      const [result] = await pool.query(
        'INSERT INTO product_images (product_id, image_path) VALUES (?, ?)',
        [id, imagePath]
      ) as any[];
      insertedImages.push({
        id: result.insertId,
        image_path: imagePath
      });
    }

    res.status(201).json({
      success: true,
      message: `${files.length} image(s) uploaded successfully!`,
      data: insertedImages
    });
  } catch (error) {
    next(error);
  }
};

// Delete additional product image
export const deleteProductImage = async (req: Request, res: Response, next: NextFunction) => {
  const { id, imageId } = req.params;

  try {
    const [images] = await pool.query(
      'SELECT image_path FROM product_images WHERE id = ? AND product_id = ?',
      [imageId, id]
    ) as any[];

    if (images.length === 0) {
      return res.status(404).json({ success: false, message: 'Product image not found.' });
    }

    const image = images[0];

    // Delete database entry
    await pool.query('DELETE FROM product_images WHERE id = ?', [imageId]);

    // Delete local file
    const filePath = path.join(__dirname, '../../', image.image_path);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    res.json({
      success: true,
      message: 'Product image deleted successfully!'
    });
  } catch (error) {
    next(error);
  }
};
