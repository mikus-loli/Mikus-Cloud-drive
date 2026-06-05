import { Router, type Response } from 'express';
import { authMiddleware, type AuthRequest } from '../middleware/auth.js';
import { recycleBinService } from '../services/recycleBinService.js';

const router = Router();

router.use(authMiddleware);

// 列出回收站
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 50;
    const data = await recycleBinService.listRecycleBin(req.userId!, page, limit);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 恢复文件
router.put('/:id/restore', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await recycleBinService.restoreFile(req.userId!, Number(req.params.id));
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 永久删除
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await recycleBinService.permanentDelete(req.userId!, Number(req.params.id));
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 清空回收站
router.delete('/empty/all', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await recycleBinService.emptyRecycleBin(req.userId!);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

export default router;
