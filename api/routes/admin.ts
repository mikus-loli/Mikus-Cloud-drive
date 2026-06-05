import { Router, type Response } from 'express';
import { authMiddleware, adminMiddleware, type AuthRequest } from '../middleware/auth.js';
import { adminStorageService } from '../services/adminStorageService.js';

const router = Router();

// 所有管理员路由都需要认证 + 管理员权限
router.use(authMiddleware, adminMiddleware);

// 系统全局存储概览
router.get('/overview', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await adminStorageService.getSystemOverview();
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 用户存储列表
router.get('/users', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const search = req.query.search as string | undefined;
    const data = await adminStorageService.listUserStorage(page, limit, search);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 用户存储详情
router.get('/users/:userId', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await adminStorageService.getUserStorageDetail(Number(req.params.userId));
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 调整用户存储容量
router.put('/users/:userId/adjust', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { newLimit, reason } = req.body;
    if (newLimit === undefined || newLimit < 0) {
      res.status(400).json({ success: false, error: '请提供有效的新容量值' });
      return;
    }
    const data = await adminStorageService.adjustStorage(req.userId!, Number(req.params.userId), newLimit, reason || '');
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 批量调整存储容量
router.put('/users/batch-adjust', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { userIds, newLimit, reason } = req.body;
    if (!Array.isArray(userIds) || userIds.length === 0 || newLimit === undefined) {
      res.status(400).json({ success: false, error: '请提供用户列表和新容量值' });
      return;
    }
    const data = await adminStorageService.batchAdjustStorage(req.userId!, userIds, newLimit, reason || '');
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 存储变更历史
router.get('/change-logs', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const userId = req.query.userId ? Number(req.query.userId) : undefined;
    const data = await adminStorageService.getChangeLogs(userId, page, limit);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 获取用户阈值设置
router.get('/thresholds/:userId', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await adminStorageService.getThreshold(Number(req.params.userId));
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 设置用户阈值
router.put('/thresholds/:userId', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { warningPercent, criticalPercent, notifyEnabled } = req.body;
    if (warningPercent === undefined || criticalPercent === undefined) {
      res.status(400).json({ success: false, error: '请提供预警阈值和严重阈值' });
      return;
    }
    const data = await adminStorageService.setThreshold(
      Number(req.params.userId),
      warningPercent,
      criticalPercent,
      notifyEnabled !== false,
    );
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 批量设置阈值
router.put('/thresholds/batch', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { userIds, warningPercent, criticalPercent, notifyEnabled } = req.body;
    if (!Array.isArray(userIds) || userIds.length === 0) {
      res.status(400).json({ success: false, error: '请提供用户列表' });
      return;
    }
    const data = await adminStorageService.batchSetThreshold(userIds, warningPercent, criticalPercent, notifyEnabled !== false);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 预警列表
router.get('/alerts', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 20;
    const userId = req.query.userId ? Number(req.query.userId) : undefined;
    const isRead = req.query.isRead === 'true' ? true : req.query.isRead === 'false' ? false : undefined;
    const data = await adminStorageService.getAlerts(userId, isRead, page, limit);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 标记预警已读
router.put('/alerts/:alertId/read', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await adminStorageService.markAlertRead(Number(req.params.alertId));
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 全部标记已读
router.put('/alerts/read-all', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await adminStorageService.markAllAlertsRead();
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

export default router;
