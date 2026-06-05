import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '@/utils/api';
import { ArrowLeft, Clock, RotateCcw, FileText } from 'lucide-react';

interface VersionItem {
  id: number;
  fileId: number;
  size: number;
  hash: string;
  createdAt: string;
}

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

export default function FileVersions() {
  const { fileId } = useParams<{ fileId: string }>();
  const navigate = useNavigate();
  const [versions, setVersions] = useState<VersionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [restoring, setRestoring] = useState<number | null>(null);

  useEffect(() => {
    if (!fileId) return;
    api.get<VersionItem[]>(`/files/${fileId}/versions`).then(setVersions).catch(console.error).finally(() => setLoading(false));
  }, [fileId]);

  const handleRestore = async (versionId: number) => {
    if (!fileId) return;
    setRestoring(versionId);
    try {
      await api.post(`/files/${fileId}/versions/${versionId}/restore`);
      // Refresh versions after restore
      const data = await api.get<VersionItem[]>(`/files/${fileId}/versions`);
      setVersions(data);
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setRestoring(null);
    }
  };

  return (
    <div className="h-full flex flex-col">
      <div className="px-6 py-4 border-b shrink-0 flex items-center gap-3" style={{ borderColor: 'var(--color-border)' }}>
        <button onClick={() => navigate(-1)} className="p-2 rounded-lg transition-colors" style={{ color: 'var(--color-text-muted)' }}>
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>文件版本历史</h1>
          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>查看和恢复文件的历史版本</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }} />
          </div>
        ) : versions.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 gap-3" style={{ color: 'var(--color-text-muted)' }}>
            <Clock className="w-16 h-16 opacity-30" />
            <p>暂无历史版本</p>
            <p className="text-xs">上传同名文件时会自动创建历史版本</p>
          </div>
        ) : (
          <div className="space-y-2">
            {versions.map((version, index) => (
              <div key={version.id} className="glass-sm p-4 flex items-center gap-4 animate-slide-in">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'rgba(56, 189, 248, 0.12)' }}>
                  <FileText className="w-5 h-5" style={{ color: 'var(--color-accent)' }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm" style={{ color: 'var(--color-text-primary)' }}>
                      版本 #{versions.length - index}
                    </span>
                    {index === 0 && (
                      <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: 'rgba(52, 211, 153, 0.15)', color: 'var(--color-success)' }}>当前版本</span>
                    )}
                  </div>
                  <div className="text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}>
                    {formatSize(version.size)} · {formatDate(version.createdAt)}
                  </div>
                </div>
                {index !== 0 && (
                  <button
                    onClick={() => handleRestore(version.id)}
                    disabled={restoring === version.id}
                    className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1 disabled:opacity-50"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {restoring === version.id ? '恢复中...' : '恢复此版本'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
