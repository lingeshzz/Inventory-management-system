import { Request, Response, NextFunction } from 'express';
import pool from '../config/db';

// Get paginated audit logs
export const getAuditLogs = async (req: Request, res: Response, next: NextFunction) => {
  const page = parseInt(req.query.page as string || '1', 10);
  const limit = parseInt(req.query.limit as string || '20', 10);
  const offset = (page - 1) * limit;

  const { search, module } = req.query;

  try {
    let sql = 'SELECT * FROM audit_logs';
    const whereClauses: string[] = [];
    const params: any[] = [];

    if (search) {
      whereClauses.push('(user_email LIKE ? OR action LIKE ? OR description LIKE ?)');
      const searchPattern = `%${search}%`;
      params.push(searchPattern, searchPattern, searchPattern);
    }

    if (module) {
      whereClauses.push('module = ?');
      params.push(module as string);
    }

    if (whereClauses.length > 0) {
      sql += ' WHERE ' + whereClauses.join(' AND ');
    }

    // Count query
    const countSql = `SELECT COUNT(*) as total FROM audit_logs ${whereClauses.length > 0 ? 'WHERE ' + whereClauses.join(' AND ') : ''}`;
    const [countRows] = await pool.query(countSql, params) as any[];
    const total = countRows[0].total;

    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';

    const [logs] = await pool.query(sql, [...params, limit, offset]) as any[];

    res.json({
      success: true,
      data: logs,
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
