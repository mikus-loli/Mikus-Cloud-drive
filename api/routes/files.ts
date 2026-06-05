import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { authMiddleware, type AuthRequest } from '../middleware/auth.js';
import { fileService } from '../services/fileService.js';
import { versionService } from '../services/versionService.js';
import { isImageFile, getThumbnailPath, generateThumbnail, hasThumbnail, type ThumbnailSize } from '../services/thumbnailService.js';
import path from 'path';
import fs from 'fs';

const router = Router();

// 配置 multer
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
});

// 列出文件
router.get('/', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const parentIdStr = req.query.parentId as string;
    const parentId = parentIdStr && parentIdStr !== 'null' ? Number(parentIdStr) : null;
    const type = req.query.type as string | undefined;
    const search = req.query.search as string | undefined;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 50;

    const data = await fileService.listFiles(req.userId!, parentId, type, search, page, limit);
    res.json({ success: true, data: data.files });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 创建文件夹
router.post('/folder', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, parentId } = req.body;
    if (!name) {
      res.status(400).json({ success: false, error: '请输入文件夹名称' });
      return;
    }
    const data = await fileService.createFolder(req.userId!, name, parentId ?? null);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 检查文件hash（秒传）
router.post('/check-hash', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { hash, name, size, parentId } = req.body;
    if (!hash || !name || size === undefined) {
      res.status(400).json({ success: false, error: '缺少必要参数' });
      return;
    }
    const data = await fileService.checkHash(req.userId!, hash, name, size, parentId ?? null);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 上传分片
router.post('/upload-chunk', authMiddleware, upload.single('file'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { uploadId, chunkIndex } = req.body;
    if (!uploadId || chunkIndex === undefined || !req.file) {
      res.status(400).json({ success: false, error: '缺少必要参数' });
      return;
    }
    const data = await fileService.uploadChunk(uploadId, Number(chunkIndex), req.file.buffer);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 合并分片
router.post('/merge-chunks', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { uploadId, name, totalChunks, size, hash, mimeType, parentId } = req.body;
    if (!uploadId || !name || !totalChunks || !size || !hash || !mimeType) {
      res.status(400).json({ success: false, error: '缺少必要参数' });
      return;
    }
    const data = await fileService.mergeChunks(req.userId!, uploadId, name, totalChunks, size, hash, mimeType, parentId ?? null);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 上传文件（单文件）
router.post('/upload', authMiddleware, upload.single('file'), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({ success: false, error: '请选择文件' });
      return;
    }
    const parentIdStr = req.body.parentId as string;
    const parentId = parentIdStr && parentIdStr !== 'null' ? Number(parentIdStr) : null;

    const data = await fileService.uploadSingleFile(req.userId!, {
      originalname: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
      buffer: req.file.buffer,
    }, parentId);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 批量删除
router.post('/batch-delete', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      res.status(400).json({ success: false, error: '请选择要删除的文件' });
      return;
    }
    const results = [];
    for (const id of ids) {
      try {
        await fileService.deleteFile(req.userId!, id);
        results.push({ id, success: true });
      } catch (error) {
        results.push({ id, success: false, error: (error as Error).message });
      }
    }
    res.json({ success: true, data: results });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 批量移动
router.post('/batch-move', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { ids, parentId } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      res.status(400).json({ success: false, error: '请选择要移动的文件' });
      return;
    }
    const results = [];
    for (const id of ids) {
      try {
        await fileService.moveFile(req.userId!, id, parentId ?? null);
        results.push({ id, success: true });
      } catch (error) {
        results.push({ id, success: false, error: (error as Error).message });
      }
    }
    res.json({ success: true, data: results });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 重命名
router.put('/:id/rename', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name } = req.body;
    if (!name) {
      res.status(400).json({ success: false, error: '请输入新名称' });
      return;
    }
    const data = await fileService.renameFile(req.userId!, Number(req.params.id), name);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 移动
router.put('/:id/move', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { parentId } = req.body;
    const data = await fileService.moveFile(req.userId!, Number(req.params.id), parentId ?? null);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 复制文件
router.post('/:id/copy', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await fileService.copyFile(req.userId!, Number(req.params.id), req.body.parentId ?? null);
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 删除
router.delete('/:id', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await fileService.deleteFile(req.userId!, Number(req.params.id));
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 预览文件（内联显示）
router.get('/:id/preview', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const info = await fileService.getDownloadInfo(req.userId!, Number(req.params.id));
    res.setHeader('Content-Type', info.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Content-Length', info.size);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    const fileStream = fs.createReadStream(info.path);
    fileStream.pipe(res);
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 获取缩略图
router.get('/:id/thumbnail', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const fileId = Number(req.params.id);
    const size = (req.query.size as ThumbnailSize) || 'small';

    // 验证文件属于当前用户
    const fileInfo = await fileService.getFileInfo(req.userId!, fileId);
    if (!fileInfo) {
      res.status(404).json({ success: false, error: '文件不存在' });
      return;
    }

    if (!isImageFile(fileInfo.mimeType)) {
      res.status(400).json({ success: false, error: '该文件不是图片，无法生成缩略图' });
      return;
    }

    // 检查缩略图是否已存在
    let thumbPath = getThumbnailPath(fileId, size);

    if (!thumbPath) {
      // 缩略图不存在，尝试生成
      const downloadInfo = await fileService.getDownloadInfo(req.userId!, fileId);
      try {
        const result = await generateThumbnail(downloadInfo.path, fileId, size);
        thumbPath = getThumbnailPath(fileId, size);
      } catch (err) {
        res.status(500).json({ success: false, error: `缩略图生成失败: ${(err as Error).message}` });
        return;
      }
    }

    if (!thumbPath || !fs.existsSync(thumbPath)) {
      res.status(404).json({ success: false, error: '缩略图不存在' });
      return;
    }

    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    const fileStream = fs.createReadStream(thumbPath);
    fileStream.pipe(res);
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 下载
router.get('/:id/download', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const info = await fileService.getDownloadInfo(req.userId!, Number(req.params.id));
    res.setHeader('Content-Type', info.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(info.name)}"`);
    res.setHeader('Content-Length', info.size);
    const fileStream = fs.createReadStream(info.path);
    fileStream.pipe(res);
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 获取文件信息
router.get('/:id', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await fileService.getFileInfo(req.userId!, Number(req.params.id));
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 获取版本列表
router.get('/:id/versions', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await versionService.getVersions(Number(req.params.id));
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

// 恢复版本
router.post('/:id/versions/:versionId/restore', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const data = await versionService.restoreVersion(req.userId!, Number(req.params.id), Number(req.params.versionId));
    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, error: (error as Error).message });
  }
});

export default router;
