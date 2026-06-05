import { useState, useEffect } from 'react';
import { api } from '@/utils/api';
import {
  Shield, Users, HardDrive, AlertTriangle, TrendingUp, Clock,
  Search, ArrowUpCircle, ArrowDownCircle, Settings, Bell,
  ChevronRight, X, Check, FileText, Activity
} from 'lucide-react';

type Tab = 'overview' | 'users' | 'logs' | 'thresholds' | 'alerts';

function formatSize(bytes: number) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleString('zh-CN');
}

// 概览面板
function OverviewPanel() {
  const [data, setData] = useState<any>(null);
  const [diskData, setDiskData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/admin/overview'),
      api.get('/storage/disk'),
    ]).then(([overview, disk]) => {
      setData(overview);
      setDiskData(disk);
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex items-center justify-center h-48"><div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }} /></div>;
  if (!data) return <div style={{ color: 'var(--color-error)' }}>加载失败</div>;

  const stats = [
    { icon: Users, label: '总用户数', value: data.totalUsers, color: '#38bdf8' },
    { icon: HardDrive, label: '总分配容量', value: formatSize(data.totalAllocated), color: '#a78bfa' },
    { icon: TrendingUp, label: '总已用容量', value: formatSize(data.totalUsed), color: '#34d399' },
    { icon: FileText, label: '总文件数', value: data.totalFiles, color: '#fbbf24' },
    { icon: Activity, label: '容量利用率', value: `${data.utilizationRate.toFixed(1)}%`, color: data.utilizationRate > 80 ? '#f87171' : '#38bdf8' },
    { icon: AlertTriangle, label: '预警用户数', value: data.alertUsers, color: data.alertUsers > 0 ? '#f87171' : '#34d399' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {stats.map(({ icon: Icon, label, value, color }) => (
          <div key={label} className="glass-sm p-4 animate-slide-in">
            <div className="flex items-center gap-2 mb-2">
              <Icon className="w-4 h-4" style={{ color }} />
              <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{label}</span>
            </div>
            <div className="text-lg font-bold" style={{ color, fontFamily: 'var(--font-heading)' }}>{value}</div>
          </div>
        ))}
      </div>

      {/* 容量利用率进度条 */}
      <div className="glass p-6 animate-slide-in">
        <h3 className="text-base font-semibold mb-4" style={{ fontFamily: 'var(--font-heading)' }}>系统容量利用率</h3>
        <div className="w-full h-4 rounded-full overflow-hidden" style={{ background: 'var(--color-bg-tertiary)' }}>
          <div className="h-full rounded-full transition-all duration-700" style={{
            width: `${Math.min(data.utilizationRate, 100)}%`,
            background: data.utilizationRate > 90 ? 'var(--color-error)' : data.utilizationRate > 70 ? 'var(--color-warning)' : 'var(--color-accent)',
          }} />
        </div>
        <div className="flex justify-between mt-2 text-xs" style={{ color: 'var(--color-text-muted)' }}>
          <span>已用 {formatSize(data.totalUsed)}</span>
          <span>总分配 {formatSize(data.totalAllocated)}</span>
        </div>
      </div>

      {/* 服务器磁盘实际容量 */}
      {diskData && (
        <div className="glass p-6 animate-slide-in">
          <h3 className="text-base font-semibold mb-4" style={{ fontFamily: 'var(--font-heading)' }}>服务器磁盘状态</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div className="glass-sm p-4 text-center">
              <div className="text-xs mb-1" style={{ color: 'var(--color-text-muted)' }}>磁盘总容量</div>
              <div className="text-xl font-bold" style={{ fontFamily: 'var(--font-heading)', color: 'var(--color-accent)' }}>{formatSize(diskData.disk.total)}</div>
            </div>
            <div className="glass-sm p-4 text-center">
              <div className="text-xs mb-1" style={{ color: 'var(--color-text-muted)' }}>已使用</div>
              <div className="text-xl font-bold" style={{ fontFamily: 'var(--font-heading)', color: 'var(--color-warning)' }}>{formatSize(diskData.disk.used)}</div>
            </div>
            <div className="glass-sm p-4 text-center">
              <div className="text-xs mb-1" style={{ color: 'var(--color-text-muted)' }}>可用空间</div>
              <div className="text-xl font-bold" style={{ fontFamily: 'var(--font-heading)', color: 'var(--color-success)' }}>{formatSize(diskData.disk.available)}</div>
            </div>
          </div>
          <div className="w-full h-4 rounded-full overflow-hidden" style={{ background: 'var(--color-bg-tertiary)' }}>
            <div className="h-full rounded-full transition-all duration-700" style={{
              width: `${Math.min(diskData.disk.usagePercent, 100)}%`,
              background: diskData.disk.usagePercent > 90 ? 'var(--color-error)' : diskData.disk.usagePercent > 70 ? 'var(--color-warning)' : '#a78bfa',
            }} />
          </div>
          <div className="flex justify-between mt-2 text-xs" style={{ color: 'var(--color-text-muted)' }}>
            <span>磁盘使用率 {diskData.disk.usagePercent.toFixed(1)}%</span>
            <span>上传目录占用 {formatSize(diskData.uploads.size)} · {diskData.uploads.fileCount} 个物理文件</span>
          </div>
        </div>
      )}
    </div>
  );
}

// 用户存储列表
function UsersPanel() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [adjustUser, setAdjustUser] = useState<any>(null);
  const [newLimit, setNewLimit] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchUsers = (p = 1, s = '') => {
    setLoading(true);
    const params: Record<string, string> = { page: String(p), limit: '20' };
    if (s) params.search = s;
    api.get('/admin/users', params).then((data: any) => {
      setUsers(data.users);
      setTotal(data.total);
      setPage(p);
    }).catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { fetchUsers(); }, []);

  const handleAdjust = async () => {
    if (!adjustUser || !newLimit) return;
    setSaving(true);
    try {
      const limitBytes = parseSizeToBytes(newLimit);
      await api.put(`/admin/users/${adjustUser.id}/adjust`, { newLimit: limitBytes, reason });
      setAdjustUser(null);
      setNewLimit('');
      setReason('');
      fetchUsers(page, search);
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const parseSizeToBytes = (input: string): number => {
    const match = input.match(/^(\d+(?:\.\d+)?)\s*(GB|MB|TB|KB|B)?$/i);
    if (!match) return Number(input);
    const num = parseFloat(match[1]);
    const unit = (match[2] || 'B').toUpperCase();
    const multipliers: Record<string, number> = { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 };
    return Math.round(num * (multipliers[unit] || 1));
  };

  return (
    <div className="space-y-4">
      {/* 搜索 */}
      <div className="flex gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--color-text-muted)' }} />
          <input
            type="text" placeholder="搜索用户邮箱或昵称..." value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') fetchUsers(1, search); }}
            className="input-field pl-10 py-2 text-sm"
          />
        </div>
        <button onClick={() => fetchUsers(1, search)} className="btn-primary text-sm">搜索</button>
      </div>

      {/* 用户列表 */}
      {loading ? (
        <div className="flex items-center justify-center h-48"><div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }} /></div>
      ) : (
        <div className="space-y-2">
          {users.map((user) => {
            const pct = user.usagePercent;
            return (
              <div key={user.id} className="glass-sm p-4 flex items-center gap-4 animate-slide-in">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: user.role === 'admin' ? 'rgba(248, 113, 113, 0.15)' : 'rgba(56, 189, 248, 0.12)' }}>
                  {user.role === 'admin' ? <Shield className="w-5 h-5" style={{ color: 'var(--color-error)' }} /> : <Users className="w-5 h-5" style={{ color: 'var(--color-accent)' }} />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium truncate" style={{ color: 'var(--color-text-primary)' }}>{user.nickname}</span>
                    {user.role === 'admin' && <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: 'rgba(248, 113, 113, 0.15)', color: 'var(--color-error)' }}>管理员</span>}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{user.email}</div>
                </div>
                <div className="w-48 shrink-0">
                  <div className="flex justify-between text-xs mb-1">
                    <span style={{ color: pct > 90 ? 'var(--color-error)' : pct > 70 ? 'var(--color-warning)' : 'var(--color-accent)' }}>{pct.toFixed(1)}%</span>
                    <span style={{ color: 'var(--color-text-muted)' }}>{formatSize(user.storageUsed)} / {formatSize(user.storageLimit)}</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--color-bg-tertiary)' }}>
                    <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(pct, 100)}%`, background: pct > 90 ? 'var(--color-error)' : pct > 70 ? 'var(--color-warning)' : 'var(--color-accent)' }} />
                  </div>
                </div>
                <button onClick={() => { setAdjustUser(user); setNewLimit(''); setReason(''); }} className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1">
                  <Settings className="w-3 h-3" /> 调整容量
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* 分页 */}
      <div className="flex items-center justify-between text-sm" style={{ color: 'var(--color-text-muted)' }}>
        <span>共 {total} 个用户</span>
        <div className="flex gap-2">
          <button onClick={() => fetchUsers(page - 1, search)} disabled={page <= 1} className="btn-secondary text-xs py-1 px-3 disabled:opacity-30">上一页</button>
          <span className="py-1">第 {page} 页</span>
          <button onClick={() => fetchUsers(page + 1, search)} disabled={users.length < 20} className="btn-secondary text-xs py-1 px-3 disabled:opacity-30">下一页</button>
        </div>
      </div>

      {/* 调整容量弹窗 */}
      {adjustUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.5)' }} onClick={() => setAdjustUser(null)}>
          <div className="glass w-full max-w-md p-6 animate-slide-in" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>调整存储容量</h3>
              <button onClick={() => setAdjustUser(null)} style={{ color: 'var(--color-text-muted)' }}><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
                用户：<span style={{ color: 'var(--color-text-primary)' }}>{adjustUser.nickname}</span> ({adjustUser.email})
              </div>
              <div className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
                当前：{formatSize(adjustUser.storageUsed)} / {formatSize(adjustUser.storageLimit)}
              </div>
              <div>
                <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>新容量限制</label>
                <input type="text" placeholder="例如: 20GB 或 21474836480" value={newLimit}
                  onChange={(e) => setNewLimit(e.target.value)} className="input-field" />
                <p className="text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}>支持格式：10GB、500MB、1TB 或字节数</p>
              </div>
              <div>
                <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>变更原因</label>
                <input type="text" placeholder="请输入变更原因" value={reason}
                  onChange={(e) => setReason(e.target.value)} className="input-field" />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setAdjustUser(null)} className="btn-secondary text-sm">取消</button>
              <button onClick={handleAdjust} disabled={saving || !newLimit} className="btn-primary text-sm disabled:opacity-50">
                {saving ? '处理中...' : '确认调整'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// 变更历史
function LogsPanel() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const fetchLogs = (p = 1) => {
    setLoading(true);
    api.get('/admin/change-logs', { page: String(p), limit: '20' }).then((data: any) => {
      setLogs(data.logs);
      setTotal(data.total);
      setPage(p);
    }).catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { fetchLogs(); }, []);

  const changeTypeMap: Record<string, { icon: any; color: string; label: string }> = {
    increase: { icon: ArrowUpCircle, color: '#34d399', label: '增加' },
    decrease: { icon: ArrowDownCircle, color: '#f87171', label: '减少' },
    set: { icon: Settings, color: '#38bdf8', label: '设置' },
  };

  return (
    <div className="space-y-4">
      {loading ? (
        <div className="flex items-center justify-center h-48"><div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }} /></div>
      ) : logs.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 gap-3" style={{ color: 'var(--color-text-muted)' }}>
          <Clock className="w-16 h-16 opacity-30" />
          <p>暂无变更记录</p>
        </div>
      ) : (
        <div className="space-y-2">
          {logs.map((log) => {
            const ct = changeTypeMap[log.changeType] || changeTypeMap.set;
            const Icon = ct.icon;
            return (
              <div key={log.id} className="glass-sm p-4 flex items-center gap-4 animate-slide-in">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${ct.color}20` }}>
                  <Icon className="w-5 h-5" style={{ color: ct.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: `${ct.color}20`, color: ct.color }}>{ct.label}</span>
                    <span className="font-medium text-sm" style={{ color: 'var(--color-text-primary)' }}>{log.userNickname}</span>
                    <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{log.userEmail}</span>
                  </div>
                  <div className="text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}>
                    {formatSize(log.oldLimit)} → {formatSize(log.newLimit)}
                    {log.reason && <span className="ml-2">原因：{log.reason}</span>}
                  </div>
                </div>
                <div className="text-xs shrink-0" style={{ color: 'var(--color-text-muted)' }}>
                  <div>操作人：{log.adminNickname}</div>
                  <div>{formatDate(log.createdAt)}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between text-sm" style={{ color: 'var(--color-text-muted)' }}>
        <span>共 {total} 条记录</span>
        <div className="flex gap-2">
          <button onClick={() => fetchLogs(page - 1)} disabled={page <= 1} className="btn-secondary text-xs py-1 px-3 disabled:opacity-30">上一页</button>
          <span className="py-1">第 {page} 页</span>
          <button onClick={() => fetchLogs(page + 1)} disabled={logs.length < 20} className="btn-secondary text-xs py-1 px-3 disabled:opacity-30">下一页</button>
        </div>
      </div>
    </div>
  );
}

