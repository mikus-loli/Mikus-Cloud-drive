import { Router, type Request, type Response } from 'express';
import { authMiddleware, type AuthRequest } from '../middleware/auth.js';
import { shareService } from '../services/shareService.js';
import { fileService } from '../services/fileService.js';
import path from 'path';
import fs from 'fs';

const UPLOADS_DIR = path.resolve(path.dirname(path.dirname(import.meta.url.replace('file://', ''))), 'uploads');

const router = Router();

// 创建分享
router.post('/', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { fileId, password, expireAt } = req.body;
    if (!fileId) {
      res.status(400).json({ success: false, error: '请选择要分享的文件' });
      return;
    }
    const data = await shareService.createShare(req.userId!, fileId, password, expireAt);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 我的分享列表
router.get('/', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await shareService.getMyShares(req.userId!);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 访问分享（公开）
router.get('/:shareId', async (req: Request, res: Response): Promise<void> => {
  try {
    const data = await shareService.accessShare(req.params.shareId);
    res.json({ success: true, data });
  } catch (error) {
    res.status(404).json({ success: false, error: (error as Error).message });
  }
});

// 验证分享密码
router.post('/:shareId/verify', async (req: Request, res: Response): Promise<void> => {
  try {
    const { password } = req.body;
    if (!password) {
      res.status(400).json({ success: false, error: '请输入密码' });
      return;
    }
    const data = await shareService.verifySharePassword(req.params.shareId, password);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 预览分享文件（内联显示）
router.get('/:shareId/preview', async (req: Request, res: Response): Promise<void> => {
  try {
    const info = await shareService.getShareDownloadInfo(req.params.shareId);
    const fullPath = path.join(UPLOADS_DIR, info.storagePath);
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ success: false, error: '文件不存在' });
      return;
    }
    res.setHeader('Content-Type', info.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Content-Length', info.size);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    const fileStream = fs.createReadStream(fullPath);
    fileStream.pipe(res);
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 下载分享文件
router.get('/:shareId/download', async (req: Request, res: Response): Promise<void> => {
  try {
    const info = await shareService.getShareDownloadInfo(req.params.shareId);
    const fullPath = path.join(UPLOADS_DIR, info.storagePath);
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ success: false, error: '文件不存在' });
      return;
    }
    res.setHeader('Content-Type', info.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(info.name)}"`);
    res.setHeader('Content-Length', info.size);
    const fileStream = fs.createReadStream(fullPath);
    fileStream.pipe(res);
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 删除分享
router.delete('/:shareId', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await shareService.deleteShare(req.userId!, req.params.shareId);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

export default router;
