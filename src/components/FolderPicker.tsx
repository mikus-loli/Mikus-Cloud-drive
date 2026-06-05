import { useState, useEffect, useCallback } from 'react';
import { ChevronRight, Folder, X, Home } from 'lucide-react';
import { api } from '@/utils/api';

interface FolderItem {
  id: number;
  name: string;
  parentId: number | null;
}

interface BreadcrumbItem {
  id: number | null;
  name: string;
}

interface FolderPickerProps {
  open: boolean;
  onClose: () => void;
  onMove: (parentId: number | null) => void;
  currentFileId?: number;
}

export default function FolderPicker({ open, onClose, onMove, currentFileId }: FolderPickerProps) {
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [currentParentId, setCurrentParentId] = useState<number | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([{ id: null, name: '根目录' }]);

  const fetchFolders = useCallback(async (parentId: number | null) => {
    setLoading(true);
    try {
      const params: Record<string, string> = { type: 'folder' };
      if (parentId !== null) {
        params.parentId = String(parentId);
      }
      const data = await api.get<FolderItem[]>('/files', params);
      // Filter out the current file being moved
      const filtered = currentFileId ? data.filter((f) => f.id !== currentFileId) : data;
      setFolders(filtered);
    } catch (err) {
      console.error('获取文件夹列表失败:', err);
    } finally {
      setLoading(false);
    }
  }, [currentFileId]);

  useEffect(() => {
    if (open) {
      setCurrentParentId(null);
      setBreadcrumbs([{ id: null, name: '根目录' }]);
      fetchFolders(null);
    }
  }, [open, fetchFolders]);

  const handleNavigate = (folder: FolderItem) => {
    const existingIndex = breadcrumbs.findIndex((b) => b.id === folder.id);
    if (existingIndex >= 0) {
      setBreadcrumbs(breadcrumbs.slice(0, existingIndex + 1));
    } else {
      setBreadcrumbs([...breadcrumbs, { id: folder.id, name: folder.name }]);
    }
    setCurrentParentId(folder.id);
    fetchFolders(folder.id);
  };

  const handleBreadcrumbClick = (crumb: BreadcrumbItem) => {
    const index = breadcrumbs.findIndex((b) => b.id === crumb.id);
    setBreadcrumbs(breadcrumbs.slice(0, index + 1));
    setCurrentParentId(crumb.id);
    fetchFolders(crumb.id);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.5)' }} onClick={onClose}>
      <div className="glass w-full max-w-md p-6 animate-slide-in" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>选择目标文件夹</h3>
          <button onClick={onClose} className="p-1 rounded-lg transition-colors" style={{ color: 'var(--color-text-muted)' }}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Breadcrumbs */}
        <div className="flex items-center gap-1 mb-4 text-sm overflow-x-auto" style={{ color: 'var(--color-text-muted)' }}>
          {breadcrumbs.map((crumb, index) => (
            <div key={crumb.id ?? 'root'} className="flex items-center gap-1 shrink-0">
              {index > 0 && <ChevronRight className="w-4 h-4" />}
              <button
                onClick={() => handleBreadcrumbClick(crumb)}
                className="hover:underline transition-colors"
                style={{
                  color: index === breadcrumbs.length - 1 ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                }}
              >
                {index === 0 ? <Home className="w-4 h-4 inline" /> : crumb.name}
              </button>
            </div>
          ))}
        </div>

        {/* Folder list */}
        <div className="max-h-64 overflow-y-auto space-y-1 mb-4">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }} />
            </div>
          ) : folders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 gap-2" style={{ color: 'var(--color-text-muted)' }}>
              <Folder className="w-10 h-10 opacity-30" />
              <p className="text-sm">此目录下没有子文件夹</p>
            </div>
          ) : (
            folders.map((folder) => (
              <button
                key={folder.id}
                onClick={() => handleNavigate(folder)}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 hover:bg-white/5 text-left"
              >
                <Folder className="w-5 h-5 shrink-0" style={{ color: 'var(--color-accent)' }} />
                <span className="text-sm truncate flex-1" style={{ color: 'var(--color-text-primary)' }}>{folder.name}</span>
                <ChevronRight className="w-4 h-4 shrink-0" style={{ color: 'var(--color-text-muted)' }} />
              </button>
            ))
          )}
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="btn-secondary text-sm">取消</button>
          <button onClick={() => onMove(currentParentId)} className="btn-primary text-sm">移动到此处</button>
        </div>
      </div>
    </div>
  );
}
