import { getDb, saveDb } from '../db/database.js';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';

export const shareService = {
  async createShare(userId: number, fileId: number, password?: string, expireAt?: string) {
    const db = await getDb();

    // 检查文件是否存在
    const file = db.exec(`SELECT id FROM files WHERE id = ${fileId} AND user_id = ${userId}`);
    if (!file[0]?.values?.length) throw new Error('文件不存在');

    const shareId = uuidv4().replace(/-/g, '').substring(0, 12);
    const passwordHash = password ? await bcrypt.hash(password, 10) : null;

    db.run('INSERT INTO shares (share_id, file_id, user_id, password_hash, expire_at) VALUES (?, ?, ?, ?, ?)',
      [shareId, fileId, userId, passwordHash, expireAt || null]);
    saveDb(db);

    return {
      shareId,
      link: `/share/${shareId}`,
    };
  },

  async getMyShares(userId: number) {
    const db = await getDb();

    const result = db.exec(`
      SELECT s.id, s.share_id, s.password_hash IS NOT NULL as has_password, s.expire_at, s.created_at,
             f.id as file_id, f.name as file_name, f.type as file_type, f.mime_type, f.size
      FROM shares s
      JOIN files f ON s.file_id = f.id
      WHERE s.user_id = ${userId}
      ORDER BY s.created_at DESC
    `);

    const shares = (result[0]?.values || []).map((row) => ({
      id: row[0] as number,
      shareId: row[1] as string,
      hasPassword: !!row[2],
      expireAt: row[3] as string | null,
      createdAt: row[4] as string,
      file: {
        id: row[5] as number,
        name: row[6] as string,
        type: row[7] as string,
        mimeType: row[8] as string | null,
        size: row[9] as number,
      },
    }));

    return shares;
  },

  async accessShare(shareId: string) {
    const db = await getDb();

    const result = db.exec(`SELECT s.id, s.share_id, s.password_hash, s.expire_at, s.file_id, f.name, f.type, f.mime_type, f.size FROM shares s JOIN files f ON s.file_id = f.id WHERE s.share_id = '${shareId}'`);
    const row = result[0]?.values?.[0];
    if (!row) throw new Error('分享不存在或已过期');

    // 检查是否过期
    const expireAt = row[4] as string | null;
    if (expireAt && new Date(expireAt) < new Date()) {
      // 删除过期分享
      db.run(`DELETE FROM shares WHERE share_id = '${shareId}'`);
      saveDb(db);
      throw new Error('分享已过期');
    }

    return {
      needPassword: !!(row[2] as string),
      file: {
        id: row[5] as number,
        name: row[6] as string,
        type: row[7] as string,
        mimeType: row[8] as string | null,
        size: row[9] as number,
      },
    };
  },

  async verifySharePassword(shareId: string, password: string) {
    const db = await getDb();

    const result = db.exec(`SELECT password_hash FROM shares WHERE share_id = '${shareId}'`);
    const row = result[0]?.values?.[0];
    if (!row) throw new Error('分享不存在');

    const passwordHash = row[0] as string;
    if (!passwordHash) return { success: true };

    const valid = await bcrypt.compare(password, passwordHash);
    if (!valid) throw new Error('密码错误');

    return { success: true };
  },

  async deleteShare(userId: number, shareId: string) {
    const db = await getDb();

    const share = db.exec(`SELECT id FROM shares WHERE share_id = '${shareId}' AND user_id = ${userId}`);
    if (!share[0]?.values?.length) throw new Error('分享不存在');

    db.run(`DELETE FROM shares WHERE share_id = '${shareId}'`);
    saveDb(db);

    return { success: true };
  },

  async getShareDownloadInfo(shareId: string) {
    const db = await getDb();

    const result = db.exec(`SELECT s.file_id, f.name, f.mime_type, f.size, f.storage_path FROM shares s JOIN files f ON s.file_id = f.id WHERE s.share_id = '${shareId}'`);
    const row = result[0]?.values?.[0];
    if (!row) throw new Error('分享不存在');

    // 检查是否过期
    const expireResult = db.exec(`SELECT expire_at FROM shares WHERE share_id = '${shareId}'`);
    const expireRow = expireResult[0]?.values?.[0];
    if (expireRow) {
      const expireAt = expireRow[0] as string | null;
      if (expireAt && new Date(expireAt) < new Date()) {
        throw new Error('分享已过期');
      }
    }

    return {
      storagePath: row[4] as string,
      name: row[1] as string,
      mimeType: row[2] as string,
      size: row[3] as number,
    };
  },
};
