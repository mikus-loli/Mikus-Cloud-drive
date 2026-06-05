import { getDb, saveDb } from '../db/database.js';

export const versionService = {
  async createVersion(fileId: number, storagePath: string, size: number, hash: string) {
    const db = await getDb();

    db.run('INSERT INTO file_versions (file_id, storage_path, size, hash) VALUES (?, ?, ?, ?)',
      [fileId, storagePath, size, hash]);
    saveDb(db);

    return { success: true };
  },

  async getVersions(fileId: number) {
    const db = await getDb();

    const result = db.exec(`SELECT id, file_id, size, hash, created_at FROM file_versions WHERE file_id = ${fileId} ORDER BY created_at DESC`);
    const versions = (result[0]?.values || []).map((row) => ({
      id: row[0] as number,
      fileId: row[1] as number,
      size: row[2] as number,
      hash: row[3] as string,
      createdAt: row[4] as string,
    }));

    return versions;
  },

  async restoreVersion(userId: number, fileId: number, versionId: number) {
    const db = await getDb();

    // 获取当前文件信息
    const fileResult = db.exec(`SELECT storage_path, size, hash FROM files WHERE id = ${fileId} AND user_id = ${userId}`);
    const fileRow = fileResult[0]?.values?.[0];
    if (!fileRow) throw new Error('文件不存在');

    // 将当前版本保存到版本历史
    const currentPath = fileRow[0] as string;
    const currentSize = fileRow[1] as number;
    const currentHash = fileRow[2] as string;

    db.run('INSERT INTO file_versions (file_id, storage_path, size, hash) VALUES (?, ?, ?, ?)',
      [fileId, currentPath, currentSize, currentHash]);

    // 获取目标版本
    const versionResult = db.exec(`SELECT storage_path, size, hash FROM file_versions WHERE id = ${versionId} AND file_id = ${fileId}`);
    const versionRow = versionResult[0]?.values?.[0];
    if (!versionRow) throw new Error('版本不存在');

    const versionPath = versionRow[0] as string;
    const versionSize = versionRow[1] as number;
    const versionHash = versionRow[2] as string;

    // 更新文件指向版本
    db.run("UPDATE files SET storage_path = ?, size = ?, hash = ?, updated_at = datetime('now') WHERE id = ?",
      [versionPath, versionSize, versionHash, fileId]);

    // 更新存储用量差异
    const diff = versionSize - currentSize;
    if (diff !== 0) {
      db.run(`UPDATE users SET storage_used = storage_used + ${diff} WHERE id = ${userId}`);
    }

    // 删除已恢复的版本记录
    db.run(`DELETE FROM file_versions WHERE id = ${versionId}`);

    saveDb(db);

    return { success: true };
  },
};
