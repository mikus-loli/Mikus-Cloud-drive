import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Download, FileText, Image, Video, Music, File, FileArchive, FileCode, ZoomIn } from 'lucide-react';
import { api } from '@/utils/api';
import ImageViewer from '@/components/ImageViewer';

interface FileData {
  id: number;
  name: string;
  type: string;
  size: number;
  mimeType: string;
  content?: string;
}

function getFileIcon(type: string) {
  const map: Record<string, React.ReactNode> = {
    image: <Image className="w-12 h-12" style={{ color: '#a78bfa' }} />,
    video: <Video className="w-12 h-12" style={{ color: '#f472b6' }} />,
    audio: <Music className="w-12 h-12" style={{ color: '#fbbf24' }} />,
    document: <FileText className="w-12 h-12" style={{ color: 'var(--color-success)' }} />,
    pdf: <FileText className="w-12 h-12" style={{ color: 'var(--color-error)' }} />,
    archive: <FileArchive className="w-12 h-12" style={{ color: '#fb923c' }} />,
    code: <FileCode className="w-12 h-12" style={{ color: '#38bdf8' }} />,
    text: <FileText className="w-12 h-12" style={{ color: '#94a3b8' }} />,
  };
  return map[type] || <File className="w-12 h-12" style={{ color: 'var(--color-text-muted)' }} />;
}

export default function Preview() {
  const { fileId } = useParams<{ fileId: string }>();
  const navigate = useNavigate();
  const [file, setFile] = useState<FileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [textContent, setTextContent] = useState<string>('');
  const [imageViewerOpen, setImageViewerOpen] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  useEffect(() => {
    setImageLoaded(false);
    fetchFile();
  }, [fileId]);

  const fetchFile = async () => {
    try {
      const data = await api.get<FileData>(`/files/${fileId}`);
      setFile(data);

      if (['text', 'code'].includes(data.type) || data.mimeType.startsWith('text/') || data.mimeType === 'application/json') {
        const res = await fetch(`/api/files/${fileId}/preview`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        });
        if (res.ok) {
          const text = await res.text();
          setTextContent(text);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '文件不存在');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = `/api/files/${fileId}/download`;
    link.download = file?.name || 'download';
    link.click();
  };

  const token = localStorage.getItem('token');
  const previewUrl = `/api/files/${fileId}/preview?token=${token}`;

  // ImageViewer 数据
  const imageViewerData = file ? {
    images: [{ id: file.id, name: file.name, url: previewUrl }],
    currentIndex: 0,
  } : null;

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }} />
      </div>
    );
  }

  if (error || !file) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-4">
        <File className="w-16 h-16 opacity-30" style={{ color: 'var(--color-error)' }} />
        <p style={{ color: 'var(--color-text-muted)' }}>{error || '文件不存在'}</p>
        <button onClick={() => navigate('/drive')} className="btn-secondary text-sm">返回文件管理</button>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 border-b shrink-0" style={{ borderColor: 'var(--color-border)' }}>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="p-2 rounded-lg transition-colors" style={{ color: 'var(--color-text-muted)' }}>
            <ArrowLeft className="w-5 h-5" />
          </button>
          {getFileIcon(file.type)}
          <div>
            <h2 className="font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>{file.name}</h2>
            <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{file.mimeType}</p>
          </div>
        </div>
        <button onClick={handleDownload} className="btn-primary flex items-center gap-2 text-sm">
          <Download className="w-4 h-4" /> 下载
        </button>
      </div>

      {/* Preview content */}
      <div className="flex-1 min-h-0 overflow-hidden p-6 flex items-center justify-center">
        {file.type === 'image' && (
          <div
            className="relative w-full h-full flex items-center justify-center cursor-pointer group"
            onClick={() => setImageViewerOpen(true)}
          >
            {/* 加载占位符 */}
            {!imageLoaded && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }} />
              </div>
            )}
            <img
              src={previewUrl}
              alt={file.name}
              className="max-w-full max-h-full object-contain rounded-lg transition-opacity duration-300"
              style={{
                boxShadow: '0 0 30px rgba(0,0,0,0.3)',
                opacity: imageLoaded ? 1 : 0,
              }}
              onLoad={() => setImageLoaded(true)}
              onError={() => setImageLoaded(true)}
            />
            {/* 悬浮提示 - 点击放大 */}
            {imageLoaded && (
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                <div className="flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)' }}>
                  <ZoomIn className="w-4 h-4" /> 点击放大查看
                </div>
              </div>
            )}
          </div>
        )}

        {file.type === 'video' && (
          <video
            src={previewUrl}
            controls
            className="max-w-full max-h-full rounded-lg"
            style={{ boxShadow: '0 0 30px rgba(0,0,0,0.3)' }}
          />
        )}

        {file.type === 'audio' && (
          <div className="glass p-8 w-full max-w-lg text-center">
            <Music className="w-16 h-16 mx-auto mb-6" style={{ color: '#fbbf24' }} />
            <h3 className="text-lg font-semibold mb-4">{file.name}</h3>
            <audio src={previewUrl} controls className="w-full" />
          </div>
        )}

        {file.type === 'pdf' && (
          <iframe
            src={previewUrl}
            className="w-full h-full rounded-lg"
            style={{ border: '1px solid var(--color-border)' }}
            title="PDF Preview"
          />
        )}

        {(file.type === 'text' || file.type === 'code') && (
          <div className="w-full h-full rounded-xl overflow-hidden" style={{ background: 'var(--color-bg-secondary)', border: '1px solid var(--color-border)' }}>
            <div className="px-4 py-2 text-xs border-b" style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-muted)' }}>
              {file.name}
            </div>
            <pre className="p-4 text-sm overflow-auto h-[calc(100%-36px)]" style={{ color: 'var(--color-text-primary)', fontFamily: "'Fira Code', 'Consolas', monospace", lineHeight: '1.6', tabSize: 2 }}>
              <code>{textContent}</code>
            </pre>
          </div>
        )}

        {!['image', 'video', 'audio', 'pdf', 'text', 'code'].includes(file.type) && (
          <div className="flex flex-col items-center gap-4">
            {getFileIcon(file.type)}
            <p style={{ color: 'var(--color-text-muted)' }}>此文件类型暂不支持在线预览</p>
            <button onClick={handleDownload} className="btn-primary flex items-center gap-2">
              <Download className="w-4 h-4" /> 下载文件
            </button>
          </div>
        )}
      </div>

      {/* ImageViewer 全屏预览 */}
      {imageViewerOpen && imageViewerData && (
        <ImageViewer
          images={imageViewerData.images}
          currentIndex={imageViewerData.currentIndex}
          onClose={() => setImageViewerOpen(false)}
        />
      )}
    </div>
  );
}
