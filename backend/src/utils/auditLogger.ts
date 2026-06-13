import pool from '../config/db';

export async function logActivity(
  userId: number | null,
  userEmail: string | null,
  action: string,
  module: string,
  description: string,
  ipAddress: string | null
) {
  try {
    await pool.query(
      `INSERT INTO audit_logs (user_id, user_email, action, module, description, ip_address) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, userEmail, action, module, description, ipAddress]
    );
  } catch (error) {
    console.error('Failed to write audit log:', error);
  }
}
