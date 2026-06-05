import { useState, useEffect } from 'react';
import { api } from '@/utils/api';
import {
  Database, Server, Cloud, HardDrive, Plus, Trash2, Edit3,
  CheckCircle, XCircle, Settings, Activity, BarChart3,
  ChevronDown, ChevronUp, X, Loader2
} from 'lucide-react';

type Tab = 'list' | 'stats' | 'add';

interface StoragePolicy {
  id: number;
  name: string;
  type: 'local' | 's3' | 'oss' | 'cos' | 'webdav';
  description?: string;
  config: Record<string, unknown>;
  rules?: PolicyRule[];
  priority: number;
  maxFileSize?: string;
  allowedTypes?: string;
  isDefault: boolean;
  isEnabled: boolean;
  fileCount?: number;
  totalSize?: number;
  createdAt?: string;
  updatedAt?: string;
}

interface PolicyRule {
  rule_type: 'file_type' | 'file_size';
  rule_key: string;
  rule_value: string;
  priority: number;
}

interface PolicyStats {
  policyId: number;
  policyName: string;
  policyType: string;
  fileCount: number;
  totalFileSize: number;
  usedStorage: number;
  totalStorage: number;
  availableStorage: number;
}

const typeBadgeColors: Record<string, { bg: string; text: string }> = {
  local: { bg: 'rgba(56, 189, 248, 0.15)', text: '#38bdf8' },
  s3: { bg: 'rgba(52, 211, 153, 0.15)', text: '#34d399' },
  oss: { bg: 'rgba(251, 146, 60, 0.15)', text: '#fb923c' },
  cos: { bg: 'rgba(168, 85, 247, 0.15)', text: '#a855f7' },
  webdav: { bg: 'rgba(34, 211, 238, 0.15)', text: '#22d3ee' },
};

const typeLabels: Record<string, string> = {
  local: '本地存储',
  s3: 'S3',
  oss: 'OSS',
  cos: 'COS',
  webdav: 'WebDAV',
};

