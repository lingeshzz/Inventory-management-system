import { Request, Response, NextFunction } from 'express';
import pool from '../config/db';

// Fetch main dashboard KPI cards and chart datasets
export const getDashboardSummary = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Execute count queries in parallel
    const [
      productsCount,
      categoriesCount,
      suppliersCount,
      customersCount,
      salesCount,
      purchasesCount,
      salesRevenue,
      purchasesCost,
      lowStockCount,
      outOfStockCount
    ] = await Promise.all([
      pool.query('SELECT COUNT(*) as total FROM products'),
      pool.query('SELECT COUNT(*) as total FROM categories'),
      pool.query('SELECT COUNT(*) as total FROM suppliers'),
      pool.query('SELECT COUNT(*) as total FROM customers'),
      pool.query('SELECT COUNT(*) as total FROM sales'),
      pool.query('SELECT COUNT(*) as total FROM purchases'),
      pool.query('SELECT SUM(total_amount) as total FROM sales'),
      pool.query('SELECT SUM(total_amount) as total FROM purchases'),
      pool.query('SELECT COUNT(*) as total FROM products WHERE quantity <= reorder_level AND quantity > 0'),
      pool.query('SELECT COUNT(*) as total FROM products WHERE quantity <= 0')
    ]) as any[];

    // Extract values
    const stats = {
      totalProducts: productsCount[0][0].total,
      totalCategories: categoriesCount[0][0].total,
      totalSuppliers: suppliersCount[0][0].total,
      totalCustomers: customersCount[0][0].total,
      totalSales: salesCount[0][0].total,
      totalPurchases: purchasesCount[0][0].total,
      totalRevenue: Number(salesRevenue[0][0].total) || 0.00,
      totalPurchasesCost: Number(purchasesCost[0][0].total) || 0.00,
      lowStockAlerts: lowStockCount[0][0].total,
      outOfStockAlerts: outOfStockCount[0][0].total
    };

    // Sales charts: Monthly sales trends for the current year
    const [salesTrend] = await pool.query(`
      SELECT DATE_FORMAT(sale_date, '%b %Y') as month, 
             SUM(total_amount) as revenue, 
             COUNT(id) as transaction_count 
      FROM sales 
      GROUP BY DATE_FORMAT(sale_date, '%Y-%m'), DATE_FORMAT(sale_date, '%b %Y')
      ORDER BY MIN(sale_date) ASC 
      LIMIT 12
    `) as any[];

    // Purchases charts: Monthly purchases trends
    const [purchasesTrend] = await pool.query(`
      SELECT DATE_FORMAT(purchase_date, '%b %Y') as month, 
             SUM(total_amount) as cost 
      FROM purchases 
      GROUP BY DATE_FORMAT(purchase_date, '%Y-%m'), DATE_FORMAT(purchase_date, '%b %Y')
      ORDER BY MIN(purchase_date) ASC 
      LIMIT 12
    `) as any[];

    // Inventory charts: Stock volume grouped by category name
    const [categoryStock] = await pool.query(`
      SELECT c.name as category_name, SUM(p.quantity) as total_quantity 
      FROM products p
      JOIN categories c ON p.category_id = c.id
      GROUP BY c.name
      ORDER BY total_quantity DESC
    `) as any[];

    // Low stock items preview list
    const [lowStockPreview] = await pool.query(`
      SELECT id, name, sku, quantity, reorder_level, brand 
      FROM products 
      WHERE quantity <= reorder_level 
      ORDER BY quantity ASC 
      LIMIT 5
    `) as any[];

    // Recent activities (sales)
    const [recentSales] = await pool.query(`
      SELECT s.id, s.invoice_number, s.total_amount, s.sale_date, c.name as customer_name 
      FROM sales s
      JOIN customers c ON s.customer_id = c.id
      ORDER BY s.sale_date DESC 
      LIMIT 5
    `) as any[];

    res.json({
      success: true,
      data: {
        stats,
        charts: {
          salesTrend,
          purchasesTrend,
          categoryStock
        },
        lowStockPreview,
        recentSales
      }
    });
  } catch (error) {
    next(error);
  }
};

