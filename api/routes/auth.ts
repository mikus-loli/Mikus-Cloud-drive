import { Router, type Request, type Response } from 'express';
import { authService } from '../services/authService.js';
import { authMiddleware, type AuthRequest } from '../middleware/auth.js';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { getDb, saveDb } from '../db/database.js';

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

const router = Router();

// 注册
router.post('/register', async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password, nickname } = req.body;
    if (!email || !password || !nickname) {
      res.status(400).json({ success: false, error: '请填写所有必填字段' });
      return;
    }
    const data = await authService.register(email, password, nickname);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 登录
router.post('/login', async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ success: false, error: '请填写邮箱和密码' });
      return;
    }
    const data = await authService.login(email, password);
    res.json({ success: true, data });
  } catch (error) {
    res.status(401).json({ success: false, error: (error as Error).message });
  }
});

// 获取当前用户
router.get('/me', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await authService.getMe(req.userId!);
    res.json({ success: true, data: user });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 更新个人信息
router.put('/profile', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await authService.updateProfile(req.userId!, req.body);
    res.json({ success: true, data: user });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 上传头像
router.put('/avatar', authMiddleware, avatarUpload.single('avatar'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({ success: false, error: '请选择头像文件' });
      return;
    }
    const userId = req.userId!;
    const db = await getDb();
    
    // 保存头像文件
    const avatarDir = path.resolve(path.dirname(path.dirname(import.meta.url.replace('file://', ''))), 'uploads/avatars');
    if (!fs.existsSync(avatarDir)) {
      fs.mkdirSync(avatarDir, { recursive: true });
    }
    
    const ext = path.extname(req.file.originalname) || '.png';
    const avatarName = `${userId}-${Date.now()}${ext}`;
    const avatarPath = path.join(avatarDir, avatarName);
    fs.writeFileSync(avatarPath, req.file.buffer);
    
    const avatarUrl = `/uploads/avatars/${avatarName}`;
    
    db.run('UPDATE users SET avatar = ?, updated_at = datetime(\'now\') WHERE id = ?', [avatarUrl, userId]);
    saveDb(db);
    
    res.json({ success: true, data: { avatar: avatarUrl } });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 修改密码
router.put('/password', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) {
      res.status(400).json({ success: false, error: '请填写原密码和新密码' });
      return;
    }
    const data = await authService.updatePassword(req.userId!, oldPassword, newPassword);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

export default router;
