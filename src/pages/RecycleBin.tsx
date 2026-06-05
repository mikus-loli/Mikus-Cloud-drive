import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2, RotateCcw, AlertTriangle, ArrowLeft, Folder, FileText, Image, Video, Music, FileArchive, FileCode, File } from 'lucide-react';
import { api } from '@/utils/api';

interface RecycleBinItem {
  id: number;
  name: string;
  type: string;
  size: number;
  deletedAt: string;
  originalPath?: string;
}

function getFileIcon(type: string) {
  const iconMap: Record<string, React.ReactNode> = {
    folder: <Folder className="w-8 h-8" style={{ color: 'var(--color-accent)' }} />,
    image: <Image className="w-8 h-8" style={{ color: '#a78bfa' }} />,
    video: <Video className="w-8 h-8" style={{ color: '#f472b6' }} />,
    audio: <Music className="w-8 h-8" style={{ color: '#fbbf24' }} />,
    document: <FileText className="w-8 h-8" style={{ color: 'var(--color-success)' }} />,
    pdf: <FileText className="w-8 h-8" style={{ color: 'var(--color-error)' }} />,
    archive: <FileArchive className="w-8 h-8" style={{ color: '#fb923c' }} />,
    code: <FileCode className="w-8 h-8" style={{ color: '#38bdf8' }} />,
    text: <FileText className="w-8 h-8" style={{ color: '#94a3b8' }} />,
    other: <File className="w-8 h-8" style={{ color: 'var(--color-text-muted)' }} />,
  };
  return iconMap[type] || iconMap.other;
}

function formatSize(bytes: number) {
  if (bytes === 0) return '-';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  });
}

export default function RecycleBin() {
  const navigate = useNavigate();
  const [items, setItems] = useState<RecycleBinItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmEmpty, setConfirmEmpty] = useState(false);

  const fetchItems = async () => {
    try {
      const data = await api.get<{ items: RecycleBinItem[]; total: number }>('/recycle-bin');
      setItems(data.items || []);
    } catch (err) {
      console.error('获取回收站列表失败:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const handleRestore = async (id: number) => {
    try {
      await api.put(`/recycle-bin/${id}/restore`);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      console.error('恢复失败:', err);
      alert('恢复失败: ' + (err instanceof Error ? err.message : '未知错误'));
    }
  };

  const handlePermanentDelete = async (id: number) => {
    if (!confirm('确定要永久删除此文件吗？此操作不可撤销。')) return;
    try {
      await api.delete(`/recycle-bin/${id}`);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      console.error('永久删除失败:', err);
      alert('删除失败: ' + (err instanceof Error ? err.message : '未知错误'));
    }
  };

  const handleEmptyRecycleBin = async () => {
    try {
      await api.delete('/recycle-bin/empty/all');
      setItems([]);
      setConfirmEmpty(false);
    } catch (err) {
      console.error('清空回收站失败:', err);
      alert('清空失败: ' + (err instanceof Error ? err.message : '未知错误'));
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="px-6 py-4 border-b shrink-0 flex items-center gap-3" style={{ borderColor: 'var(--color-border)' }}>
        <button onClick={() => navigate(-1)} className="p-2 rounded-lg transition-colors" style={{ color: 'var(--color-text-muted)' }}>
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>回收站</h1>
          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>管理已删除的文件</p>
        </div>
        {items.length > 0 && (
          confirmEmpty ? (
            <div className="flex items-center gap-2">
              <span className="text-sm" style={{ color: 'var(--color-error)' }}>确定清空所有文件？</span>
              <button onClick={handleEmptyRecycleBin} className="btn-danger text-sm py-1.5">确认清空</button>
              <button onClick={() => setConfirmEmpty(false)} className="btn-secondary text-sm py-1.5">取消</button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmEmpty(true)}
              className="btn-danger flex items-center gap-2 text-sm py-2"
            >
              <AlertTriangle className="w-4 h-4" />
              清空回收站
            </button>
          )
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }} />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 gap-3" style={{ color: 'var(--color-text-muted)' }}>
            <Trash2 className="w-16 h-16 opacity-30" />
            <p>回收站为空</p>
            <p className="text-sm">删除的文件会出现在这里</p>
          </div>
        ) : (
          <div className="space-y-2">
            {/* List header */}
            <div className="grid grid-cols-12 gap-4 px-4 py-2 text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
              <div className="col-span-5">名称</div>
              <div className="col-span-2">类型</div>
              <div className="col-span-2">大小</div>
              <div className="col-span-3">删除时间</div>
            </div>
            {items.map((item) => (
              <div
                key={item.id}
                className="glass-sm grid grid-cols-12 gap-4 px-4 py-3 items-center animate-slide-in"
              >
                <div className="col-span-5 flex items-center gap-3 min-w-0">
                  {getFileIcon(item.type)}
                  <span className="truncate text-sm" style={{ color: 'var(--color-text-primary)' }}>{item.name}</span>
                </div>
                <div className="col-span-2 text-sm" style={{ color: 'var(--color-text-muted)' }}>
                  {item.type === 'folder' ? '文件夹' : item.type}
                </div>
                <div className="col-span-2 text-sm" style={{ color: 'var(--color-text-muted)' }}>
                  {formatSize(item.size)}
                </div>
                <div className="col-span-3 flex items-center gap-2">
                  <span className="text-xs truncate" style={{ color: 'var(--color-text-muted)' }}>
                    {formatDate(item.deletedAt)}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleRestore(item.id)}
                      className="p-1.5 rounded-lg transition-colors"
                      style={{ color: 'var(--color-accent)' }}
                      title="恢复"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handlePermanentDelete(item.id)}
                      className="p-1.5 rounded-lg transition-colors"
                      style={{ color: 'var(--color-error)' }}
                      title="永久删除"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
