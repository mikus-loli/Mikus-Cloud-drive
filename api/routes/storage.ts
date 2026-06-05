import { Router, type Response } from 'express';
import { authMiddleware, type AuthRequest } from '../middleware/auth.js';
import { storageService } from '../services/storageService.js';

const router = Router();

// 获取存储统计
router.get('/stats', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await storageService.getStats(req.userId!);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 获取服务器磁盘实际容量（管理员）
router.get('/disk', authMiddleware, async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await storageService.getDiskInfo();
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

export default router;
