import { Request, Response, NextFunction } from 'express';
import pool from '../config/db';

// Get notifications
export const getNotifications = async (req: Request, res: Response, next: NextFunction) => {
  const { limit = '50', is_read } = req.query;

  try {
    let sql = 'SELECT * FROM notifications';
    const params: any[] = [];

    if (is_read !== undefined) {
      sql += ' WHERE is_read = ?';
      params.push(is_read === 'true' || is_read === '1' ? 1 : 0);
    }

    sql += ' ORDER BY created_at DESC LIMIT ?';
    params.push(parseInt(limit as string, 10));

    const [rows] = await pool.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (error) {
    next(error);
  }
};

// Mark single notification as read
export const markAsRead = async (req: Request, res: Response, next: NextFunction) => {
  const { id } = req.params;

  try {
    await pool.query('UPDATE notifications SET is_read = TRUE WHERE id = ?', [id]);
    res.json({ success: true, message: 'Notification marked as read.' });
  } catch (error) {
    next(error);
  }
};

// Mark all notifications as read
export const markAllAsRead = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await pool.query('UPDATE notifications SET is_read = TRUE');
    res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (error) {
    next(error);
  }
};
