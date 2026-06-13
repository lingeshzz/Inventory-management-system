import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../config/db';
import { logActivity } from '../utils/auditLogger';

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_987654321_abc123';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';

export const register = async (req: Request, res: Response, next: NextFunction) => {
  const { name, email, password, roleName } = req.body;

  if (!name || !email || !password || !roleName) {
    return res.status(400).json({ success: false, message: 'All fields are required.' });
  }

  try {
    // Check if user already exists
    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]) as any[];
    if (existing.length > 0) {
      return res.status(400).json({ success: false, message: 'User with this email already exists.' });
    }

    // Get role ID
    const [roles] = await pool.query('SELECT id FROM roles WHERE name = ?', [roleName]) as any[];
    if (roles.length === 0) {
      return res.status(400).json({ success: false, message: `Invalid role selected: ${roleName}` });
    }
    const roleId = roles[0].id;

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Save user
    const [result] = await pool.query(
      'INSERT INTO users (name, email, password_hash, role_id) VALUES (?, ?, ?, ?)',
      [name, email, hashedPassword, roleId]
    ) as any[];

    // Log this action
    await logActivity(
      result.insertId,
      email,
      'User Registration',
      'Authentication',
      `Registered user "${name}" with role "${roleName}".`,
      req.ip || '127.0.0.1'
    );

    res.status(201).json({
      success: true,
      message: 'User registered successfully!'
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req: Request, res: Response, next: NextFunction) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email and password are required.' });
  }

  try {
    // Find user and join role
    const [users] = await pool.query(
      `SELECT u.id, u.name, u.email, u.password_hash, r.name as role 
       FROM users u 
       JOIN roles r ON u.role_id = r.id 
       WHERE u.email = ?`,
      [email]
    ) as any[];

    if (users.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const user = users[0];

    // Verify password
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    // Generate JWT
    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN as any }
    );

    // Log activity
    await logActivity(
      user.id,
      user.email,
      'User Login',
      'Authentication',
      `User ${user.email} logged in successfully.`,
      req.ip || '127.0.0.1'
    );

    res.json({
      success: true,
      message: 'Login successful!',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Not authenticated.' });
  }

  try {
    const [users] = await pool.query(
      `SELECT u.id, u.name, u.email, r.name as role 
       FROM users u 
       JOIN roles r ON u.role_id = r.id 
       WHERE u.id = ?`,
      [req.user.id]
    ) as any[];

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    res.json({
      success: true,
      user: users[0]
    });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Not authenticated.' });
  }

  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ success: false, message: 'Current and new passwords are required.' });
  }

  try {
    const [users] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]) as any[];
    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const isMatch = await bcrypt.compare(currentPassword, users[0].password_hash);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Incorrect current password.' });
    }

    const newHashed = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHashed, req.user.id]);

    await logActivity(
      req.user.id,
      req.user.email,
      'Change Password',
      'Authentication',
      `User ${req.user.email} changed their password.`,
      req.ip || '127.0.0.1'
    );

    res.json({
      success: true,
      message: 'Password updated successfully!'
    });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req: Request, res: Response, next: NextFunction) => {
  // Simple reset password simulation for admins or recovery
  const { email, newPassword } = req.body;

  if (!email || !newPassword) {
    return res.status(400).json({ success: false, message: 'Email and new password are required.' });
  }

  try {
    const [users] = await pool.query('SELECT id, name FROM users WHERE email = ?', [email]) as any[];
    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'User with this email not found.' });
    }

    const user = users[0];
    const newHashed = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHashed, user.id]);

    await logActivity(
      user.id,
      email,
      'Reset Password',
      'Authentication',
      `Password for ${email} was reset.`,
      req.ip || '127.0.0.1'
    );

    res.json({
      success: true,
      message: 'Password reset successfully!'
    });
  } catch (error) {
    next(error);
  }
};
