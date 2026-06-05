import { getDb, saveDb } from '../db/database.js';
import { getDriver, clearDriverCache, selectOptimalPolicy, getDefaultDriver } from '../storage/manager.js';

export const storagePolicyService = {
  // 列出所有存储策略
  async listPolicies() {
    const db = await getDb();
    const result = db.exec('SELECT id, name, type, config, is_default, is_enabled, priority, max_file_size, allowed_types, description, created_at, updated_at FROM storage_policies ORDER BY priority DESC, id ASC');

    const policies = (result[0]?.values || []).map((row) => ({
      id: row[0] as number,
      name: row[1] as string,
      type: row[2] as string,
      config: JSON.parse(row[3] as string),
      isDefault: !!row[4],
      isEnabled: !!row[5],
      priority: row[6] as number,
      maxFileSize: row[7] as number,
      allowedTypes: row[8] as string,
      description: row[9] as string | null,
      createdAt: row[10] as string,
      updatedAt: row[11] as string,
    }));

    // 获取每个策略的使用量
    for (const policy of policies) {
      try {
        const driver = await getDriver(policy.id);
        policy.usage = await driver.getUsage();
      } catch {
        policy.usage = { used: 0, total: 0, available: 0 };
      }

      // 统计该策略下的文件数和总大小
      const stats = db.exec(`SELECT COUNT(*), COALESCE(SUM(size), 0) FROM files WHERE storage_policy_id = ${policy.id}`);
      policy.fileCount = (stats[0]?.values?.[0]?.[0] as number) || 0;
      policy.totalFileSize = (stats[0]?.values?.[0]?.[1] as number) || 0;
    }

    return policies;
  },

  // 获取单个策略
  async getPolicy(policyId: number) {
    const db = await getDb();
    const result = db.exec(`SELECT id, name, type, config, is_default, is_enabled, priority, max_file_size, allowed_types, description, created_at, updated_at FROM storage_policies WHERE id = ${policyId}`);
    const row = result[0]?.values?.[0];
    if (!row) throw new Error('存储策略不存在');

    // 获取路由规则
    const rulesResult = db.exec(`SELECT id, rule_type, rule_key, rule_value, priority FROM storage_policy_rules WHERE policy_id = ${policyId} ORDER BY priority DESC`);
    const rules = (rulesResult[0]?.values || []).map((r) => ({
      id: r[0] as number,
      ruleType: r[1] as string,
      ruleKey: r[2] as string,
      ruleValue: r[3] as string,
      priority: r[4] as number,
    }));

    return {
      id: row[0] as number,
      name: row[1] as string,
      type: row[2] as string,
      config: JSON.parse(row[3] as string),
      isDefault: !!row[4],
      isEnabled: !!row[5],
      priority: row[6] as number,
      maxFileSize: row[7] as number,
      allowedTypes: row[8] as string,
      description: row[9] as string | null,
      createdAt: row[10] as string,
      updatedAt: row[11] as string,
      rules,
    };
  },

  // 创建存储策略
  async createPolicy(data: {
    name: string;
    type: string;
    config: Record<string, any>;
    isDefault?: boolean;
    isEnabled?: boolean;
    priority?: number;
    maxFileSize?: number;
    allowedTypes?: string;
    description?: string;
    rules?: Array<{ ruleType: string; ruleKey: string; ruleValue: string; priority?: number }>;
  }) {
    const db = await getDb();

    // 如果设为默认，取消其他默认
    if (data.isDefault) {
      db.run('UPDATE storage_policies SET is_default = 0');
    }

    db.run('INSERT INTO storage_policies (name, type, config, is_default, is_enabled, priority, max_file_size, allowed_types, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [data.name, data.type, JSON.stringify(data.config), data.isDefault ? 1 : 0, data.isEnabled !== false ? 1 : 0, data.priority || 0, data.maxFileSize || 0, data.allowedTypes || '', data.description || null]);

    const newId = db.exec('SELECT last_insert_rowid()');
    const policyId = newId[0]?.values?.[0]?.[0] as number;

    // 添加路由规则
    if (data.rules) {
      for (const rule of data.rules) {
        db.run('INSERT INTO storage_policy_rules (policy_id, rule_type, rule_key, rule_value, priority) VALUES (?, ?, ?, ?, ?)',
          [policyId, rule.ruleType, rule.ruleKey, rule.ruleValue, rule.priority || 0]);
      }
    }

    saveDb(db);
    clearDriverCache();

    return this.getPolicy(policyId);
  },

  // 更新存储策略
  async updatePolicy(policyId: number, data: {
    name?: string;
    config?: Record<string, any>;
    isDefault?: boolean;
    isEnabled?: boolean;
    priority?: number;
    maxFileSize?: number;
    allowedTypes?: string;
    description?: string;
  }) {
    const db = await getDb();

    const existing = db.exec(`SELECT id FROM storage_policies WHERE id = ${policyId}`);
    if (!existing[0]?.values?.length) throw new Error('存储策略不存在');

    // 如果设为默认，取消其他默认
    if (data.isDefault) {
      db.run('UPDATE storage_policies SET is_default = 0');
    }

    const updates: string[] = [];
    const values: any[] = [];

    if (data.name !== undefined) { updates.push('name = ?'); values.push(data.name); }
    if (data.config !== undefined) { updates.push('config = ?'); values.push(JSON.stringify(data.config)); }
    if (data.isDefault !== undefined) { updates.push('is_default = ?'); values.push(data.isDefault ? 1 : 0); }
    if (data.isEnabled !== undefined) { updates.push('is_enabled = ?'); values.push(data.isEnabled ? 1 : 0); }
    if (data.priority !== undefined) { updates.push('priority = ?'); values.push(data.priority); }
    if (data.maxFileSize !== undefined) { updates.push('max_file_size = ?'); values.push(data.maxFileSize); }
    if (data.allowedTypes !== undefined) { updates.push('allowed_types = ?'); values.push(data.allowedTypes); }
    if (data.description !== undefined) { updates.push('description = ?'); values.push(data.description); }

    if (updates.length > 0) {
      updates.push("updated_at = datetime('now')");
      values.push(policyId);
      db.run(`UPDATE storage_policies SET ${updates.join(', ')} WHERE id = ?`, values);
    }

    saveDb(db);
    clearDriverCache();

    return this.getPolicy(policyId);
  },

  // 删除存储策略
  async deletePolicy(policyId: number) {
    const db = await getDb();

    // 不能删除默认策略
    const policy = db.exec(`SELECT is_default, type FROM storage_policies WHERE id = ${policyId}`);
    const row = policy[0]?.values?.[0];
    if (!row) throw new Error('存储策略不存在');
    if (row[0]) throw new Error('不能删除默认存储策略');

    // 检查是否有文件在使用此策略
    const fileCount = db.exec(`SELECT COUNT(*) FROM files WHERE storage_policy_id = ${policyId}`);
    if ((fileCount[0]?.values?.[0]?.[0] as number) > 0) {
      throw new Error('该策略下仍有文件，无法删除。请先迁移文件到其他策略');
    }

    db.run(`DELETE FROM storage_policy_rules WHERE policy_id = ${policyId}`);
    db.run(`DELETE FROM storage_policies WHERE id = ${policyId}`);
    saveDb(db);
    clearDriverCache();

    return { success: true };
  },

  // 测试存储策略连接
  async testPolicy(policyId: number) {
    try {
      const driver = await getDriver(policyId);
      return await driver.testConnection();
    } catch (error) {
      return { success: false, message: (error as Error).message };
    }
  },

  // 添加路由规则
  async addRule(policyId: number, rule: { ruleType: string; ruleKey: string; ruleValue: string; priority?: number }) {
    const db = await getDb();
    db.run('INSERT INTO storage_policy_rules (policy_id, rule_type, rule_key, rule_value, priority) VALUES (?, ?, ?, ?, ?)',
      [policyId, rule.ruleType, rule.ruleKey, rule.ruleValue, rule.priority || 0]);
    saveDb(db);
    return this.getPolicy(policyId);
  },

  // 删除路由规则
  async deleteRule(ruleId: number) {
    const db = await getDb();
    db.run(`DELETE FROM storage_policy_rules WHERE id = ${ruleId}`);
    saveDb(db);
    return { success: true };
  },

  // 获取策略使用统计
  async getPolicyStats() {
    const db = await getDb();

    const policies = db.exec('SELECT id, name, type, is_default, is_enabled FROM storage_policies ORDER BY priority DESC');
    const stats = [];

    for (const row of policies[0]?.values || []) {
      const policyId = row[0] as number;
      const fileStats = db.exec(`SELECT COUNT(*), COALESCE(SUM(size), 0) FROM files WHERE storage_policy_id = ${policyId}`);

      let usage = { used: 0, total: 0, available: 0 };
      try {
        const driver = await getDriver(policyId);
        usage = await driver.getUsage();
      } catch {}

      stats.push({
        id: policyId,
        name: row[1] as string,
        type: row[2] as string,
        isDefault: !!row[3],
        isEnabled: !!row[4],
        fileCount: (fileStats[0]?.values?.[0]?.[0] as number) || 0,
        totalFileSize: (fileStats[0]?.values?.[0]?.[1] as number) || 0,
        usage,
      });
    }

    return stats;
  },

  // 为文件选择最优策略
  async selectPolicyForFile(mimeType: string, fileSize: number, userId: number) {
    const { driver, policyId } = await selectOptimalPolicy(mimeType, fileSize, userId);
    return { driver, policyId };
  },
};
