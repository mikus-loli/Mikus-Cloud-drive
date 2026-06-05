import { getDb, saveDb } from './database.js';
import bcrypt from 'bcryptjs';

export async function initDatabase(): Promise<void> {
  const db = await getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      nickname TEXT NOT NULL,
      avatar TEXT,
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user', 'admin')),
      storage_used INTEGER NOT NULL DEFAULT 0,
      storage_limit INTEGER NOT NULL DEFAULT 10737418240,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('file', 'folder')),
      mime_type TEXT,
      size INTEGER DEFAULT 0,
      hash TEXT,
      parent_id INTEGER,
      user_id INTEGER NOT NULL,
      storage_path TEXT,
      storage_policy_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (parent_id) REFERENCES files(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_files_user_id ON files(user_id);
    CREATE INDEX IF NOT EXISTS idx_files_parent_id ON files(parent_id);
    CREATE INDEX IF NOT EXISTS idx_files_hash ON files(hash);

    CREATE TABLE IF NOT EXISTS file_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_id INTEGER NOT NULL,
      storage_path TEXT NOT NULL,
      size INTEGER NOT NULL,
      hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_file_versions_file_id ON file_versions(file_id);

    CREATE TABLE IF NOT EXISTS shares (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      share_id TEXT NOT NULL UNIQUE,
      file_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      password_hash TEXT,
      expire_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_shares_share_id ON shares(share_id);
    CREATE INDEX IF NOT EXISTS idx_shares_user_id ON shares(user_id);

    CREATE TABLE IF NOT EXISTS upload_chunks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      upload_id TEXT NOT NULL,
      chunk_index INTEGER NOT NULL,
      storage_path TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_upload_chunks_upload_id ON upload_chunks(upload_id);

    CREATE TABLE IF NOT EXISTS storage_change_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      admin_id INTEGER NOT NULL,
      old_limit INTEGER NOT NULL,
      new_limit INTEGER NOT NULL,
      change_type TEXT NOT NULL CHECK(change_type IN ('increase', 'decrease', 'set')),
      reason TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_storage_change_logs_user_id ON storage_change_logs(user_id);
    CREATE INDEX IF NOT EXISTS idx_storage_change_logs_admin_id ON storage_change_logs(admin_id);

    CREATE TABLE IF NOT EXISTS storage_thresholds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      warning_percent INTEGER NOT NULL DEFAULT 80,
      critical_percent INTEGER NOT NULL DEFAULT 95,
      notify_enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS storage_alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      alert_type TEXT NOT NULL CHECK(alert_type IN ('warning', 'critical')),
      usage_percent REAL NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_storage_alerts_user_id ON storage_alerts(user_id);
    CREATE INDEX IF NOT EXISTS idx_storage_alerts_is_read ON storage_alerts(is_read);

    CREATE TABLE IF NOT EXISTS recycle_bin (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      mime_type TEXT,
      size INTEGER DEFAULT 0,
      hash TEXT,
      parent_id INTEGER,
      storage_path TEXT,
      original_parent_id INTEGER,
      deleted_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_recycle_bin_user_id ON recycle_bin(user_id);
    CREATE INDEX IF NOT EXISTS idx_recycle_bin_expires_at ON recycle_bin(expires_at);

    CREATE TABLE IF NOT EXISTS storage_policies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('local', 's3', 'oss', 'cos', 'webdav')),
      config TEXT NOT NULL DEFAULT '{}',
      is_default INTEGER NOT NULL DEFAULT 0,
      is_enabled INTEGER NOT NULL DEFAULT 1,
      priority INTEGER NOT NULL DEFAULT 0,
      max_file_size INTEGER DEFAULT 0,
      allowed_types TEXT DEFAULT '',
      description TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_storage_policies_type ON storage_policies(type);

    CREATE TABLE IF NOT EXISTS storage_policy_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      policy_id INTEGER NOT NULL,
      rule_type TEXT NOT NULL CHECK(rule_type IN ('file_type', 'file_size', 'user_group', 'custom')),
      rule_key TEXT NOT NULL,
      rule_value TEXT NOT NULL,
      priority INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (policy_id) REFERENCES storage_policies(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_storage_policy_rules_policy_id ON storage_policy_rules(policy_id);
  `);

  // 确保默认管理员账户存在
  const adminExists = db.exec("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
  if (!adminExists[0]?.values?.length) {
    const adminPasswordHash = await bcrypt.hash('admin123', 10);
    db.run("INSERT OR IGNORE INTO users (email, password_hash, nickname, role, storage_limit) VALUES (?, ?, '系统管理员', 'admin', 107374182400)",
      ['admin@mikus.cloud', adminPasswordHash]);
  }

  // 确保默认本地存储策略存在
  const defaultPolicy = db.exec("SELECT id FROM storage_policies WHERE is_default = 1 LIMIT 1");
  if (!defaultPolicy[0]?.values?.length) {
    db.run("INSERT INTO storage_policies (name, type, config, is_default, is_enabled, priority, description) VALUES (?, ?, ?, 1, 1, 0, ?)",
      ['本地存储', 'local', JSON.stringify({ basePath: 'uploads' }), '默认本地文件存储策略']);
  }

  saveDb(db);
  console.log('Database initialized successfully');
}
