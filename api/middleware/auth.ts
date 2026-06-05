import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { getDb } from '../db/database.js';

const JWT_SECRET = process.env.JWT_SECRET || 'mikus-cloud-drive-secret-key-2024';

export interface AuthRequest extends Request {
  userId?: number;
  userRole?: string;
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  let token = authHeader?.replace('Bearer ', '');

  // 支持从 URL query 参数读取 token（用于缩略图等直接资源访问）
  if (!token && req.query.token && typeof req.query.token === 'string') {
    token = req.query.token;
  }

  if (!token) {
    res.status(401).json({ success: false, error: '未提供认证令牌' });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: number };
    req.userId = decoded.userId;
    next();
  } catch {
    res.status(401).json({ success: false, error: '认证令牌无效或已过期' });
  }
}

export async function adminMiddleware(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  if (!req.userId) {
    res.status(401).json({ success: false, error: '未提供认证令牌' });
    return;
  }

  try {
    const db = await getDb();
    const result = db.exec(`SELECT role FROM users WHERE id = ${req.userId}`);
    const role = result[0]?.values?.[0]?.[0] as string;

    if (role !== 'admin') {
      res.status(403).json({ success: false, error: '需要管理员权限' });
      return;
    }

    req.userRole = 'admin';
    next();
  } catch {
    res.status(500).json({ success: false, error: '权限验证失败' });
  }
}

export function generateToken(userId: number): string {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '7d' });
}
