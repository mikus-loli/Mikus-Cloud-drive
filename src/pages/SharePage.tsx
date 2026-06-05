import { useState, useEffect } from 'react';
import { Share2, Copy, Trash2, Clock, Lock, Link as LinkIcon, Plus, X } from 'lucide-react';
import { api } from '@/utils/api';

interface ShareItem {
  id: string;
  fileId: number;
  fileName: string;
  fileType: string;
  fileSize: number;
  password?: string;
  expiresAt?: string;
  createdAt: string;
  accessCount: number;
}

export default function SharePage() {
  const [shares, setShares] = useState<ShareItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [createForm, setCreateForm] = useState({ fileId: '', password: '', expiresIn: '7d' });
  const [error, setError] = useState('');

  useEffect(() => {
    fetchShares();
  }, []);

  const fetchShares = async () => {
    setLoading(true);
    try {
      const data = await api.get<ShareItem[]>('/shares');
      setShares(data);
    } catch {
      setShares([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyLink = async (shareId: string) => {
    const url = `${window.location.origin}/share/${shareId}`;
    try {
      await navigator.clipboard.writeText(url);
      alert('链接已复制到剪贴板');
    } catch {
      prompt('复制分享链接:', url);
    }
  };

  const handleDeleteShare = async (shareId: string) => {
    if (!confirm('确定要取消此分享吗？')) return;
    try {
      await api.delete(`/shares/${shareId}`);
      setShares((prev) => prev.filter((s) => s.id !== shareId));
    } catch (err) {
      console.error('取消分享失败:', err);
    }
  };

  const handleCreateShare = async () => {
    setError('');
    try {
      const body: Record<string, string> = { fileId: createForm.fileId };
      if (createForm.password) body.password = createForm.password;
      if (createForm.expiresIn) body.expiresIn = createForm.expiresIn;
      await api.post('/shares', body);
      setShowCreateDialog(false);
      setCreateForm({ fileId: '', password: '', expiresIn: '7d' });
      fetchShares();
    } catch (err) {
      setError(err instanceof Error ? err.message : '创建分享失败');
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '-';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString('zh-CN');
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b shrink-0" style={{ borderColor: 'var(--color-border)' }}>
        <div>
          <h1 className="text-xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>分享管理</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>管理您的文件分享链接</p>
        </div>
        <button onClick={() => setShowCreateDialog(true)} className="btn-primary flex items-center gap-2 text-sm">
          <Plus className="w-4 h-4" /> 创建分享
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }} />
          </div>
        ) : shares.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 gap-3" style={{ color: 'var(--color-text-muted)' }}>
            <Share2 className="w-16 h-16 opacity-30" />
            <p>暂无分享</p>
            <p className="text-sm">在文件管理中右键点击文件即可创建分享</p>
          </div>
        ) : (
          <div className="space-y-3">
            {shares.map((share) => (
              <div key={share.id} className="glass-sm p-4 flex items-center gap-4 animate-slide-in">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'rgba(56, 189, 248, 0.12)' }}>
                  <Share2 className="w-5 h-5" style={{ color: 'var(--color-accent)' }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate" style={{ color: 'var(--color-text-primary)' }}>{share.fileName}</div>
                  <div className="flex items-center gap-3 text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}>
                    <span className="flex items-center gap-1">
                      <LinkIcon className="w-3 h-3" />
                      {share.accessCount} 次访问
                    </span>
                    {share.password && (
                      <span className="flex items-center gap-1">
                        <Lock className="w-3 h-3" /> 有密码
                      </span>
                    )}
                    {share.expiresAt && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(share.expiresAt) < new Date() ? '已过期' : `过期: ${formatDate(share.expiresAt)}`}
                      </span>
                    )}
                    <span>{formatSize(share.fileSize)}</span>
                    <span>{formatDate(share.createdAt)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleCopyLink(share.id)}
                    className="btn-secondary text-xs flex items-center gap-1 py-1.5 px-3"
                  >
                    <Copy className="w-3 h-3" /> 复制链接
                  </button>
                  <button
                    onClick={() => handleDeleteShare(share.id)}
                    className="btn-danger text-xs flex items-center gap-1 py-1.5 px-3"
                  >
                    <Trash2 className="w-3 h-3" /> 取消分享
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create share dialog */}
      {showCreateDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.5)' }} onClick={() => setShowCreateDialog(false)}>
          <div className="glass w-full max-w-md p-6 animate-slide-in" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>创建分享</h3>
              <button onClick={() => setShowCreateDialog(false)} style={{ color: 'var(--color-text-muted)' }}><X className="w-5 h-5" /></button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl text-sm" style={{ background: 'rgba(248, 113, 113, 0.1)', color: 'var(--color-error)', border: '1px solid rgba(248, 113, 113, 0.2)' }}>
                {error}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>文件 ID</label>
                <input
                  type="number"
                  placeholder="输入文件 ID"
                  value={createForm.fileId}
                  onChange={(e) => setCreateForm((p) => ({ ...p, fileId: e.target.value }))}
                  className="input-field"
                />
              </div>
              <div>
                <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>访问密码（可选）</label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--color-text-muted)' }} />
                  <input
                    type="text"
                    placeholder="留空则无需密码"
                    value={createForm.password}
                    onChange={(e) => setCreateForm((p) => ({ ...p, password: e.target.value }))}
                    className="input-field pl-11"
                  />
                </div>
              </div>
              <div>
                <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>有效期</label>
                <select
                  value={createForm.expiresIn}
                  onChange={(e) => setCreateForm((p) => ({ ...p, expiresIn: e.target.value }))}
                  className="input-field"
                >
                  <option value="1d">1天</option>
                  <option value="7d">7天</option>
                  <option value="30d">30天</option>
                  <option value="never">永久</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setShowCreateDialog(false)} className="btn-secondary text-sm">取消</button>
              <button onClick={handleCreateShare} className="btn-primary text-sm">创建分享</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
