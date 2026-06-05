import { getDb, saveDb } from '../db/database.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { recycleBinService } from './recycleBinService.js';
import { isImageFile, generateAllThumbnails } from './thumbnailService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');
const CHUNKS_DIR = path.join(UPLOADS_DIR, 'chunks');

// 文件扩展名到 MIME 类型的映射
const MIME_MAP: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.jpe': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.tiff': 'image/tiff', '.tif': 'image/tiff',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.avi': 'video/x-msvideo',
  '.mov': 'video/quicktime',
  '.mkv': 'video/x-matroska',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
  '.aac': 'audio/aac',
  '.m4a': 'audio/mp4',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.zip': 'application/zip',
  '.rar': 'application/x-rar-compressed',
  '.7z': 'application/x-7z-compressed',
  '.tar': 'application/x-tar',
  '.gz': 'application/gzip',
  '.txt': 'text/plain',
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.ts': 'text/typescript',
  '.json': 'application/json',
  '.xml': 'text/xml',
  '.md': 'text/markdown',
  '.py': 'text/x-python',
  '.java': 'text/x-java-source',
  '.c': 'text/x-c',
  '.cpp': 'text/x-c++src',
  '.h': 'text/x-c',
};

function detectMimeType(filename: string, fallbackMime?: string): string {
  const ext = path.extname(filename).toLowerCase();
  const detected = MIME_MAP[ext];
  if (detected) return detected;
  // 如果 fallback 不是 application/octet-stream，使用 fallback
  if (fallbackMime && fallbackMime !== 'application/octet-stream') return fallbackMime;
  return 'application/octet-stream';
}

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function getFileType(mimeType: string): string {
  if (!mimeType) return 'other';
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType === 'application/pdf') return 'pdf';
  if (mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('7z') || mimeType.includes('tar') || mimeType.includes('gz')) return 'archive';
  if (mimeType.includes('word') || mimeType.includes('document') || mimeType.includes('spreadsheet') || mimeType.includes('presentation') || mimeType.includes('msword') || mimeType.includes('officedocument')) return 'document';
  if (mimeType.startsWith('text/') || mimeType.includes('json') || mimeType.includes('xml') || mimeType.includes('javascript') || mimeType.includes('typescript')) return 'code';
  return 'other';
}