// 1. Inventory Report
export const getInventoryReport = async (req: Request, res: Response, next: NextFunction) => {
  const { category_id } = req.query;

  try {
    let sql = `
      SELECT p.id, p.name, p.sku, p.brand, p.quantity, p.reorder_level, p.cost_price, p.selling_price,
             c.name as category_name,
             (p.quantity * p.cost_price) as total_cost_value,
             (p.quantity * p.selling_price) as total_selling_value,
             ((p.quantity * p.selling_price) - (p.quantity * p.cost_price)) as potential_profit
      FROM products p
      JOIN categories c ON p.category_id = c.id
    `;
    const params: any[] = [];

    if (category_id) {
      sql += ' WHERE p.category_id = ?';
      params.push(parseInt(category_id as string, 10));
    }

    sql += ' ORDER BY p.quantity ASC';

    const [rows] = await pool.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (error) {
    next(error);
  }
};

// 2. Sales Report
export const getSalesReport = async (req: Request, res: Response, next: NextFunction) => {
  const { startDate, endDate, customer_id } = req.query;

  try {
    let sql = `
      SELECT s.id, s.invoice_number, s.sale_date, s.discount, s.tax, s.total_amount, s.payment_method,
             c.name as customer_name, c.email as customer_email, w.name as warehouse_name
      FROM sales s
      JOIN customers c ON s.customer_id = c.id
      JOIN warehouses w ON s.warehouse_id = w.id
    `;
    const whereClauses: string[] = [];
    const params: any[] = [];

    if (startDate) {
      whereClauses.push('s.sale_date >= ?');
      params.push(`${startDate} 00:00:00`);
    }

    if (endDate) {
      whereClauses.push('s.sale_date <= ?');
      params.push(`${endDate} 23:59:59`);
    }

    if (customer_id) {
      whereClauses.push('s.customer_id = ?');
      params.push(parseInt(customer_id as string, 10));
    }

    if (whereClauses.length > 0) {
      sql += ' WHERE ' + whereClauses.join(' AND ');
    }

    sql += ' ORDER BY s.sale_date DESC';

    const [rows] = await pool.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (error) {
    next(error);
  }
};

// 3. Purchase Report
export const getPurchaseReport = async (req: Request, res: Response, next: NextFunction) => {
  const { startDate, endDate, supplier_id } = req.query;

  try {
    let sql = `
      SELECT p.id, p.purchase_number, p.purchase_date, p.invoice_number, p.payment_status, p.total_amount,
             s.name as supplier_name, s.company_name as supplier_company, w.name as warehouse_name
      FROM purchases p
      JOIN suppliers s ON p.supplier_id = s.id
      JOIN warehouses w ON p.warehouse_id = w.id
    `;
    const whereClauses: string[] = [];
    const params: any[] = [];

    if (startDate) {
      whereClauses.push('p.purchase_date >= ?');
      params.push(`${startDate} 00:00:00`);
    }

    if (endDate) {
      whereClauses.push('p.purchase_date <= ?');
      params.push(`${endDate} 23:59:59`);
    }

    if (supplier_id) {
      whereClauses.push('p.supplier_id = ?');
      params.push(parseInt(supplier_id as string, 10));
    }

    if (whereClauses.length > 0) {
      sql += ' WHERE ' + whereClauses.join(' AND ');
    }

    sql += ' ORDER BY p.purchase_date DESC';

    const [rows] = await pool.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (error) {
    next(error);
  }
};

// 4. Supplier Report (Aggregated supplier activity)
export const getSupplierReport = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [rows] = await pool.query(`
      SELECT s.id, s.name, s.company_name, s.contact_person, s.phone, s.email,
             COUNT(p.id) as total_orders,
             COALESCE(SUM(p.total_amount), 0.00) as total_order_value
      FROM suppliers s
      LEFT JOIN purchases p ON s.id = p.supplier_id
      GROUP BY s.id
      ORDER BY total_order_value DESC
    `);
    res.json({ success: true, data: rows });
  } catch (error) {
    next(error);
  }
};

// 5. Customer Report (Aggregated customer activity)
export const getCustomerReport = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [rows] = await pool.query(`
      SELECT c.id, c.name, c.email, c.phone,
             COUNT(s.id) as total_sales,
             COALESCE(SUM(s.total_amount), 0.00) as total_spent
      FROM customers c
      LEFT JOIN sales s ON c.id = s.customer_id
      GROUP BY c.id
      ORDER BY total_spent DESC
    `);
    res.json({ success: true, data: rows });
  } catch (error) {
    next(error);
  }
};

// 6. Profit and Loss Report
export const getProfitLossReport = async (req: Request, res: Response, next: NextFunction) => {
  const { startDate, endDate } = req.query;

  try {
    const params: any[] = [];
    const salesParams: any[] = [];
    const purchasesParams: any[] = [];

    let salesWhere = '';
    let purchasesWhere = '';

    if (startDate && endDate) {
      salesWhere = 'WHERE sale_date BETWEEN ? AND ?';
      purchasesWhere = 'WHERE purchase_date BETWEEN ? AND ?';
      salesParams.push(`${startDate} 00:00:00`, `${endDate} 23:59:59`);
      purchasesParams.push(`${startDate} 00:00:00`, `${endDate} 23:59:59`);
    }

    // A. Revenue (total amount invoiced)
    const [revenueRow] = await pool.query(`SELECT SUM(total_amount) as total FROM sales ${salesWhere}`, salesParams) as any[];
    const revenue = Number(revenueRow[0].total) || 0.00;

    // B. Cost of Goods Sold (COGS)
    // Joined with products cost price at time of query to estimate cost of inventory sold
    let cogsWhere = '';
    const cogsParams: any[] = [];
    if (startDate && endDate) {
      cogsWhere = 'WHERE s.sale_date BETWEEN ? AND ?';
      cogsParams.push(`${startDate} 00:00:00`, `${endDate} 23:59:59`);
    }

    const [cogsRow] = await pool.query(`
      SELECT SUM(si.quantity * p.cost_price) as total_cogs
      FROM sale_items si
      JOIN sales s ON si.sale_id = s.id
      JOIN products p ON si.product_id = p.id
      ${cogsWhere}
    `, cogsParams) as any[];
    const cogs = Number(cogsRow[0].total_cogs) || 0.00;

    // C. Purchases amount spent
    const [purchasesRow] = await pool.query(`SELECT SUM(total_amount) as total FROM purchases ${purchasesWhere}`, purchasesParams) as any[];
    const inventorySpent = Number(purchasesRow[0].total) || 0.00;

    // Calculate details
    const grossProfit = revenue - cogs;
    const netProfit = grossProfit; // Simulating net profit (gross profit minus operating expenses - operating expenses default to 0 for inventory logic)

    res.json({
      success: true,
      data: {
        revenue,
        cogs,
        grossProfit,
        netProfit,
        inventorySpent,
        startDate: startDate || null,
        endDate: endDate || null
      }
    });
  } catch (error) {
    next(error);
  }
};
