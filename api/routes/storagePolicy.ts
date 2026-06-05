import { Router, type Response } from 'express';
import { authMiddleware, adminMiddleware, type AuthRequest } from '../middleware/auth.js';
import { storagePolicyService } from '../services/storagePolicyService.js';

const router = Router();

// 所有路由都需要管理员权限
router.use(authMiddleware, adminMiddleware);

// 列出所有存储策略
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await storagePolicyService.listPolicies();
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 获取策略统计
router.get('/stats', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await storagePolicyService.getPolicyStats();
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 获取单个策略
router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await storagePolicyService.getPolicy(Number(req.params.id));
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 创建存储策略
router.post('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await storagePolicyService.createPolicy(req.body);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 更新存储策略
router.put('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await storagePolicyService.updatePolicy(Number(req.params.id), req.body);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 删除存储策略
router.delete('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await storagePolicyService.deletePolicy(Number(req.params.id));
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 测试策略连接
router.post('/:id/test', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await storagePolicyService.testPolicy(Number(req.params.id));
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 添加路由规则
router.post('/:id/rules', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await storagePolicyService.addRule(Number(req.params.id), req.body);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 删除路由规则
router.delete('/rules/:ruleId', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await storagePolicyService.deleteRule(Number(req.params.ruleId));
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

export default router;