export const fileService = {
  async checkStorageQuota(userId: number, additionalBytes: number): Promise<void> {
    const db = await getDb();
    const result = db.exec(`SELECT storage_used, storage_limit FROM users WHERE id = ${userId}`);
    const row = result[0]?.values?.[0];
    if (!row) throw new Error('用户不存在');
    
    const used = row[0] as number;
    const limit = row[1] as number;
    
    if (used + additionalBytes > limit) {
      throw new Error('存储空间不足，无法上传文件');
    }
  },

  async listFiles(userId: number, parentId: number | null, type?: string, search?: string, page = 1, limit = 50) {
    const db = await getDb();

    const conditions: string[] = [`user_id = ${userId}`];

    // 搜索时不限制 parentId，否则按 parentId 过滤
    if (search) {
      conditions.push(`name LIKE '%${search}%'`);
    } else if (parentId !== null && parentId !== undefined) {
      conditions.push(`parent_id = ${parentId}`);
    } else {
      conditions.push('parent_id IS NULL');
    }

    if (type) {
      if (type === 'image') conditions.push(`mime_type LIKE 'image/%'`);
      else if (type === 'video') conditions.push(`mime_type LIKE 'video/%'`);
      else if (type === 'audio') conditions.push(`mime_type LIKE 'audio/%'`);
      else if (type === 'document') conditions.push(`(mime_type LIKE 'text/%' OR mime_type LIKE '%pdf%' OR mime_type LIKE '%document%' OR mime_type LIKE '%spreadsheet%')`);
      else if (type === 'archive') conditions.push(`(mime_type LIKE '%zip%' OR mime_type LIKE '%rar%' OR mime_type LIKE '%7z%' OR mime_type LIKE '%tar%' OR mime_type LIKE '%gz%')`);
      else if (type === 'code') conditions.push(`(mime_type LIKE '%json%' OR mime_type LIKE '%xml%' OR mime_type LIKE '%javascript%' OR mime_type LIKE '%typescript%')`);
      else if (type === 'folder') conditions.push(`type = 'folder'`);
    }

    const where = conditions.join(' AND ');
    const offset = (page - 1) * limit;

    const countResult = db.exec(`SELECT COUNT(*) as total FROM files WHERE ${where}`);
    const total = (countResult[0]?.values?.[0]?.[0] as number) || 0;

    const result = db.exec(`SELECT id, name, type, mime_type, size, hash, parent_id, storage_path, created_at, updated_at FROM files WHERE ${where} ORDER BY type DESC, name ASC LIMIT ${limit} OFFSET ${offset}`);

    const files = (result[0]?.values || []).map((row) => ({
      id: row[0] as number,
      name: row[1] as string,
      type: row[2] as string,
      mimeType: row[3] as string | null,
      size: row[4] as number,
      hash: row[5] as string | null,
      parentId: row[6] as number | null,
      storagePath: row[7] as string | null,
      createdAt: row[8] as string,
      updatedAt: row[9] as string,
    }));

    return { files, total };
  },

  async createFolder(userId: number, name: string, parentId: number | null) {
    const db = await getDb();

    // 检查同名文件夹
    const parentCond = parentId ? `= ${parentId}` : 'IS NULL';
    const existing = db.exec(`SELECT id FROM files WHERE user_id = ${userId} AND name = '${name}' AND type = 'folder' AND parent_id ${parentCond}`);
    if (existing[0]?.values?.length) throw new Error('同名文件夹已存在');

    db.run('INSERT INTO files (name, type, parent_id, user_id) VALUES (?, ?, ?, ?)', [name, 'folder', parentId, userId]);
    saveDb(db);

    const result = db.exec(`SELECT id, name, type, mime_type, size, parent_id, created_at, updated_at FROM files WHERE user_id = ${userId} AND name = '${name}' AND type = 'folder' ORDER BY id DESC LIMIT 1`);
    const row = result[0]?.values?.[0];
    if (!row) throw new Error('创建文件夹失败');

    return {
      id: row[0] as number,
      name: row[1] as string,
      type: row[2] as string,
      mimeType: row[3] as string | null,
      size: row[4] as number,
      parentId: row[5] as number | null,
      createdAt: row[6] as string,
      updatedAt: row[7] as string,
    };
  },

  async renameFile(userId: number, fileId: number, name: string) {
    const db = await getDb();

    const file = db.exec(`SELECT id FROM files WHERE id = ${fileId} AND user_id = ${userId}`);
    if (!file[0]?.values?.length) throw new Error('文件不存在');

    db.run("UPDATE files SET name = ?, updated_at = datetime('now') WHERE id = ?", [name, fileId]);
    saveDb(db);

    return { id: fileId, name };
  },

  async moveFile(userId: number, fileId: number, parentId: number | null) {
    const db = await getDb();

    const file = db.exec(`SELECT id FROM files WHERE id = ${fileId} AND user_id = ${userId}`);
    if (!file[0]?.values?.length) throw new Error('文件不存在');

    if (parentId !== null) {
      const parent = db.exec(`SELECT id FROM files WHERE id = ${parentId} AND user_id = ${userId} AND type = 'folder'`);
      if (!parent[0]?.values?.length) throw new Error('目标文件夹不存在');
    }

    db.run('UPDATE files SET parent_id = ? WHERE id = ?', [parentId, fileId]);
    saveDb(db);

    return { id: fileId, parentId };
  },

  async copyFile(userId: number, fileId: number, parentId: number | null) {
    const db = await getDb();

    const result = db.exec(`SELECT id, name, type, mime_type, size, hash, storage_path FROM files WHERE id = ${fileId} AND user_id = ${userId}`);
    const row = result[0]?.values?.[0];
    if (!row) throw new Error('文件不存在');

    const name = row[1] as string;
    const type = row[2] as string;
    const mimeType = row[3] as string | null;
    const size = row[4] as number;
    const hash = row[5] as string | null;
    const storagePath = row[6] as string | null;

    // 检查存储空间
    await this.checkStorageQuota(userId, size);

    // 创建副本记录（指向相同物理文件）
    const copyName = `${name}${type === 'file' ? ' - 副本' : ''}`;
    db.run('INSERT INTO files (name, type, mime_type, size, hash, parent_id, user_id, storage_path) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [copyName, type, mimeType, size, hash, parentId, userId, storagePath]);

    // 更新存储用量
    db.run(`UPDATE users SET storage_used = storage_used + ${size} WHERE id = ${userId}`);
    saveDb(db);

    const newFile = db.exec(`SELECT id, name, type, mime_type, size, parent_id, created_at, updated_at FROM files WHERE user_id = ${userId} AND name = '${copyName}' ORDER BY id DESC LIMIT 1`);
    const newRow = newFile[0]?.values?.[0];
    if (!newRow) throw new Error('复制文件失败');

    return {
      id: newRow[0] as number,
      name: newRow[1] as string,
      type: newRow[2] as string,
      mimeType: newRow[3] as string | null,
      size: newRow[4] as number,
      parentId: newRow[5] as number | null,
      createdAt: newRow[6] as string,
      updatedAt: newRow[7] as string,
    };
  },

  async deleteFile(userId: number, fileId: number) {
    // 移动到回收站而非永久删除
    return await recycleBinService.moveToRecycleBin(userId, fileId);
  },

  async getDownloadInfo(userId: number, fileId: number) {
    const db = await getDb();

    const result = db.exec(`SELECT id, name, mime_type, size, storage_path FROM files WHERE id = ${fileId} AND user_id = ${userId}`);
    const row = result[0]?.values?.[0];
    if (!row) throw new Error('文件不存在');

    const storagePath = row[4] as string;
    if (!storagePath) throw new Error('文件存储路径不存在');

    const fullPath = path.join(UPLOADS_DIR, storagePath);
    if (!fs.existsSync(fullPath)) throw new Error('物理文件不存在');

    return {
      path: fullPath,
      name: row[1] as string,
      mimeType: row[2] as string,
      size: row[3] as number,
    };
  },

  async checkHash(userId: number, hash: string, name: string, size: number, parentId: number | null) {
    const db = await getDb();

    // 检查是否有相同hash的文件（秒传）
    const existing = db.exec(`SELECT id FROM files WHERE hash = '${hash}' AND user_id = ${userId} LIMIT 1`);
    if (existing[0]?.values?.length) {
      const sourceId = existing[0].values[0][0] as number;

      // 获取源文件信息
      const source = db.exec(`SELECT storage_path, mime_type FROM files WHERE id = ${sourceId}`);
      const sourceRow = source[0]?.values?.[0];
      if (!sourceRow) return { exists: false };

      const storagePath = sourceRow[0] as string;
      const mimeType = sourceRow[1] as string;

      // 创建新的文件记录（指向相同物理文件）
      db.run('INSERT INTO files (name, type, mime_type, size, hash, parent_id, user_id, storage_path) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [name, 'file', mimeType, size, hash, parentId, userId, storagePath]);
      saveDb(db);

      // 更新存储用量
      db.run(`UPDATE users SET storage_used = storage_used + ${size} WHERE id = ${userId}`);
      saveDb(db);

      const newFile = db.exec(`SELECT id FROM files WHERE user_id = ${userId} AND hash = '${hash}' AND name = '${name}' ORDER BY id DESC LIMIT 1`);
      const newId = newFile[0]?.values?.[0]?.[0] as number;

      return { exists: true, fileId: newId };
    }

    return { exists: false };
  },

  async uploadChunk(uploadId: string, chunkIndex: number, chunkBuffer: Buffer) {
    ensureDir(path.join(CHUNKS_DIR, uploadId));

    const chunkPath = path.join(CHUNKS_DIR, uploadId, `${chunkIndex}`);
    fs.writeFileSync(chunkPath, chunkBuffer);

    const db = await getDb();
    db.run('INSERT INTO upload_chunks (upload_id, chunk_index, storage_path) VALUES (?, ?, ?)',
      [uploadId, chunkIndex, chunkPath]);
    saveDb(db);

    return { success: true };
  },

  async mergeChunks(userId: number, uploadId: string, name: string, totalChunks: number, size: number, hash: string, mimeType: string, parentId: number | null) {
    const db = await getDb();

    await this.checkStorageQuota(userId, size);

    // 使用扩展名检测 MIME 类型
    const detectedMimeType = detectMimeType(name, mimeType);

    // 检查所有分片是否已上传
    const chunks = db.exec(`SELECT chunk_index, storage_path FROM upload_chunks WHERE upload_id = '${uploadId}' ORDER BY chunk_index`);
    if ((chunks[0]?.values?.length || 0) < totalChunks) {
      throw new Error('部分分片尚未上传完成');
    }

    // 合并文件
    const userDir = path.join(UPLOADS_DIR, String(userId));
    ensureDir(userDir);

    const ext = path.extname(name) || '';
    const fileName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    const storagePath = path.join(String(userId), fileName);
    const fullPath = path.join(UPLOADS_DIR, storagePath);

    const writeStream = fs.createWriteStream(fullPath);
    for (const row of chunks[0]?.values || []) {
      const chunkPath = row[1] as string;
      if (fs.existsSync(chunkPath)) {
        const data = fs.readFileSync(chunkPath);
        writeStream.write(data);
      }
    }
    writeStream.end();

    // 等待写入完成
    await new Promise<void>((resolve) => writeStream.on('finish', resolve));

    // 创建文件记录
    db.run('INSERT INTO files (name, type, mime_type, size, hash, parent_id, user_id, storage_path) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [name, 'file', detectedMimeType, size, hash, parentId, userId, storagePath]);

    // 更新存储用量
    db.run(`UPDATE users SET storage_used = storage_used + ${size} WHERE id = ${userId}`);

    // 清理分片
    const chunkDir = path.join(CHUNKS_DIR, uploadId);
    if (fs.existsSync(chunkDir)) {
      fs.rmSync(chunkDir, { recursive: true, force: true });
    }
    db.exec(`DELETE FROM upload_chunks WHERE upload_id = '${uploadId}'`);

    saveDb(db);

    const newFile = db.exec(`SELECT id, name, type, mime_type, size, parent_id, created_at, updated_at FROM files WHERE user_id = ${userId} AND storage_path = '${storagePath}' ORDER BY id DESC LIMIT 1`);
    const row = newFile[0]?.values?.[0];
    if (!row) throw new Error('文件创建失败');

    // 图片文件自动生成缩略图
    const fileId = row[0] as number;
    const fileMimeType = row[3] as string | null;
    if (fileMimeType && isImageFile(fileMimeType)) {
      generateAllThumbnails(fullPath, fileId).catch(err => {
        console.error(`缩略图生成失败 (fileId=${fileId}):`, err.message);
      });
    }

    return {
      id: fileId,
      name: row[1] as string,
      type: row[2] as string,
      mimeType: fileMimeType,
      size: row[4] as number,
      parentId: row[5] as number | null,
      createdAt: row[6] as string,
      updatedAt: row[7] as string,
    };
  },

  async uploadSingleFile(userId: number, file: { originalname: string; mimetype: string; size: number; buffer: Buffer }, parentId: number | null) {
    const db = await getDb();

    await this.checkStorageQuota(userId, file.size);

    // 使用扩展名检测 MIME 类型（multer v2 可能返回 application/octet-stream）
    const mimeType = detectMimeType(file.originalname, file.mimetype);

    const userDir = path.join(UPLOADS_DIR, String(userId));
    ensureDir(userDir);

    const ext = path.extname(file.originalname) || '';
    const fileName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    const storagePath = path.join(String(userId), fileName);
    const fullPath = path.join(UPLOADS_DIR, storagePath);

    fs.writeFileSync(fullPath, file.buffer);

    const hash = crypto.createHash('md5').update(file.buffer).digest('hex');

    // Check for existing file with same name in same folder
    const parentCond = parentId ? `= ${parentId}` : 'IS NULL';
    const existingFile = db.exec(`SELECT id, storage_path, size, hash FROM files WHERE user_id = ${userId} AND name = '${file.originalname}' AND parent_id ${parentCond} AND type = 'file'`);
    if (existingFile[0]?.values?.length) {
      const existingRow = existingFile[0].values[0];
      const existingId = existingRow[0] as number;
      const existingPath = existingRow[1] as string;
      const existingSize = existingRow[2] as number;
      const existingHash = existingRow[3] as string;

      // Save old version
      db.run('INSERT INTO file_versions (file_id, storage_path, size, hash) VALUES (?, ?, ?, ?)',
        [existingId, existingPath, existingSize, existingHash]);

      // Delete old file record (keep the version)
      db.run(`DELETE FROM files WHERE id = ${existingId}`);
    }

    db.run('INSERT INTO files (name, type, mime_type, size, hash, parent_id, user_id, storage_path) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [file.originalname, 'file', mimeType, file.size, hash, parentId, userId, storagePath]);

    db.run(`UPDATE users SET storage_used = storage_used + ${file.size} WHERE id = ${userId}`);
    saveDb(db);

    const newFile = db.exec(`SELECT id, name, type, mime_type, size, parent_id, created_at, updated_at FROM files WHERE user_id = ${userId} AND storage_path = '${storagePath}' ORDER BY id DESC LIMIT 1`);
    const row = newFile[0]?.values?.[0];
    if (!row) throw new Error('文件创建失败');

    // 图片文件自动生成缩略图
    const fileId = row[0] as number;
    const fileMimeType = row[3] as string | null;
    if (fileMimeType && isImageFile(fileMimeType)) {
      generateAllThumbnails(fullPath, fileId).catch(err => {
        console.error(`缩略图生成失败 (fileId=${fileId}):`, err.message);
      });
    }

    return {
      id: fileId,
      name: row[1] as string,
      type: row[2] as string,
      mimeType: fileMimeType,
      size: row[4] as number,
      parentId: row[5] as number | null,
      createdAt: row[6] as string,
      updatedAt: row[7] as string,
    };
  },

  async getFileInfo(userId: number, fileId: number) {
    const db = await getDb();

    const result = db.exec(`SELECT id, name, type, mime_type, size, hash, parent_id, storage_path, created_at, updated_at FROM files WHERE id = ${fileId} AND user_id = ${userId}`);
    const row = result[0]?.values?.[0];
    if (!row) throw new Error('文件不存在');

    return {
      id: row[0] as number,
      name: row[1] as string,
      type: row[2] as string,
      mimeType: row[3] as string | null,
      size: row[4] as number,
      hash: row[5] as string | null,
      parentId: row[6] as number | null,
      storagePath: row[7] as string | null,
      createdAt: row[8] as string,
      updatedAt: row[9] as string,
    };
  },

  async getPublicFileInfo(fileId: number) {
    const db = await getDb();

    const result = db.exec(`SELECT id, name, type, mime_type, size FROM files WHERE id = ${fileId}`);
    const row = result[0]?.values?.[0];
    if (!row) throw new Error('文件不存在');

    return {
      id: row[0] as number,
      name: row[1] as string,
      type: row[2] as string,
      mimeType: row[3] as string | null,
      size: row[4] as number,
    };
  },
};
