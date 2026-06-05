import { StorageDriver, StorageDriverConfig } from './interface.js';
import { LocalStorageDriver } from './local.js';
import { S3StorageDriver } from './s3.js';
import { getDb } from '../db/database.js';

const driverInstances = new Map<number, StorageDriver>();

function createDriver(type: string, name: string): StorageDriver {
  switch (type) {
    case 'local': return new LocalStorageDriver(name);
    case 's3':
    case 'oss':
    case 'cos': return new S3StorageDriver(name);
    default: throw new Error(`不支持的存储类型: ${type}`);
  }
}

// 获取或初始化驱动实例
export async function getDriver(policyId: number): Promise<StorageDriver> {
  if (driverInstances.has(policyId)) {
    return driverInstances.get(policyId)!;
  }

  const db = await getDb();
  const result = db.exec(`SELECT id, name, type, config FROM storage_policies WHERE id = ${policyId} AND is_enabled = 1`);
  const row = result[0]?.values?.[0];
  if (!row) throw new Error(`存储策略 ${policyId} 不存在或已禁用`);

  const id = row[0] as number;
  const name = row[1] as string;
  const type = row[2] as string;
  const config = JSON.parse(row[3] as string);

  const driver = createDriver(type, name);
  await driver.init(config);
  driverInstances.set(id, driver);

  return driver;
}

// 获取默认驱动
export async function getDefaultDriver(): Promise<{ driver: StorageDriver; policyId: number }> {
  const db = await getDb();
  const result = db.exec(`SELECT id FROM storage_policies WHERE is_default = 1 AND is_enabled = 1 LIMIT 1`);
  const row = result[0]?.values?.[0];

  if (row) {
    const policyId = row[0] as number;
    const driver = await getDriver(policyId);
    return { driver, policyId };
  }

  // 如果没有默认策略，使用第一个可用策略
  const fallback = db.exec(`SELECT id FROM storage_policies WHERE is_enabled = 1 ORDER BY priority DESC LIMIT 1`);
  const fallbackRow = fallback[0]?.values?.[0];

  if (fallbackRow) {
    const policyId = fallbackRow[0] as number;
    const driver = await getDriver(policyId);
    return { driver, policyId };
  }

  throw new Error('没有可用的存储策略');
}

// 根据文件属性自动选择最优策略
export async function selectOptimalPolicy(mimeType: string, fileSize: number, userId: number): Promise<{ driver: StorageDriver; policyId: number }> {
  const db = await getDb();

  // 获取所有启用的策略，按优先级排序
  const policies = db.exec(`SELECT id, type, config, max_file_size, allowed_types FROM storage_policies WHERE is_enabled = 1 ORDER BY priority DESC`);

  for (const row of policies[0]?.values || []) {
    const policyId = row[0] as number;
    const type = row[1] as string;
    const maxFileSize = row[3] as number;
    const allowedTypes = row[4] as string;

    // 检查文件大小限制
    if (maxFileSize > 0 && fileSize > maxFileSize) continue;

    // 检查文件类型限制
    if (allowedTypes) {
      const types = allowedTypes.split(',').map(t => t.trim()).filter(Boolean);
      if (types.length > 0) {
        const fileType = mimeType.split('/')[0];
        const ext = mimeType.split('/')[1] || '';
        if (!types.some(t => mimeType.startsWith(t) || fileType === t || ext === t)) continue;
      }
    }

    // 检查策略路由规则
    const rules = db.exec(`SELECT rule_type, rule_key, rule_value FROM storage_policy_rules WHERE policy_id = ${policyId} ORDER BY priority DESC`);
    let matched = true;

    for (const ruleRow of rules[0]?.values || []) {
      const ruleType = ruleRow[0] as string;
      const ruleKey = ruleRow[1] as string;
      const ruleValue = ruleRow[2] as string;

      if (ruleType === 'file_type') {
        const fileType = mimeType.split('/')[0];
        if (ruleKey === 'mime_prefix' && !mimeType.startsWith(ruleValue)) matched = false;
        if (ruleKey === 'mime_exact' && mimeType !== ruleValue) matched = false;
        if (ruleKey === 'category' && fileType !== ruleValue) matched = false;
      } else if (ruleType === 'file_size') {
        const size = fileSize;
        if (ruleKey === 'min' && size < parseInt(ruleValue)) matched = false;
        if (ruleKey === 'max' && size > parseInt(ruleValue)) matched = false;
      }

      if (!matched) break;
    }

    if (matched) {
      const driver = await getDriver(policyId);
      return { driver, policyId };
    }
  }

  // 没有匹配的策略，使用默认
  return getDefaultDriver();
}

// 清除驱动缓存
export function clearDriverCache(): void {
  driverInstances.clear();
}
