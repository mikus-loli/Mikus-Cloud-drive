import { getDb, saveDb } from '../db/database.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

export const recycleBinService = {
  // 移动文件到回收站
  async moveToRecycleBin(userId: number, fileId: number) {
    const db = await getDb();

    const result = db.exec(`SELECT id, name, type, mime_type, size, hash, parent_id, storage_path FROM files WHERE id = ${fileId} AND user_id = ${userId}`);
    const row = result[0]?.values?.[0];
    if (!row) throw new Error('文件不存在');

    // 30天后自动清除
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    db.run('INSERT INTO recycle_bin (file_id, user_id, name, type, mime_type, size, hash, parent_id, storage_path, original_parent_id, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [row[0], userId, row[1], row[2], row[3], row[4], row[5], row[6], row[7], row[6], expiresAt]);

    // 如果是文件夹，也移动子文件
    if (row[2] === 'folder') {
      const children = db.exec(`SELECT id, name, type, mime_type, size, hash, parent_id, storage_path FROM files WHERE parent_id = ${fileId}`);
      for (const child of children[0]?.values || []) {
        db.run('INSERT INTO recycle_bin (file_id, user_id, name, type, mime_type, size, hash, parent_id, storage_path, original_parent_id, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [child[0], userId, child[1], child[2], child[3], child[4], child[5], child[6], child[7], fileId, expiresAt]);
      }
    }

    // 删除原文件记录（不删除物理文件）
    db.run(`DELETE FROM files WHERE id = ${fileId}`);
    saveDb(db);

    return { success: true };
  },

  // 列出回收站文件
  async listRecycleBin(userId: number, page = 1, limit = 50) {
    const db = await getDb();

    const countTop = db.exec(`SELECT COUNT(*) FROM recycle_bin WHERE user_id = ${userId}`);
    const total = (countTop[0]?.values?.[0]?.[0] as number) || 0;

    const offset = (page - 1) * limit;
    const result = db.exec(`SELECT id, file_id, name, type, mime_type, size, original_parent_id, deleted_at, expires_at FROM recycle_bin WHERE user_id = ${userId} ORDER BY deleted_at DESC LIMIT ${limit} OFFSET ${offset}`);

    const items = (result[0]?.values || []).map((row) => ({
      id: row[0] as number,
      fileId: row[1] as number,
      name: row[2] as string,
      type: row[3] as string,
      mimeType: row[4] as string | null,
      size: row[5] as number,
      originalParentId: row[6] as number | null,
      deletedAt: row[7] as string,
      expiresAt: row[8] as string,
    }));

    return { items, total };
  },

  // 恢复文件
  async restoreFile(userId: number, recycleId: number) {
    const db = await getDb();

    const result = db.exec(`SELECT file_id, name, type, mime_type, size, hash, original_parent_id, storage_path FROM recycle_bin WHERE id = ${recycleId} AND user_id = ${userId}`);
    const row = result[0]?.values?.[0];
    if (!row) throw new Error('回收站中不存在该文件');

    const originalParentId = row[6] as number | null;

    // 检查原父目录是否还存在
    let parentId: number | null = null;
    if (originalParentId) {
      const parentExists = db.exec(`SELECT id FROM files WHERE id = ${originalParentId} AND user_id = ${userId}`);
      if (parentExists[0]?.values?.length) {
        parentId = originalParentId;
      }
    }

    // 恢复文件记录
    db.run('INSERT INTO files (name, type, mime_type, size, hash, parent_id, user_id, storage_path) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [row[1], row[2], row[3], row[4], row[5], parentId, userId, row[7]]);

    // 从回收站删除
    db.run(`DELETE FROM recycle_bin WHERE id = ${recycleId}`);

    // 如果是文件夹，也恢复子文件
    if (row[2] === 'folder') {
      const newFolderId = db.exec('SELECT last_insert_rowid()');
      const folderId = newFolderId[0]?.values?.[0]?.[0] as number;

      const children = db.exec(`SELECT id, name, type, mime_type, size, hash, storage_path FROM recycle_bin WHERE user_id = ${userId} AND original_parent_id = ${row[0]}`);
      for (const child of children[0]?.values || []) {
        db.run('INSERT INTO files (name, type, mime_type, size, hash, parent_id, user_id, storage_path) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [child[1], child[2], child[3], child[4], child[5], folderId, userId, child[6]]);
        db.run(`DELETE FROM recycle_bin WHERE id = ${child[0]}`);
      }
    }

    saveDb(db);
    return { success: true };
  },

  // 永久删除
  async permanentDelete(userId: number, recycleId: number) {
    const db = await getDb();

    const result = db.exec(`SELECT id, type, size, storage_path FROM recycle_bin WHERE id = ${recycleId} AND user_id = ${userId}`);
    const row = result[0]?.values?.[0];
    if (!row) throw new Error('回收站中不存在该文件');

    const fileType = row[1] as string;
    const fileSize = row[2] as number;
    const storagePath = row[3] as string | null;

    // 删除物理文件
    if (fileType === 'file' && storagePath) {
      const fullPath = path.join(UPLOADS_DIR, storagePath);
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
      db.run(`UPDATE users SET storage_used = storage_used - ${fileSize} WHERE id = ${userId}`);
    }

    // 删除子文件
    if (fileType === 'folder') {
      const children = db.exec(`SELECT id, type, size, storage_path FROM recycle_bin WHERE user_id = ${userId} AND original_parent_id = ${row[0]}`);
      for (const child of children[0]?.values || []) {
        const childType = child[1] as string;
        const childSize = child[2] as number;
        const childPath = child[3] as string | null;
        if (childType === 'file' && childPath) {
          const fullPath = path.join(UPLOADS_DIR, childPath);
          if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
          db.run(`UPDATE users SET storage_used = storage_used - ${childSize} WHERE id = ${userId}`);
        }
        db.run(`DELETE FROM recycle_bin WHERE id = ${child[0]}`);
      }
    }

    db.run(`DELETE FROM recycle_bin WHERE id = ${recycleId}`);
    saveDb(db);

    return { success: true };
  },

  // 清空回收站
  async emptyRecycleBin(userId: number) {
    const db = await getDb();

    const items = db.exec(`SELECT id, type, size, storage_path FROM recycle_bin WHERE user_id = ${userId}`);
    for (const row of items[0]?.values || []) {
      const fileType = row[1] as string;
      const fileSize = row[2] as number;
      const storagePath = row[3] as string | null;

      if (fileType === 'file' && storagePath) {
        const fullPath = path.join(UPLOADS_DIR, storagePath);
        if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
        db.run(`UPDATE users SET storage_used = storage_used - ${fileSize} WHERE id = ${userId}`);
      }
    }

    db.run(`DELETE FROM recycle_bin WHERE user_id = ${userId}`);
    saveDb(db);

    return { success: true };
  },
};
