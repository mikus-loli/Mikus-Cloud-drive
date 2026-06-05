import { getDb, saveDb } from '../db/database.js';
import bcrypt from 'bcryptjs';
import { generateToken } from '../middleware/auth.js';

export const authService = {
  async register(email: string, password: string, nickname: string) {
    const db = await getDb();

    // 检查邮箱是否已存在
    const existing = db.exec(`SELECT id FROM users WHERE email = '${email}'`);
    if (existing[0]?.values?.length) {
      throw new Error('该邮箱已被注册');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    db.run('INSERT INTO users (email, password_hash, nickname) VALUES (?, ?, ?)', [email, passwordHash, nickname]);
    saveDb(db);

    const user = db.exec(`SELECT id, email, nickname, role, storage_used, storage_limit FROM users WHERE email = '${email}'`);
    const row = user[0]?.values?.[0];
    if (!row) throw new Error('注册失败');

    const userId = row[0] as number;
    const token = generateToken(userId);

    return {
      token,
      user: {
        id: userId,
        email: row[1] as string,
        nickname: row[2] as string,
        role: row[3] as string,
        storageUsed: row[4] as number,
        storageLimit: row[5] as number,
      },
    };
  },

  async login(email: string, password: string) {
    const db = await getDb();

    const result = db.exec(`SELECT id, email, password_hash, nickname, role, storage_used, storage_limit FROM users WHERE email = '${email}'`);
    const row = result[0]?.values?.[0];
    if (!row) throw new Error('邮箱或密码错误');

    const userId = row[0] as number;
    const passwordHash = row[2] as string;
    const valid = await bcrypt.compare(password, passwordHash);
    if (!valid) throw new Error('邮箱或密码错误');

    const token = generateToken(userId);

    return {
      token,
      user: {
        id: userId,
        email: row[1] as string,
        nickname: row[3] as string,
        role: row[4] as string,
        storageUsed: row[5] as number,
        storageLimit: row[6] as number,
      },
    };
  },

  async getMe(userId: number) {
    const db = await getDb();

    const result = db.exec(`SELECT id, email, nickname, avatar, role, storage_used, storage_limit FROM users WHERE id = ${userId}`);
    const row = result[0]?.values?.[0];
    if (!row) throw new Error('用户不存在');

    return {
      id: row[0] as number,
      email: row[1] as string,
      nickname: row[2] as string,
      avatar: row[3] as string | null,
      role: row[4] as string,
      storageUsed: row[5] as number,
      storageLimit: row[6] as number,
    };
  },

  async updateProfile(userId: number, data: { nickname?: string; avatar?: string }) {
    const db = await getDb();

    const sets: string[] = [];
    const values: unknown[] = [];

    if (data.nickname !== undefined) {
      sets.push('nickname = ?');
      values.push(data.nickname);
    }
    if (data.avatar !== undefined) {
      sets.push('avatar = ?');
      values.push(data.avatar);
    }

    if (sets.length === 0) throw new Error('没有需要更新的字段');

    sets.push("updated_at = datetime('now')");
    values.push(userId);

    db.run(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, values);
    saveDb(db);

    return this.getMe(userId);
  },

  async updatePassword(userId: number, oldPassword: string, newPassword: string) {
    const db = await getDb();

    const result = db.exec(`SELECT password_hash FROM users WHERE id = ${userId}`);
    const row = result[0]?.values?.[0];
    if (!row) throw new Error('用户不存在');

    const valid = await bcrypt.compare(oldPassword, row[0] as string);
    if (!valid) throw new Error('原密码错误');

    const newHash = await bcrypt.hash(newPassword, 10);
    db.run("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?", [newHash, userId]);
    saveDb(db);

    return { success: true };
  },
};