// 阈值设置
function ThresholdsPanel() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editUser, setEditUser] = useState<any>(null);
  const [warningPercent, setWarningPercent] = useState('80');
  const [criticalPercent, setCriticalPercent] = useState('95');
  const [notifyEnabled, setNotifyEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/admin/users', { limit: '50' }).then((data: any) => {
      setUsers(data.users);
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  const handleEdit = async (user: any) => {
    try {
      const threshold = await api.get<{ warningPercent: number; criticalPercent: number; notifyEnabled: boolean }>(`/admin/thresholds/${user.id}`);
      setEditUser(user);
      setWarningPercent(String(threshold.warningPercent));
      setCriticalPercent(String(threshold.criticalPercent));
      setNotifyEnabled(threshold.notifyEnabled);
    } catch {
      setEditUser(user);
      setWarningPercent('80');
      setCriticalPercent('95');
      setNotifyEnabled(true);
    }
  };

  const handleSave = async () => {
    if (!editUser) return;
    setSaving(true);
    try {
      await api.put(`/admin/thresholds/${editUser.id}`, {
        warningPercent: Number(warningPercent),
        criticalPercent: Number(criticalPercent),
        notifyEnabled,
      });
      setEditUser(null);
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="glass p-4 animate-slide-in">
        <h3 className="text-sm font-semibold mb-2" style={{ fontFamily: 'var(--font-heading)' }}>阈值说明</h3>
        <div className="text-xs space-y-1" style={{ color: 'var(--color-text-muted)' }}>
          <p><span style={{ color: 'var(--color-warning)' }}>预警阈值</span>：当用户存储使用率达到此百分比时，系统将生成预警通知</p>
          <p><span style={{ color: 'var(--color-error)' }}>严重阈值</span>：当用户存储使用率达到此百分比时，系统将生成严重告警</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48"><div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }} /></div>
      ) : (
        <div className="space-y-2">
          {users.map((user) => (
            <div key={user.id} className="glass-sm p-3 flex items-center gap-3 animate-slide-in">
              <div className="flex-1 min-w-0">
                <span className="font-medium text-sm" style={{ color: 'var(--color-text-primary)' }}>{user.nickname}</span>
                <span className="text-xs ml-2" style={{ color: 'var(--color-text-muted)' }}>{user.email}</span>
              </div>
              <div className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                使用率 {user.usagePercent.toFixed(1)}%
              </div>
              <button onClick={() => handleEdit(user)} className="btn-secondary text-xs py-1 px-3 flex items-center gap-1">
                <Settings className="w-3 h-3" /> 设置阈值
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 阈值设置弹窗 */}
      {editUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.5)' }} onClick={() => setEditUser(null)}>
          <div className="glass w-full max-w-sm p-6 animate-slide-in" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>阈值设置</h3>
              <button onClick={() => setEditUser(null)} style={{ color: 'var(--color-text-muted)' }}><X className="w-5 h-5" /></button>
            </div>
            <div className="text-sm mb-4" style={{ color: 'var(--color-text-muted)' }}>
              用户：<span style={{ color: 'var(--color-text-primary)' }}>{editUser.nickname}</span>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-sm mb-1 block" style={{ color: 'var(--color-warning)' }}>预警阈值 (%)</label>
                <input type="number" min="1" max="99" value={warningPercent} onChange={(e) => setWarningPercent(e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="text-sm mb-1 block" style={{ color: 'var(--color-error)' }}>严重阈值 (%)</label>
                <input type="number" min="2" max="100" value={criticalPercent} onChange={(e) => setCriticalPercent(e.target.value)} className="input-field" />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={notifyEnabled} onChange={(e) => setNotifyEnabled(e.target.checked)} className="w-4 h-4 rounded" />
                <span className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>启用通知</span>
              </label>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setEditUser(null)} className="btn-secondary text-sm">取消</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary text-sm disabled:opacity-50">
                {saving ? '保存中...' : '保存'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// 预警列表
function AlertsPanel() {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const fetchAlerts = (p = 1) => {
    setLoading(true);
    api.get('/admin/alerts', { page: String(p), limit: '20' }).then((data: any) => {
      setAlerts(data.alerts);
      setTotal(data.total);
      setPage(p);
    }).catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { fetchAlerts(); }, []);

  const handleMarkRead = async (alertId: number) => {
    await api.put(`/admin/alerts/${alertId}/read`);
    fetchAlerts(page);
  };

  const handleMarkAllRead = async () => {
    await api.put('/admin/alerts/read-all');
    fetchAlerts(page);
  };

  const unreadCount = alerts.filter((a) => !a.isRead).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm" style={{ color: 'var(--color-text-muted)' }}>共 {total} 条预警，{unreadCount} 条未读</span>
        {unreadCount > 0 && (
          <button onClick={handleMarkAllRead} className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1">
            <Check className="w-3 h-3" /> 全部标为已读
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48"><div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }} /></div>
      ) : alerts.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 gap-3" style={{ color: 'var(--color-text-muted)' }}>
          <Bell className="w-16 h-16 opacity-30" />
          <p>暂无预警</p>
        </div>
      ) : (
        <div className="space-y-2">
          {alerts.map((alert) => (
            <div key={alert.id} className={`glass-sm p-4 flex items-center gap-4 animate-slide-in ${!alert.isRead ? 'border-l-4' : ''}`}
              style={{ borderLeftColor: !alert.isRead ? (alert.alertType === 'critical' ? 'var(--color-error)' : 'var(--color-warning)') : undefined }}>
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: alert.alertType === 'critical' ? 'rgba(248, 113, 113, 0.15)' : 'rgba(251, 191, 36, 0.15)' }}>
                <AlertTriangle className="w-5 h-5" style={{ color: alert.alertType === 'critical' ? 'var(--color-error)' : 'var(--color-warning)' }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs px-1.5 py-0.5 rounded"
                    style={{ background: alert.alertType === 'critical' ? 'rgba(248, 113, 113, 0.15)' : 'rgba(251, 191, 36, 0.15)',
                      color: alert.alertType === 'critical' ? 'var(--color-error)' : 'var(--color-warning)' }}>
                    {alert.alertType === 'critical' ? '严重' : '预警'}
                  </span>
                  <span className="font-medium text-sm" style={{ color: 'var(--color-text-primary)' }}>{alert.userNickname}</span>
                  <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{alert.userEmail}</span>
                </div>
                <div className="text-xs mt-1" style={{ color: 'var(--color-text-secondary)' }}>{alert.message}</div>
              </div>
              <div className="text-xs shrink-0 text-right" style={{ color: 'var(--color-text-muted)' }}>
                <div>{formatDate(alert.createdAt)}</div>
                {!alert.isRead && (
                  <button onClick={() => handleMarkRead(alert.id)} className="mt-1" style={{ color: 'var(--color-accent)' }}>标为已读</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between text-sm" style={{ color: 'var(--color-text-muted)' }}>
        <span>共 {total} 条</span>
        <div className="flex gap-2">
          <button onClick={() => fetchAlerts(page - 1)} disabled={page <= 1} className="btn-secondary text-xs py-1 px-3 disabled:opacity-30">上一页</button>
          <button onClick={() => fetchAlerts(page + 1)} disabled={alerts.length < 20} className="btn-secondary text-xs py-1 px-3 disabled:opacity-30">下一页</button>
        </div>
      </div>
    </div>
  );
}

// 主页面
export default function AdminStorage() {
  const [activeTab, setActiveTab] = useState<Tab>('overview');

  const tabs: { key: Tab; icon: any; label: string }[] = [
    { key: 'overview', icon: Activity, label: '系统概览' },
    { key: 'users', icon: Users, label: '用户存储' },
    { key: 'logs', icon: Clock, label: '变更历史' },
    { key: 'thresholds', icon: Settings, label: '阈值设置' },
    { key: 'alerts', icon: Bell, label: '预警通知' },
  ];

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="px-6 py-4 border-b shrink-0" style={{ borderColor: 'var(--color-border)' }}>
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5" style={{ color: 'var(--color-accent)' }} />
          <h1 className="text-xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>存储容量管理</h1>
        </div>
        <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>管理系统用户的存储容量分配、阈值预警和变更记录</p>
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
        {activeTab === 'overview' && <OverviewPanel />}
        {activeTab === 'users' && <UsersPanel />}
        {activeTab === 'logs' && <LogsPanel />}
        {activeTab === 'thresholds' && <ThresholdsPanel />}
        {activeTab === 'alerts' && <AlertsPanel />}
      </div>
    </div>
  );
}
