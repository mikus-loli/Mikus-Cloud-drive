import { getDb } from '../db/database.js';
import os from 'os';
import path from 'path';
import fs from 'fs';

export const storageService = {
  async getStats(userId: number) {
    const db = await getDb();

    const userResult = db.exec(`SELECT storage_used, storage_limit FROM users WHERE id = ${userId}`);
    const userRow = userResult[0]?.values?.[0];
    if (!userRow) throw new Error('用户不存在');

    const used = userRow[0] as number;
    const limit = userRow[1] as number;

    // 按类型统计（含文件计数）
    const statsResult = db.exec(`SELECT mime_type, SUM(size) as total, COUNT(*) as count FROM files WHERE user_id = ${userId} AND type = 'file' GROUP BY 1`);

    let images = 0, videos = 0, audios = 0, documents = 0, archives = 0, code = 0, others = 0;
    let imageCount = 0, videoCount = 0, audioCount = 0, docCount = 0, archiveCount = 0, codeCount = 0, otherCount = 0;

    for (const row of statsResult[0]?.values || []) {
      const mimeType = (row[0] as string) || '';
      const total = (row[1] as number) || 0;
      const count = (row[2] as number) || 0;

      if (mimeType.startsWith('image/')) { images += total; imageCount += count; }
      else if (mimeType.startsWith('video/')) { videos += total; videoCount += count; }
      else if (mimeType.startsWith('audio/')) { audios += total; audioCount += count; }
      else if (mimeType.startsWith('text/') || mimeType.includes('pdf') || mimeType.includes('document') || mimeType.includes('spreadsheet') || mimeType.includes('presentation')) { documents += total; docCount += count; }
      else if (mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('7z') || mimeType.includes('tar') || mimeType.includes('gzip') || mimeType.includes('compressed')) { archives += total; archiveCount += count; }
      else if (mimeType.includes('javascript') || mimeType.includes('json') || mimeType.includes('xml') || mimeType.includes('html') || mimeType.includes('css') || mimeType.includes('typescript') || mimeType.includes('python') || mimeType.includes('java') || mimeType.includes('x-c')) { code += total; codeCount += count; }
      else { others += total; otherCount += count; }
    }

    return {
      used,
      limit,
      byType: {
        images, videos, audios, documents, archives, code, others,
        imageCount, videoCount, audioCount, docCount, archiveCount, codeCount, otherCount,
      },
    };
  },

  // 获取服务器磁盘实际容量信息
  async getDiskInfo() {
    const uploadsDir = path.resolve(process.cwd(), 'uploads');

    // 确保目录存在
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    // 计算上传目录实际占用大小
    let uploadsSize = 0;
    let uploadsFileCount = 0;
    const calcDirSize = (dirPath: string) => {
      const entries = fs.readdirSync(dirPath, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        if (entry.isFile()) {
          try {
            const stat = fs.statSync(fullPath);
            uploadsSize += stat.size;
            uploadsFileCount++;
          } catch { /* skip inaccessible files */ }
        } else if (entry.isDirectory()) {
          calcDirSize(fullPath);
        }
      }
    };
    calcDirSize(uploadsDir);

    // 获取磁盘总空间和可用空间
    let diskTotal = 0;
    let diskAvailable = 0;
    try {
      if (typeof fs.statfsSync === 'function') {
        const stats = fs.statfsSync(uploadsDir);
        diskTotal = (stats as any).blocks * (stats as any).bsize;
        diskAvailable = (stats as any).bavail * (stats as any).bsize;
      }
    } catch {
      // statfsSync 不可用，使用替代方案
    }

    // Windows 下使用 wmic 获取磁盘信息
    if (diskTotal === 0 && process.platform === 'win32') {
      try {
        const { execSync } = await import('child_process');
        const drive = path.parse(uploadsDir).root.replace('\\', '');
        const output = execSync(`wmic logicaldisk where "DeviceID='${drive}'" get Size,FreeSpace /format:list`, { encoding: 'utf-8' });
        const sizeMatch = output.match(/Size=(\d+)/);
        const freeMatch = output.match(/FreeSpace=(\d+)/);
        if (sizeMatch) diskTotal = parseInt(sizeMatch[1]);
        if (freeMatch) diskAvailable = parseInt(freeMatch[1]);
      } catch { /* fallback */ }
    }

    // 如果磁盘信息获取失败，使用 os 模块作为兜底
    if (diskTotal === 0) {
      const totalMem = os.totalmem();
      diskTotal = totalMem * 10;
      diskAvailable = os.freemem() * 10;
    }

    const diskUsed = diskTotal - diskAvailable;

    return {
      disk: {
        total: diskTotal,
        used: diskUsed,
        available: diskAvailable,
        usagePercent: diskTotal > 0 ? (diskUsed / diskTotal) * 100 : 0,
      },
      uploads: {
        size: uploadsSize,
        fileCount: uploadsFileCount,
        path: uploadsDir,
      },
    };
  },
};
