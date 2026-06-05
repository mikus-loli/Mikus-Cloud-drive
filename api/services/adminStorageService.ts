import { getDb, saveDb } from '../db/database.js';

export const adminStorageService = {
  // 获取系统全局存储概览
  async getSystemOverview() {
    const db = await getDb();

    // 总用户数
    const userCountResult = db.exec('SELECT COUNT(*) FROM users');
    const totalUsers = (userCountResult[0]?.values?.[0]?.[0] as number) || 0;

    // 管理员数
    const adminCountResult = db.exec("SELECT COUNT(*) FROM users WHERE role = 'admin'");
    const adminCount = (adminCountResult[0]?.values?.[0]?.[0] as number) || 0;

    // 总分配容量、总已用容量
    const storageResult = db.exec('SELECT COALESCE(SUM(storage_limit), 0), COALESCE(SUM(storage_used), 0) FROM users');
    const totalAllocated = (storageResult[0]?.values?.[0]?.[0] as number) || 0;
    const totalUsed = (storageResult[0]?.values?.[0]?.[1] as number) || 0;

    // 总文件数
    const fileCountResult = db.exec("SELECT COUNT(*) FROM files WHERE type = 'file'");
    const totalFiles = (fileCountResult[0]?.values?.[0]?.[0] as number) || 0;

    // 今日新增用户
    const todayUsersResult = db.exec("SELECT COUNT(*) FROM users WHERE created_at >= date('now')");
    const todayNewUsers = (todayUsersResult[0]?.values?.[0]?.[0] as number) || 0;

    // 预警用户数（使用率超过80%）
    const alertUsersResult = db.exec("SELECT COUNT(*) FROM users WHERE storage_limit > 0 AND (CAST(storage_used AS REAL) / storage_limit) > 0.8");
    const alertUsers = (alertUsersResult[0]?.values?.[0]?.[0] as number) || 0;

    return {
      totalUsers,
      adminCount,
      totalAllocated,
      totalUsed,
      totalFiles,
      todayNewUsers,
      alertUsers,
      utilizationRate: totalAllocated > 0 ? (totalUsed / totalAllocated) * 100 : 0,
    };
  },

  // 获取所有用户存储使用列表（支持分页和搜索）
  async listUserStorage(page = 1, limit = 20, search?: string) {
    const db = await getDb();

    let where = '1=1';
    if (search) {
      where += ` AND (email LIKE '%${search}%' OR nickname LIKE '%${search}%')`;
    }

    const countResult = db.exec(`SELECT COUNT(*) FROM users WHERE ${where}`);
    const total = (countResult[0]?.values?.[0]?.[0] as number) || 0;

    const offset = (page - 1) * limit;
    const result = db.exec(`
      SELECT id, email, nickname, role, storage_used, storage_limit, created_at, updated_at
      FROM users WHERE ${where}
      ORDER BY (CAST(storage_used AS REAL) / CASE WHEN storage_limit > 0 THEN storage_limit ELSE 1 END) DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    const users = (result[0]?.values || []).map((row) => ({
      id: row[0] as number,
      email: row[1] as string,
      nickname: row[2] as string,
      role: row[3] as string,
      storageUsed: row[4] as number,
      storageLimit: row[5] as number,
      createdAt: row[6] as string,
      updatedAt: row[7] as string,
      usagePercent: row[5] as number > 0 ? ((row[4] as number) / (row[5] as number)) * 100 : 0,
    }));

    return { users, total, page, limit };
  },

  // 调整用户存储容量
  async adjustStorage(adminId: number, userId: number, newLimit: number, reason: string) {
    const db = await getDb();

    // 获取当前容量
    const userResult = db.exec(`SELECT storage_limit, storage_used FROM users WHERE id = ${userId}`);
    const userRow = userResult[0]?.values?.[0];
    if (!userRow) throw new Error('用户不存在');

    const oldLimit = userRow[0] as number;
    const used = userRow[1] as number;

    // 新容量不能小于已用容量
    if (newLimit < used) {
      throw new Error('新容量不能小于已使用容量');
    }

    // 确定变更类型
    let changeType: string;
    if (newLimit > oldLimit) {
      changeType = 'increase';
    } else if (newLimit < oldLimit) {
      changeType = 'decrease';
    } else {
      changeType = 'set';
    }

    // 更新用户存储限制
    db.run("UPDATE users SET storage_limit = ?, updated_at = datetime('now') WHERE id = ?", [newLimit, userId]);

    // 记录变更日志
    db.run('INSERT INTO storage_change_logs (user_id, admin_id, old_limit, new_limit, change_type, reason) VALUES (?, ?, ?, ?, ?, ?)',
      [userId, adminId, oldLimit, newLimit, changeType, reason || null]);

    // 检查是否触发预警
    await this.checkThreshold(userId);

    saveDb(db);

    return {
      userId,
      oldLimit,
      newLimit,
      changeType,
    };
  },

  // 批量调整存储容量
  async batchAdjustStorage(adminId: number, userIds: number[], newLimit: number, reason: string) {
    const results = [];
    for (const userId of userIds) {
      try {
        const result = await this.adjustStorage(adminId, userId, newLimit, reason);
        results.push({ userId, success: true, ...result });
      } catch (error) {
        results.push({ userId, success: false, error: (error as Error).message });
      }
    }
    return results;
  },

  // 获取存储变更历史
  async getChangeLogs(userId?: number, page = 1, limit = 20) {
    const db = await getDb();

    let where = '1=1';
    if (userId) {
      where += ` AND scl.user_id = ${userId}`;
    }

    const countResult = db.exec(`SELECT COUNT(*) FROM storage_change_logs scl WHERE ${where}`);
    const total = (countResult[0]?.values?.[0]?.[0] as number) || 0;

    const offset = (page - 1) * limit;
    const result = db.exec(`
      SELECT scl.id, scl.user_id, scl.admin_id, scl.old_limit, scl.new_limit,
             scl.change_type, scl.reason, scl.created_at,
             u.nickname as user_nickname, u.email as user_email,
             a.nickname as admin_nickname
      FROM storage_change_logs scl
      JOIN users u ON scl.user_id = u.id
      JOIN users a ON scl.admin_id = a.id
      WHERE ${where}
      ORDER BY scl.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    const logs = (result[0]?.values || []).map((row) => ({
      id: row[0] as number,
      userId: row[1] as number,
      adminId: row[2] as number,
      oldLimit: row[3] as number,
      newLimit: row[4] as number,
      changeType: row[5] as string,
      reason: row[6] as string | null,
      createdAt: row[7] as string,
      userNickname: row[8] as string,
      userEmail: row[9] as string,
      adminNickname: row[10] as string,
    }));

    return { logs, total, page, limit };
  },

  // 获取/设置用户存储阈值
  async getThreshold(userId: number) {
    const db = await getDb();

    const result = db.exec(`SELECT warning_percent, critical_percent, notify_enabled FROM storage_thresholds WHERE user_id = ${userId}`);
    const row = result[0]?.values?.[0];

    if (!row) {
      // 返回默认值
      return {
        userId,
        warningPercent: 80,
        criticalPercent: 95,
        notifyEnabled: true,
      };
    }

    return {
      userId,
      warningPercent: row[0] as number,
      criticalPercent: row[1] as number,
      notifyEnabled: !!row[2],
    };
  },

  async setThreshold(userId: number, warningPercent: number, criticalPercent: number, notifyEnabled: boolean) {
    const db = await getDb();

    if (warningPercent >= criticalPercent) {
      throw new Error('预警阈值必须小于严重阈值');
    }
    if (warningPercent < 1 || criticalPercent > 100) {
      throw new Error('阈值必须在1-100之间');
    }

    const existing = db.exec(`SELECT id FROM storage_thresholds WHERE user_id = ${userId}`);
    if (existing[0]?.values?.length) {
      db.run("UPDATE storage_thresholds SET warning_percent = ?, critical_percent = ?, notify_enabled = ?, updated_at = datetime('now') WHERE user_id = ?",
        [warningPercent, criticalPercent, notifyEnabled ? 1 : 0, userId]);
    } else {
      db.run('INSERT INTO storage_thresholds (user_id, warning_percent, critical_percent, notify_enabled) VALUES (?, ?, ?, ?)',
        [userId, warningPercent, criticalPercent, notifyEnabled ? 1 : 0]);
    }

    saveDb(db);

    return this.getThreshold(userId);
  },

  // 批量设置阈值
  async batchSetThreshold(userIds: number[], warningPercent: number, criticalPercent: number, notifyEnabled: boolean) {
    const results = [];
    for (const userId of userIds) {
      try {
        const result = await this.setThreshold(userId, warningPercent, criticalPercent, notifyEnabled);
        results.push({ userId, success: true, ...result });
      } catch (error) {
        results.push({ userId, success: false, error: (error as Error).message });
      }
    }
    return results;
  },

  // 检查用户是否触发预警
  async checkThreshold(userId: number) {
    const db = await getDb();

    const userResult = db.exec(`SELECT storage_used, storage_limit FROM users WHERE id = ${userId}`);
    const userRow = userResult[0]?.values?.[0];
    if (!userRow) return;

    const used = userRow[0] as number;
    const limit = userRow[1] as number;
    if (limit === 0) return;

    const usagePercent = (used / limit) * 100;
    const threshold = await this.getThreshold(userId);

    if (!threshold.notifyEnabled) return;

    if (usagePercent >= threshold.criticalPercent) {
      // 检查是否已有未读的严重预警
      const existing = db.exec(`SELECT id FROM storage_alerts WHERE user_id = ${userId} AND alert_type = 'critical' AND is_read = 0`);
      if (!existing[0]?.values?.length) {
        db.run('INSERT INTO storage_alerts (user_id, alert_type, usage_percent, message) VALUES (?, ?, ?, ?)',
          [userId, 'critical', usagePercent, `存储使用率已达 ${usagePercent.toFixed(1)}%，超过严重阈值 ${threshold.criticalPercent}%，请及时处理`]);
        saveDb(db);
      }
    } else if (usagePercent >= threshold.warningPercent) {
      const existing = db.exec(`SELECT id FROM storage_alerts WHERE user_id = ${userId} AND alert_type = 'warning' AND is_read = 0`);
      if (!existing[0]?.values?.length) {
        db.run('INSERT INTO storage_alerts (user_id, alert_type, usage_percent, message) VALUES (?, ?, ?, ?)',
          [userId, 'warning', usagePercent, `存储使用率已达 ${usagePercent.toFixed(1)}%，超过预警阈值 ${threshold.warningPercent}%`]);
        saveDb(db);
      }
    }
  },

  // 获取预警列表
  async getAlerts(userId?: number, isRead?: boolean, page = 1, limit = 20) {
    const db = await getDb();

    const conditions: string[] = ['1=1'];
    if (userId) conditions.push(`sa.user_id = ${userId}`);
    if (isRead !== undefined) conditions.push(`sa.is_read = ${isRead ? 1 : 0}`);

    const where = conditions.join(' AND ');

    const countResult = db.exec(`SELECT COUNT(*) FROM storage_alerts sa WHERE ${where}`);
    const total = (countResult[0]?.values?.[0]?.[0] as number) || 0;

    const offset = (page - 1) * limit;
    const result = db.exec(`
      SELECT sa.id, sa.user_id, sa.alert_type, sa.usage_percent, sa.message, sa.is_read, sa.created_at,
             u.nickname as user_nickname, u.email as user_email
      FROM storage_alerts sa
      JOIN users u ON sa.user_id = u.id
      WHERE ${where}
      ORDER BY sa.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    const alerts = (result[0]?.values || []).map((row) => ({
      id: row[0] as number,
      userId: row[1] as number,
      alertType: row[2] as string,
      usagePercent: row[3] as number,
      message: row[4] as string,
      isRead: !!row[5],
      createdAt: row[6] as string,
      userNickname: row[7] as string,
      userEmail: row[8] as string,
    }));

    return { alerts, total, page, limit };
  },

  // 标记预警已读
  async markAlertRead(alertId: number) {
    const db = await getDb();
    db.run(`UPDATE storage_alerts SET is_read = 1 WHERE id = ${alertId}`);
    saveDb(db);
    return { success: true };
  },

  // 批量标记已读
  async markAllAlertsRead(userId?: number) {
    const db = await getDb();
    if (userId) {
      db.run(`UPDATE storage_alerts SET is_read = 1 WHERE user_id = ${userId}`);
    } else {
      db.run('UPDATE storage_alerts SET is_read = 1');
    }
    saveDb(db);
    return { success: true };
  },

  // 获取用户存储详情（管理员视角）
  async getUserStorageDetail(userId: number) {
    const db = await getDb();

    const userResult = db.exec(`SELECT id, email, nickname, role, storage_used, storage_limit, created_at FROM users WHERE id = ${userId}`);
    const userRow = userResult[0]?.values?.[0];
    if (!userRow) throw new Error('用户不存在');

    // 按类型统计
    const statsResult = db.exec(`SELECT mime_type, SUM(size) as total, COUNT(*) as count FROM files WHERE user_id = ${userId} AND type = 'file' GROUP BY 1`);

    let images = 0, videos = 0, documents = 0, others = 0;
    let imageCount = 0, videoCount = 0, docCount = 0, otherCount = 0;

    for (const row of statsResult[0]?.values || []) {
      const mimeType = (row[0] as string) || '';
      const total = (row[1] as number) || 0;
      const count = (row[2] as number) || 0;

      if (mimeType.startsWith('image/')) { images += total; imageCount += count; }
      else if (mimeType.startsWith('video/')) { videos += total; videoCount += count; }
      else if (mimeType.startsWith('text/') || mimeType.includes('pdf') || mimeType.includes('document')) { documents += total; docCount += count; }
      else { others += total; otherCount += count; }
    }

    // 获取阈值
    const threshold = await this.getThreshold(userId);

    // 获取最近变更
    const recentChanges = db.exec(`SELECT old_limit, new_limit, change_type, reason, created_at FROM storage_change_logs WHERE user_id = ${userId} ORDER BY created_at DESC LIMIT 5`);
    const changes = (recentChanges[0]?.values || []).map((row) => ({
      oldLimit: row[0] as number,
      newLimit: row[1] as number,
      changeType: row[2] as string,
      reason: row[3] as string | null,
      createdAt: row[4] as string,
    }));

    return {
      id: userRow[0] as number,
      email: userRow[1] as string,
      nickname: userRow[2] as string,
      role: userRow[3] as string,
      storageUsed: userRow[4] as number,
      storageLimit: userRow[5] as number,
      createdAt: userRow[6] as string,
      usagePercent: (userRow[5] as number) > 0 ? ((userRow[4] as number) / (userRow[5] as number)) * 100 : 0,
      byType: {
        images, videos, documents, others,
        imageCount, videoCount, docCount, otherCount,
      },
      threshold,
      recentChanges: changes,
    };
  },
};
