import pool from '../config/db';

export async function createNotification(type: string, message: string) {
  try {
    // Avoid creating duplicate unread alerts
    const [existing] = await pool.query(
      'SELECT id FROM notifications WHERE type = ? AND message = ? AND is_read = 0',
      [type, message]
    ) as any[];

    if (existing.length === 0) {
      await pool.query(
        'INSERT INTO notifications (type, message, is_read) VALUES (?, ?, FALSE)',
        [type, message]
      );
    }
  } catch (error) {
    console.error('Failed to create notification:', error);
  }
}

export async function checkProductStockAlerts(productId: number) {
  try {
    // Check product totals across all warehouses
    const [products] = await pool.query(
      'SELECT id, name, sku, quantity, reorder_level FROM products WHERE id = ?',
      [productId]
    ) as any[];

    if (products.length === 0) return;
    const product = products[0];

    if (product.quantity <= 0) {
      await createNotification(
        'Out of Stock',
        `Product "${product.name}" (${product.sku}) is completely Out of Stock.`
      );
    } else if (product.quantity <= product.reorder_level) {
      await createNotification(
        'Low Stock',
        `Product "${product.name}" (${product.sku}) is low on stock (${product.quantity} remaining, reorder level is ${product.reorder_level}).`
      );
    }
  } catch (error) {
    console.error('Error checking product stock alerts:', error);
  }
}
