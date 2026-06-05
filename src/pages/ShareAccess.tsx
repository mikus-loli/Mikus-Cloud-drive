import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Lock, Download, FileText, Image, Video, Music, File, FileArchive, FileCode, Cloud, Eye } from 'lucide-react';
import { api } from '@/utils/api';

interface ShareData {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  mimeType: string;
  hasPassword: boolean;
  expiresAt?: string;
}

function getFileIcon(type: string) {
  const map: Record<string, React.ReactNode> = {
    image: <Image className="w-16 h-16" style={{ color: '#a78bfa' }} />,
    video: <Video className="w-16 h-16" style={{ color: '#f472b6' }} />,
    audio: <Music className="w-16 h-16" style={{ color: '#fbbf24' }} />,
    document: <FileText className="w-16 h-16" style={{ color: 'var(--color-success)' }} />,
    pdf: <FileText className="w-16 h-16" style={{ color: 'var(--color-error)' }} />,
    archive: <FileArchive className="w-16 h-16" style={{ color: '#fb923c' }} />,
    code: <FileCode className="w-16 h-16" style={{ color: '#38bdf8' }} />,
    text: <FileText className="w-16 h-16" style={{ color: '#94a3b8' }} />,
  };
  return map[type] || <File className="w-16 h-16" style={{ color: 'var(--color-text-muted)' }} />;
}

function formatSize(bytes: number) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export default function ShareAccess() {
  const { shareId } = useParams<{ shareId: string }>();
  const [share, setShare] = useState<ShareData | null>(null);
  const [password, setPassword] = useState('');
  const [needPassword, setNeedPassword] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchShareInfo();
  }, [shareId]);

  const fetchShareInfo = async () => {
    try {
      const data = await api.get<ShareData>(`/shares/${shareId}`);
      setShare(data);
      if (!data.hasPassword) {
        setAuthenticated(true);
        loadPreview();
      } else {
        setNeedPassword(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '分享不存在或已过期');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api.post(`/shares/${shareId}/verify`, { password });
      setAuthenticated(true);
      setNeedPassword(false);
      loadPreview();
    } catch (err) {
      setError(err instanceof Error ? err.message : '密码错误');
    }
  };

  const loadPreview = () => {
    if (share && ['image', 'pdf', 'video', 'audio', 'text'].includes(share.fileType)) {
      setPreviewUrl(`/api/shares/${shareId}/preview`);
    }
  };

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = `/api/shares/${shareId}/download`;
    link.download = share?.fileName || 'download';
    link.click();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--color-bg-primary)' }}>
        <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }} />
      </div>
    );
  }

  if (error && !share) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--color-bg-primary)' }}>
        <div className="glass p-8 text-center max-w-md animate-slide-in">
          <File className="w-16 h-16 mx-auto mb-4 opacity-30" style={{ color: 'var(--color-error)' }} />
          <h2 className="text-xl font-semibold mb-2" style={{ fontFamily: 'var(--font-heading)' }}>无法访问</h2>
          <p style={{ color: 'var(--color-text-muted)' }}>{error}</p>
        </div>
      </div>
    );
  }

  if (needPassword && !authenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--color-bg-primary)' }}>
        <div className="glass w-full max-w-md p-8 animate-slide-in">
          <div className="flex items-center justify-center gap-3 mb-6">
            <Cloud className="w-10 h-10" style={{ color: 'var(--color-accent)' }} />
            <h1 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-heading)' }}>Mikus Cloud</h1>
          </div>
          <h2 className="text-lg text-center mb-4" style={{ color: 'var(--color-text-secondary)' }}>此分享需要密码访问</h2>
          {error && (
            <div className="mb-4 p-3 rounded-xl text-sm" style={{ background: 'rgba(248, 113, 113, 0.1)', color: 'var(--color-error)', border: '1px solid rgba(248, 113, 113, 0.2)' }}>
              {error}
            </div>
          )}
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--color-text-muted)' }} />
              <input
                type="password"
                placeholder="输入访问密码"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field pl-11"
                required
              />
            </div>
            <button type="submit" className="btn-primary w-full py-3">验证</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'var(--color-bg-primary)' }}>
      <div className="glass w-full max-w-2xl p-8 animate-slide-in">
        {/* Header */}
        <div className="flex items-center justify-center gap-3 mb-6">
          <Cloud className="w-8 h-8" style={{ color: 'var(--color-accent)' }} />
          <h1 className="text-xl font-bold" style={{ fontFamily: 'var(--font-heading)' }}>Mikus Cloud 分享</h1>
        </div>

        {/* File info */}
        <div className="flex flex-col items-center gap-4 mb-6">
          {getFileIcon(share?.fileType || 'other')}
          <div className="text-center">
            <h2 className="text-lg font-semibold" style={{ color: 'var(--color-text-primary)' }}>{share?.fileName}</h2>
            <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>
              {share?.fileSize ? formatSize(share.fileSize) : ''}
              {share?.expiresAt && ` · 过期时间: ${new Date(share.expiresAt).toLocaleString('zh-CN')}`}
            </p>
          </div>
        </div>

        {/* Preview */}
        {previewUrl && share && (
          <div className="mb-6 rounded-xl overflow-hidden" style={{ background: 'var(--color-bg-secondary)', border: '1px solid var(--color-border)' }}>
            {share.fileType === 'image' && (
              <img src={previewUrl} alt={share.fileName} className="max-w-full max-h-96 mx-auto object-contain" />
            )}
            {share.fileType === 'video' && (
              <video src={previewUrl} controls className="w-full max-h-96" />
            )}
            {share.fileType === 'audio' && (
              <audio src={previewUrl} controls className="w-full" />
            )}
            {share.fileType === 'pdf' && (
              <iframe src={previewUrl} className="w-full h-96" title="PDF Preview" />
            )}
            {share.fileType === 'text' && (
              <iframe src={previewUrl} className="w-full h-96 font-mono text-sm" title="Text Preview" />
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-center gap-3">
          <button onClick={handleDownload} className="btn-primary flex items-center gap-2">
            <Download className="w-4 h-4" /> 下载文件
          </button>
          {previewUrl && (
            <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary flex items-center gap-2">
              <Eye className="w-4 h-4" /> 新窗口预览
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