function formatSize(bytes: number) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// 策略列表
function PolicyListPanel({ onSwitchToAdd }: { onSwitchToAdd: () => void }) {
  const [policies, setPolicies] = useState<StoragePolicy[]>([]);
  const [loading, setLoading] = useState(true);
  const [testingId, setTestingId] = useState<number | null>(null);
  const [testResult, setTestResult] = useState<{ id: number; success: boolean; message: string } | null>(null);

  const fetchPolicies = () => {
    setLoading(true);
    api.get<StoragePolicy[]>('/admin/storage-policies')
      .then(setPolicies)
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchPolicies(); }, []);

  const handleTestConnection = async (id: number) => {
    setTestingId(id);
    setTestResult(null);
    try {
      const result = await api.post<{ success: boolean; message: string }>(`/admin/storage-policies/${id}/test`);
      setTestResult({ id, success: result.success, message: result.message });
    } catch (err) {
      setTestResult({ id, success: false, message: (err as Error).message });
    } finally {
      setTestingId(null);
    }
  };

  const handleDelete = async (id: number, name: string) => {
    if (!window.confirm(`确定要删除策略「${name}」吗？此操作不可撤销。`)) return;
    try {
      await api.delete(`/admin/storage-policies/${id}`);
      setPolicies((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const handleToggleEnabled = async (policy: StoragePolicy) => {
    try {
      await api.put(`/admin/storage-policies/${policy.id}`, { ...policy, isEnabled: !policy.isEnabled });
      setPolicies((prev) =>
        prev.map((p) => (p.id === policy.id ? { ...p, isEnabled: !p.isEnabled } : p))
      );
    } catch (err) {
      alert((err as Error).message);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }} />
      </div>
    );
  }

  if (policies.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-48 gap-3" style={{ color: 'var(--color-text-muted)' }}>
        <Database className="w-16 h-16 opacity-30" />
        <p>暂无存储策略</p>
        <button onClick={onSwitchToAdd} className="btn-primary text-sm flex items-center gap-1">
          <Plus className="w-4 h-4" /> 添加策略
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button onClick={onSwitchToAdd} className="btn-primary text-sm flex items-center gap-1">
          <Plus className="w-4 h-4" /> 添加策略
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {policies.map((policy) => {
          const badge = typeBadgeColors[policy.type] || typeBadgeColors.local;
          return (
            <div key={policy.id} className="glass-sm p-5 animate-slide-in">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-base" style={{ color: 'var(--color-text-primary)' }}>{policy.name}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: badge.bg, color: badge.text }}>
                    {typeLabels[policy.type] || policy.type}
                  </span>
                  {policy.isDefault && (
                    <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: 'rgba(56, 189, 248, 0.12)', color: 'var(--color-accent)' }}>
                      默认
                    </span>
                  )}
                </div>
                <button
                  onClick={() => handleToggleEnabled(policy)}
                  className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg transition-colors"
                  style={{
                    background: policy.isEnabled ? 'rgba(52, 211, 153, 0.12)' : 'rgba(248, 113, 113, 0.12)',
                    color: policy.isEnabled ? '#34d399' : '#f87171',
                  }}
                >
                  {policy.isEnabled ? <CheckCircle className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                  {policy.isEnabled ? '已启用' : '已禁用'}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3 mb-3 text-xs" style={{ color: 'var(--color-text-muted)' }}>
                <div>
                  <span className="block mb-0.5">优先级</span>
                  <span className="font-medium" style={{ color: 'var(--color-text-primary)' }}>{policy.priority}</span>
                </div>
                <div>
                  <span className="block mb-0.5">文件数</span>
                  <span className="font-medium" style={{ color: 'var(--color-text-primary)' }}>{policy.fileCount ?? 0}</span>
                </div>
                <div>
                  <span className="block mb-0.5">总大小</span>
                  <span className="font-medium" style={{ color: 'var(--color-text-primary)' }}>{formatSize(policy.totalSize ?? 0)}</span>
                </div>
              </div>

              {/* Test result */}
              {testResult && testResult.id === policy.id && (
                <div className="mb-3 text-xs px-3 py-2 rounded-lg" style={{
                  background: testResult.success ? 'rgba(52, 211, 153, 0.1)' : 'rgba(248, 113, 113, 0.1)',
                  color: testResult.success ? '#34d399' : '#f87171',
                }}>
                  {testResult.success ? <CheckCircle className="w-3.5 h-3.5 inline mr-1" /> : <XCircle className="w-3.5 h-3.5 inline mr-1" />}
                  {testResult.message}
                </div>
              )}

              <div className="flex items-center gap-2 pt-3 border-t" style={{ borderColor: 'var(--color-border)' }}>
                <button
                  onClick={() => handleTestConnection(policy.id)}
                  disabled={testingId === policy.id}
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1 disabled:opacity-50"
                >
                  {testingId === policy.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Activity className="w-3 h-3" />}
                  测试连接
                </button>
                <button className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1">
                  <Edit3 className="w-3 h-3" /> 编辑
                </button>
                <button
                  onClick={() => handleDelete(policy.id, policy.name)}
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
                  style={{ color: 'var(--color-error)' }}
                >
                  <Trash2 className="w-3 h-3" /> 删除
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// 使用统计
function StatsPanel() {
  const [stats, setStats] = useState<PolicyStats[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<any[]>('/admin/storage-policies/stats')
      .then((raw) => {
        // Map backend field names to frontend interface
        const mapped: PolicyStats[] = (raw || []).map((s) => ({
          policyId: s.id,
          policyName: s.name,
          policyType: s.type,
          fileCount: s.fileCount || 0,
          totalFileSize: s.totalFileSize || 0,
          usedStorage: s.usage?.used || 0,
          totalStorage: s.usage?.total || 0,
          availableStorage: s.usage?.available || 0,
        }));
        setStats(mapped);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }} />
      </div>
    );
  }

  if (stats.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-48 gap-3" style={{ color: 'var(--color-text-muted)' }}>
        <BarChart3 className="w-16 h-16 opacity-30" />
        <p>暂无统计数据</p>
      </div>
    );
  }

  const maxUsed = Math.max(...stats.map((s) => s.usedStorage), 1);

  return (
    <div className="space-y-4">
      {stats.map((stat) => {
        const badge = typeBadgeColors[stat.policyType] || typeBadgeColors.local;
        const usagePercent = stat.totalStorage > 0 ? (stat.usedStorage / stat.totalStorage) * 100 : 0;
        const barWidth = (stat.usedStorage / maxUsed) * 100;

        return (
          <div key={stat.policyId} className="glass-sm p-5 animate-slide-in">
            <div className="flex items-center gap-2 mb-4">
              <span className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>{stat.policyName}</span>
              <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: badge.bg, color: badge.text }}>
                {typeLabels[stat.policyType] || stat.policyType}
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
              <div className="text-center">
                <div className="text-xs mb-1" style={{ color: 'var(--color-text-muted)' }}>文件数</div>
                <div className="text-lg font-bold" style={{ color: 'var(--color-accent)', fontFamily: 'var(--font-heading)' }}>{stat.fileCount}</div>
              </div>
              <div className="text-center">
                <div className="text-xs mb-1" style={{ color: 'var(--color-text-muted)' }}>文件总大小</div>
                <div className="text-lg font-bold" style={{ color: 'var(--color-accent)', fontFamily: 'var(--font-heading)' }}>{formatSize(stat.totalFileSize)}</div>
              </div>
              <div className="text-center">
                <div className="text-xs mb-1" style={{ color: 'var(--color-text-muted)' }}>已用</div>
                <div className="text-lg font-bold" style={{ color: 'var(--color-warning)', fontFamily: 'var(--font-heading)' }}>{formatSize(stat.usedStorage)}</div>
              </div>
              <div className="text-center">
                <div className="text-xs mb-1" style={{ color: 'var(--color-text-muted)' }}>可用</div>
                <div className="text-lg font-bold" style={{ color: '#34d399', fontFamily: 'var(--font-heading)' }}>{formatSize(stat.availableStorage)}</div>
              </div>
            </div>

            {/* Progress bar */}
            <div className="mb-3">
              <div className="flex justify-between text-xs mb-1" style={{ color: 'var(--color-text-muted)' }}>
                <span>存储使用率</span>
                <span>{usagePercent.toFixed(1)}%</span>
              </div>
              <div className="w-full h-3 rounded-full overflow-hidden" style={{ background: 'var(--color-bg-tertiary)' }}>
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${Math.min(usagePercent, 100)}%`,
                    background: usagePercent > 90 ? 'var(--color-error)' : usagePercent > 70 ? 'var(--color-warning)' : 'var(--color-accent)',
                  }}
                />
              </div>
              <div className="flex justify-between text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}>
                <span>{formatSize(stat.usedStorage)}</span>
                <span>{formatSize(stat.totalStorage)}</span>
              </div>
            </div>

            {/* Relative usage bar chart */}
            <div>
              <div className="text-xs mb-1" style={{ color: 'var(--color-text-muted)' }}>相对用量</div>
              <div className="w-full h-6 rounded-lg overflow-hidden" style={{ background: 'var(--color-bg-tertiary)' }}>
                <div
                  className="h-full rounded-lg transition-all duration-700 flex items-center px-2"
                  style={{
                    width: `${Math.max(barWidth, 2)}%`,
                    background: badge.text,
                    minWidth: '2%',
                  }}
                >
                  <span className="text-xs font-medium text-white truncate">{formatSize(stat.usedStorage)}</span>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// 添加策略
function AddPolicyPanel({ onSuccess }: { onSuccess: () => void }) {
  const [name, setName] = useState('');
  const [type, setType] = useState<StoragePolicy['type']>('local');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState(0);
  const [maxFileSize, setMaxFileSize] = useState('');
  const [allowedTypes, setAllowedTypes] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [isEnabled, setIsEnabled] = useState(true);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [rules, setRules] = useState<PolicyRule[]>([]);
  const [saving, setSaving] = useState(false);

  // Dynamic config
  const [basePath, setBasePath] = useState('uploads');
  const [endpoint, setEndpoint] = useState('');
  const [region, setRegion] = useState('');
  const [bucket, setBucket] = useState('');
  const [accessKeyId, setAccessKeyId] = useState('');
  const [secretAccessKey, setSecretAccessKey] = useState('');
  const [forcePathStyle, setForcePathStyle] = useState(false);
  const [serverUrl, setServerUrl] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [pathPrefix, setPathPrefix] = useState('');

  const addRule = () => {
    setRules([...rules, { rule_type: 'file_type', rule_key: '', rule_value: '', priority: 0 }]);
  };

  const removeRule = (index: number) => {
    setRules(rules.filter((_, i) => i !== index));
  };

  const updateRule = (index: number, field: keyof PolicyRule, value: string | number) => {
    setRules(rules.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      alert('请输入策略名称');
      return;
    }

    setSaving(true);
    try {
      const config: Record<string, unknown> = {};
      if (type === 'local') {
        config.basePath = basePath;
      } else if (type === 's3' || type === 'oss' || type === 'cos') {
        config.endpoint = endpoint;
        config.region = region;
        config.bucket = bucket;
        config.accessKeyId = accessKeyId;
        config.secretAccessKey = secretAccessKey;
        config.forcePathStyle = forcePathStyle;
      } else if (type === 'webdav') {
        config.serverUrl = serverUrl;
        config.username = username;
        config.password = password;
        config.pathPrefix = pathPrefix;
      }

      await api.post('/admin/storage-policies', {
        name: name.trim(),
        type,
        description,
        priority,
        maxFileSize: maxFileSize || undefined,
        allowedTypes: allowedTypes || undefined,
        isDefault,
        isEnabled,
        config,
        rules: rules.length > 0 ? rules : undefined,
      });

      onSuccess();
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const renderConfigFields = () => {
    if (type === 'local') {
      return (
        <div>
          <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>基础路径</label>
          <input type="text" value={basePath} onChange={(e) => setBasePath(e.target.value)} className="input-field" placeholder="uploads" />
        </div>
      );
    }

    if (type === 's3' || type === 'oss' || type === 'cos') {
      return (
        <div className="space-y-4">
          <div>
            <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>Endpoint</label>
            <input type="text" value={endpoint} onChange={(e) => setEndpoint(e.target.value)} className="input-field" placeholder="https://s3.amazonaws.com" />
          </div>
          <div>
            <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>Region</label>
            <input type="text" value={region} onChange={(e) => setRegion(e.target.value)} className="input-field" placeholder="us-east-1" />
          </div>
          <div>
            <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>Bucket</label>
            <input type="text" value={bucket} onChange={(e) => setBucket(e.target.value)} className="input-field" placeholder="my-bucket" />
          </div>
          <div>
            <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>Access Key ID</label>
            <input type="text" value={accessKeyId} onChange={(e) => setAccessKeyId(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>Secret Access Key</label>
            <input type="password" value={secretAccessKey} onChange={(e) => setSecretAccessKey(e.target.value)} className="input-field" />
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={forcePathStyle} onChange={(e) => setForcePathStyle(e.target.checked)} className="w-4 h-4 rounded" />
            <span className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>Force Path Style</span>
          </label>
        </div>
      );
    }

    if (type === 'webdav') {
      return (
        <div className="space-y-4">
          <div>
            <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>Server URL</label>
            <input type="text" value={serverUrl} onChange={(e) => setServerUrl(e.target.value)} className="input-field" placeholder="https://dav.example.com" />
          </div>
          <div>
            <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>Username</label>
            <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>Path Prefix</label>
            <input type="text" value={pathPrefix} onChange={(e) => setPathPrefix(e.target.value)} className="input-field" placeholder="/files" />
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="glass-sm p-6 space-y-4 animate-slide-in">
        <h3 className="text-base font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>基本信息</h3>

        <div>
          <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>策略名称 *</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="input-field" placeholder="输入策略名称" />
        </div>

        <div>
          <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>存储类型</label>
          <select value={type} onChange={(e) => setType(e.target.value as StoragePolicy['type'])} className="input-field">
            <option value="local">本地存储 (local)</option>
            <option value="s3">S3</option>
            <option value="oss">OSS</option>
            <option value="cos">COS</option>
            <option value="webdav">WebDAV</option>
          </select>
        </div>

        <div>
          <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>描述</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="input-field min-h-[80px] resize-y" placeholder="策略描述（可选）" />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>优先级</label>
            <input type="number" value={priority} onChange={(e) => setPriority(Number(e.target.value))} className="input-field" min={0} />
          </div>
          <div>
            <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>最大文件大小</label>
            <input type="text" value={maxFileSize} onChange={(e) => setMaxFileSize(e.target.value)} className="input-field" placeholder="例如: 100MB" />
          </div>
        </div>

        <div>
          <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>允许的文件类型</label>
          <input type="text" value={allowedTypes} onChange={(e) => setAllowedTypes(e.target.value)} className="input-field" placeholder="例如: image/*,video/*" />
          <p className="text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}>逗号分隔的 MIME 类型或通配符</p>
        </div>

        <div className="flex items-center gap-6">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} className="w-4 h-4 rounded" />
            <span className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>设为默认策略</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={isEnabled} onChange={(e) => setIsEnabled(e.target.checked)} className="w-4 h-4 rounded" />
            <span className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>启用策略</span>
          </label>
        </div>
      </div>

      {/* Dynamic config section */}
      <div className="glass-sm p-6 space-y-4 animate-slide-in">
        <h3 className="text-base font-semibold flex items-center gap-2" style={{ fontFamily: 'var(--font-heading)' }}>
          <Settings className="w-4 h-4" style={{ color: 'var(--color-accent)' }} />
          {typeLabels[type]} 配置
        </h3>
        {renderConfigFields()}
      </div>

      {/* Rules section */}
      <div className="glass-sm p-6 animate-slide-in">
        <button
          onClick={() => setRulesOpen(!rulesOpen)}
          className="w-full flex items-center justify-between text-base font-semibold"
          style={{ fontFamily: 'var(--font-heading)' }}
        >
          <span className="flex items-center gap-2">
            <Settings className="w-4 h-4" style={{ color: 'var(--color-accent)' }} />
            规则配置（可选）
          </span>
          {rulesOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {rulesOpen && (
          <div className="mt-4 space-y-3">
            {rules.map((rule, index) => (
              <div key={index} className="flex items-start gap-3 p-3 rounded-lg" style={{ background: 'var(--color-bg-tertiary)' }}>
                <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label className="text-xs mb-1 block" style={{ color: 'var(--color-text-muted)' }}>规则类型</label>
                    <select
                      value={rule.rule_type}
                      onChange={(e) => updateRule(index, 'rule_type', e.target.value)}
                      className="input-field text-sm py-1.5"
                    >
                      <option value="file_type">文件类型</option>
                      <option value="file_size">文件大小</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs mb-1 block" style={{ color: 'var(--color-text-muted)' }}>规则键</label>
                    {rule.rule_type === 'file_type' ? (
                      <select
                        value={rule.rule_key}
                        onChange={(e) => updateRule(index, 'rule_key', e.target.value)}
                        className="input-field text-sm py-1.5"
                      >
                        <option value="">选择...</option>
                        <option value="image">image</option>
                        <option value="video">video</option>
                        <option value="audio">audio</option>
                        <option value="document">document</option>
                        <option value="archive">archive</option>
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={rule.rule_key}
                        onChange={(e) => updateRule(index, 'rule_key', e.target.value)}
                        className="input-field text-sm py-1.5"
                        placeholder="min/max"
                      />
                    )}
                  </div>
                  <div>
                    <label className="text-xs mb-1 block" style={{ color: 'var(--color-text-muted)' }}>规则值</label>
                    <input
                      type="text"
                      value={rule.rule_value}
                      onChange={(e) => updateRule(index, 'rule_value', e.target.value)}
                      className="input-field text-sm py-1.5"
                      placeholder="规则值"
                    />
                  </div>
                  <div>
                    <label className="text-xs mb-1 block" style={{ color: 'var(--color-text-muted)' }}>优先级</label>
                    <input
                      type="number"
                      value={rule.priority}
                      onChange={(e) => updateRule(index, 'priority', Number(e.target.value))}
                      className="input-field text-sm py-1.5"
                      min={0}
                    />
                  </div>
                </div>
                <button
                  onClick={() => removeRule(index)}
                  className="p-1.5 rounded-lg mt-4 shrink-0"
                  style={{ color: 'var(--color-error)' }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}

            <button onClick={addRule} className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1">
              <Plus className="w-3 h-3" /> 添加规则
            </button>
          </div>
        )}
      </div>

      {/* Submit */}
      <div className="flex justify-end gap-3">
        <button onClick={handleSubmit} disabled={saving} className="btn-primary text-sm disabled:opacity-50 flex items-center gap-2">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          {saving ? '创建中...' : '创建策略'}
        </button>
      </div>
    </div>
  );
}

// 主页面
export default function StoragePolicy() {
  const [activeTab, setActiveTab] = useState<Tab>('list');

  const tabs: { key: Tab; icon: any; label: string }[] = [
    { key: 'list', icon: Database, label: '策略列表' },
    { key: 'stats', icon: BarChart3, label: '使用统计' },
    { key: 'add', icon: Plus, label: '添加策略' },
  ];

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="px-6 py-4 border-b shrink-0" style={{ borderColor: 'var(--color-border)' }}>
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5" style={{ color: 'var(--color-accent)' }} />
          <h1 className="text-xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>存储策略管理</h1>
        </div>
        <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>管理存储策略配置、连接测试和使用统计</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 px-6 py-3 border-b shrink-0" style={{ borderColor: 'var(--color-border)' }}>
        {tabs.map(({ key, icon: Icon, label }) => (
          <button key={key} onClick={() => setActiveTab(key)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200"
            style={{
              background: activeTab === key ? 'rgba(56, 189, 248, 0.12)' : 'transparent',
              color: activeTab === key ? 'var(--color-accent)' : 'var(--color-text-muted)',
              border: activeTab === key ? '1px solid rgba(56, 189, 248, 0.2)' : '1px solid transparent',
            }}>
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {activeTab === 'list' && <PolicyListPanel onSwitchToAdd={() => setActiveTab('add')} />}
        {activeTab === 'stats' && <StatsPanel />}
        {activeTab === 'add' && <AddPolicyPanel onSuccess={() => setActiveTab('list')} />}
      </div>
    </div>
  );
}
