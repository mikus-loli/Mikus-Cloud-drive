import { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Search, LayoutGrid, List, Upload, FolderPlus, ChevronRight, Folder,
  FileText, Image, Video, Music, FileArchive, FileCode, File, MoreVertical,
  Download, Share2, Trash2, Edit3, Move, Eye, X, Check, Copy, History
} from 'lucide-react';
import { useFileStore, type FileItem } from '@/stores/fileStore';
import { useUploadStore } from '@/stores/uploadStore';
import { api } from '@/utils/api';
import ImageViewer from '@/components/ImageViewer';
import FolderPicker from '@/components/FolderPicker';
import UploadManager from '@/components/UploadManager';

function getFileIcon(type: FileItem['type']) {
  const iconMap: Record<string, React.ReactNode> = {
    folder: <Folder className="w-10 h-10" style={{ color: 'var(--color-accent)' }} />,
    image: <Image className="w-10 h-10" style={{ color: '#a78bfa' }} />,
    video: <Video className="w-10 h-10" style={{ color: '#f472b6' }} />,
    audio: <Music className="w-10 h-10" style={{ color: '#fbbf24' }} />,
    document: <FileText className="w-10 h-10" style={{ color: 'var(--color-success)' }} />,
    pdf: <FileText className="w-10 h-10" style={{ color: 'var(--color-error)' }} />,
    archive: <FileArchive className="w-10 h-10" style={{ color: '#fb923c' }} />,
    code: <FileCode className="w-10 h-10" style={{ color: '#38bdf8' }} />,
    text: <FileText className="w-10 h-10" style={{ color: '#94a3b8' }} />,
    other: <File className="w-10 h-10" style={{ color: 'var(--color-text-muted)' }} />,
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

interface ContextMenuState {
  visible: boolean;
  x: number;
  y: number;
  file: FileItem | null;
}

export default function Drive() {
  const { folderId } = useParams<{ folderId?: string }>();
  const navigate = useNavigate();
  const {
    files, breadcrumbs, selectedFiles, viewMode, loading,
    fetchFiles, createFolder, renameFile, deleteFile, moveFile,
    navigateToFolder, toggleSelect, selectAll, clearSelection, setViewMode,
  } = useFileStore();
  const uploadStore = useUploadStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [showNewFolderDialog, setShowNewFolderDialog] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [contextMenu, setContextMenu] = useState<ContextMenuState>({ visible: false, x: 0, y: 0, file: null });
  const [isDragging, setIsDragging] = useState(false);
  const [folderPickerOpen, setFolderPickerOpen] = useState(false);
  const [moveTargetId, setMoveTargetId] = useState<number | null>(null);
  const [batchMovePickerOpen, setBatchMovePickerOpen] = useState(false);
  const [imageViewerState, setImageViewerState] = useState<{ open: boolean; index: number }>({ open: false, index: 0 });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);

  const parentId = folderId ? Number(folderId) : null;

  useEffect(() => {
    fetchFiles(parentId);
  }, [parentId, fetchFiles]);

  useEffect(() => {
    const handleClick = () => setContextMenu((prev) => ({ ...prev, visible: false }));
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, []);

  const handleFileClick = (file: FileItem) => {
    if (file.type === 'folder') {
      navigateToFolder(file.id, file.name);
      navigate(`/drive/${file.id}`);
    } else if (file.type === 'image') {
      // 图片类型使用 ImageViewer 预览
      const imageFiles = files.filter(f => f.type === 'image');
      const idx = imageFiles.findIndex(f => f.id === file.id);
      setImageViewerState({ open: true, index: idx >= 0 ? idx : 0 });
    } else {
      navigate(`/preview/${file.id}`);
    }
  };

  const handleContextMenu = (e: React.MouseEvent, file: FileItem) => {
    e.preventDefault();
    setContextMenu({ visible: true, x: e.clientX, y: e.clientY, file });
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    try {
      await createFolder(newFolderName.trim(), parentId);
      setNewFolderName('');
      setShowNewFolderDialog(false);
      fetchFiles(parentId);
    } catch (err) {
      console.error('创建文件夹失败:', err);
    }
  };

  const handleRename = async (id: number) => {
    if (!renameValue.trim()) {
      setRenamingId(null);
      return;
    }
    try {
      await renameFile(id, renameValue.trim());
      setRenamingId(null);
    } catch (err) {
      console.error('重命名失败:', err);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteFile(id);
    } catch (err) {
      console.error('删除失败:', err);
    }
  };

  const handleDownload = (file: FileItem) => {
    const link = document.createElement('a');
    link.href = `/api/files/${file.id}/download`;
    link.download = file.name;
    link.click();
  };

  const handleShare = async (file: FileItem) => {
    try {
      const share = await api.post<{ shareId: string; link: string }>('/shares', { fileId: file.id });
      const shareUrl = `${window.location.origin}${share.link}`;
      await navigator.clipboard.writeText(shareUrl);
      alert(`分享链接已复制到剪贴板！\n${shareUrl}`);
    } catch (err) {
      console.error('分享失败:', err);
      alert('分享失败: ' + (err instanceof Error ? err.message : '未知错误'));
    }
  };

  const handleMoveClick = (file: FileItem) => {
    setMoveTargetId(file.id);
    setFolderPickerOpen(true);
    setContextMenu((p) => ({ ...p, visible: false }));
  };

  const handleMoveConfirm = async (targetParentId: number | null) => {
    try {
      await moveFile(moveTargetId!, targetParentId);
      setFolderPickerOpen(false);
      fetchFiles(parentId);
    } catch (err) {
      console.error('移动失败:', err);
    }
  };

  const handleCopy = async (file: FileItem) => {
    try {
      await api.post(`/files/${file.id}/copy`);
      fetchFiles(parentId);
      setContextMenu((p) => ({ ...p, visible: false }));
    } catch (err) {
      console.error('复制失败:', err);
      alert('复制失败: ' + (err instanceof Error ? err.message : '未知错误'));
    }
  };

  const handleBatchDelete = async () => {
    if (!confirm(`确定要删除选中的 ${selectedFiles.length} 个文件吗？`)) return;
    try {
      await api.post('/files/batch-delete', { ids: selectedFiles });
      clearSelection();
      fetchFiles(parentId);
    } catch (err) {
      console.error('批量删除失败:', err);
      alert('批量删除失败: ' + (err instanceof Error ? err.message : '未知错误'));
    }
  };

  const handleBatchMove = async (targetParentId: number | null) => {
    try {
      await api.post('/files/batch-move', { ids: selectedFiles, parentId: targetParentId });
      setBatchMovePickerOpen(false);
      clearSelection();
      fetchFiles(parentId);
    } catch (err) {
      console.error('批量移动失败:', err);
      alert('批量移动失败: ' + (err instanceof Error ? err.message : '未知错误'));
    }
  };

  const uploadFile = async (file: File) => {
    const uploadId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    uploadStore.addUpload({
      id: uploadId,
      name: file.name,
      size: file.size,
      progress: 0,
      status: 'uploading',
    });

    const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB per chunk
    const useChunked = file.size > CHUNK_SIZE;

    try {
      if (useChunked) {
        // 分片上传
        const totalChunks = Math.ceil(file.size / CHUNK_SIZE);

        for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
          const start = chunkIndex * CHUNK_SIZE;
          const end = Math.min(start + CHUNK_SIZE, file.size);
          const chunk = file.slice(start, end);

          const formData = new FormData();
          formData.append('file', chunk, file.name);
          formData.append('uploadId', uploadId);
          formData.append('chunkIndex', String(chunkIndex));

          await api.upload('/files/upload-chunk', formData);

          const progress = Math.round(((chunkIndex + 1) / totalChunks) * 100);
          uploadStore.updateUpload(uploadId, { progress });
        }

        // 合并分片
        await api.post('/files/merge-chunks', {
          uploadId,
          name: file.name,
          totalChunks,
          size: file.size,
          hash: uploadId, // 简化：用 uploadId 作为临时 hash
          mimeType: file.type || 'application/octet-stream',
          parentId,
        });
      } else {
        // 小文件直接上传
        const formData = new FormData();
        formData.append('file', file, file.name);
        if (parentId !== null) {
          formData.append('parentId', String(parentId));
        }

        await api.upload('/files/upload', formData);
      }

      uploadStore.updateUpload(uploadId, { status: 'done', progress: 100 });
      fetchFiles(parentId);
    } catch (err) {
      console.error('上传失败:', err);
      uploadStore.updateUpload(uploadId, { status: 'error', error: err instanceof Error ? err.message : '上传失败' });
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList) return;
    Array.from(fileList).forEach(uploadFile);
    e.target.value = '';
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    if (dragCounter.current === 1) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) setIsDragging(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current = 0;
    setIsDragging(false);
    const fileList = e.dataTransfer.files;
    Array.from(fileList).forEach(uploadFile);
  };

  const filteredFiles = searchQuery
    ? files.filter((f) => f.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : files;

  const folders = filteredFiles.filter((f) => f.type === 'folder');
  const regularFiles = filteredFiles.filter((f) => f.type !== 'folder');
  const sortedFiles = [...folders, ...regularFiles];

  return (
    <div
      className="h-full flex flex-col"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-6 py-4 border-b shrink-0" style={{ borderColor: 'var(--color-border)' }}>
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--color-text-muted)' }} />
          <input
            type="text"
            placeholder="搜索文件..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input-field pl-10 py-2 text-sm"
          />
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {/* View toggle */}
          <div className="flex rounded-lg overflow-hidden" style={{ border: '1px solid var(--color-border)' }}>
            <button
              onClick={() => setViewMode('grid')}
              className="p-2 transition-colors"
              style={{
                background: viewMode === 'grid' ? 'rgba(56, 189, 248, 0.12)' : 'transparent',
                color: viewMode === 'grid' ? 'var(--color-accent)' : 'var(--color-text-muted)',
              }}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className="p-2 transition-colors"
              style={{
                background: viewMode === 'list' ? 'rgba(56, 189, 248, 0.12)' : 'transparent',
                color: viewMode === 'list' ? 'var(--color-accent)' : 'var(--color-text-muted)',
              }}
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          {/* Recycle Bin */}
          <button
            onClick={() => navigate('/recycle-bin')}
            className="btn-secondary flex items-center gap-2 text-sm py-2"
          >
            <Trash2 className="w-4 h-4" />
            <span className="hidden sm:inline">回收站</span>
          </button>

          {/* Upload */}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="btn-primary flex items-center gap-2 text-sm py-2"
          >
            <Upload className="w-4 h-4" />
            <span className="hidden sm:inline">上传</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={handleFileInput}
          />

          {/* New folder */}
          <button
            onClick={() => setShowNewFolderDialog(true)}
            className="btn-secondary flex items-center gap-2 text-sm py-2"
          >
            <FolderPlus className="w-4 h-4" />
            <span className="hidden sm:inline">新建文件夹</span>
          </button>
        </div>
      </div>

      {/* Breadcrumbs */}
      <div className="flex items-center gap-1 px-6 py-3 text-sm shrink-0" style={{ color: 'var(--color-text-muted)' }}>
        {breadcrumbs.map((crumb, index) => (
          <div key={crumb.id ?? 'root'} className="flex items-center gap-1">
            {index > 0 && <ChevronRight className="w-4 h-4" />}
            <button
              onClick={() => {
                navigateToFolder(crumb.id, crumb.name);
                navigate(crumb.id ? `/drive/${crumb.id}` : '/drive');
              }}
              className="hover:underline transition-colors"
              style={{
                color: index === breadcrumbs.length - 1 ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
              }}
            >
              {crumb.name}
            </button>
          </div>
        ))}
      </div>

      {/* Selection bar */}
      {selectedFiles.length > 0 && (
        <div className="flex items-center gap-3 px-6 py-2 text-sm shrink-0 animate-slide-in" style={{ background: 'rgba(56, 189, 248, 0.06)', borderBottom: '1px solid rgba(56, 189, 248, 0.15)' }}>
          <span style={{ color: 'var(--color-accent)' }}>已选择 {selectedFiles.length} 项</span>
          <button onClick={selectAll} className="text-xs" style={{ color: 'var(--color-text-muted)' }}>全选</button>
          <button onClick={clearSelection} className="text-xs" style={{ color: 'var(--color-text-muted)' }}>取消选择</button>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-2 relative">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }} />
          </div>
        ) : sortedFiles.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 gap-3" style={{ color: 'var(--color-text-muted)' }}>
            <Folder className="w-16 h-16 opacity-30" />
            <p>暂无文件</p>
            <p className="text-sm">拖拽文件到此处或点击上传按钮</p>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {sortedFiles.map((file) => (
              <div
                key={file.id}
                className={`file-item flex flex-col items-center gap-2 group ${selectedFiles.includes(file.id) ? 'selected' : ''}`}
                onClick={() => handleFileClick(file)}
                onContextMenu={(e) => handleContextMenu(e, file)}
                onDoubleClick={() => handleFileClick(file)}
              >
                <div className="relative" onClick={(e) => { e.stopPropagation(); toggleSelect(file.id); }}>
                  {file.thumbnail ? (
                    <img
                      src={file.thumbnail}
                      alt={file.name}
                      className="w-20 h-20 object-cover rounded-lg border"
                      style={{ borderColor: 'var(--color-border)' }}
                      loading="lazy"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden'); }}
                    />
                  ) : null}
                  <div className={file.thumbnail ? 'hidden' : ''}>
                    {getFileIcon(file.type)}
                  </div>
                </div>
                {renamingId === file.id ? (
                  <div className="flex items-center gap-1 w-full" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="text"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleRename(file.id); if (e.key === 'Escape') setRenamingId(null); }}
                      className="input-field text-xs py-1 px-2"
                      autoFocus
                    />
                    <button onClick={() => handleRename(file.id)} className="p-1" style={{ color: 'var(--color-success)' }}><Check className="w-3 h-3" /></button>
                    <button onClick={() => setRenamingId(null)} className="p-1" style={{ color: 'var(--color-error)' }}><X className="w-3 h-3" /></button>
                  </div>
                ) : (
                  <span className="text-xs text-center truncate w-full" style={{ color: 'var(--color-text-secondary)' }} title={file.name}>
                    {file.name}
                  </span>
                )}
                {file.type !== 'folder' && (
                  <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{formatSize(file.size)}</span>
                )}
                <button
                  onClick={(e) => { e.stopPropagation(); handleContextMenu(e, file); }}
                  className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-lg"
                  style={{ background: 'var(--color-bg-tertiary)' }}
                >
                  <MoreVertical className="w-3 h-3" style={{ color: 'var(--color-text-muted)' }} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-1">
            {/* List header */}
            <div className="grid grid-cols-12 gap-4 px-4 py-2 text-xs font-medium" style={{ color: 'var(--color-text-muted)' }}>
              <div className="col-span-6">名称</div>
              <div className="col-span-2">大小</div>
              <div className="col-span-3">修改时间</div>
              <div className="col-span-1"></div>
            </div>
            {sortedFiles.map((file) => (
              <div
                key={file.id}
                className={`grid grid-cols-12 gap-4 px-4 py-3 rounded-xl items-center cursor-pointer transition-all duration-200 ${selectedFiles.includes(file.id) ? 'selected' : ''}`}
                style={{ background: selectedFiles.includes(file.id) ? 'rgba(56, 189, 248, 0.08)' : 'transparent' }}
                onClick={() => handleFileClick(file)}
                onContextMenu={(e) => handleContextMenu(e, file)}
              >
                <div className="col-span-6 flex items-center gap-3 min-w-0">
                  {getFileIcon(file.type)}
                  {renamingId === file.id ? (
                    <div className="flex items-center gap-1 flex-1 min-w-0" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="text"
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') handleRename(file.id); if (e.key === 'Escape') setRenamingId(null); }}
                        className="input-field text-sm py-1 px-2"
                        autoFocus
                      />
                      <button onClick={() => handleRename(file.id)} style={{ color: 'var(--color-success)' }}><Check className="w-4 h-4" /></button>
                      <button onClick={() => setRenamingId(null)} style={{ color: 'var(--color-error)' }}><X className="w-4 h-4" /></button>
                    </div>
                  ) : (
                    <span className="truncate text-sm" style={{ color: 'var(--color-text-primary)' }}>{file.name}</span>
                  )}
                </div>
                <div className="col-span-2 text-sm" style={{ color: 'var(--color-text-muted)' }}>
                  {file.type === 'folder' ? '-' : formatSize(file.size)}
                </div>
                <div className="col-span-3 text-sm" style={{ color: 'var(--color-text-muted)' }}>
                  {formatDate(file.updatedAt)}
                </div>
                <div className="col-span-1 flex justify-end">
                  <button
                    onClick={(e) => { e.stopPropagation(); handleContextMenu(e, file); }}
                    className="p-1.5 rounded-lg transition-colors"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Drag overlay */}
        {isDragging && (
          <div className="absolute inset-0 z-30 flex items-center justify-center drop-zone-active rounded-2xl border-2 border-dashed" style={{ borderColor: 'var(--color-accent)', background: 'rgba(56, 189, 248, 0.05)' }}>
            <div className="flex flex-col items-center gap-3">
              <Upload className="w-12 h-12" style={{ color: 'var(--color-accent)' }} />
              <p className="text-lg font-medium" style={{ color: 'var(--color-accent)' }}>拖拽文件到此处上传</p>
            </div>
          </div>
        )}
      </div>

      {/* Batch operations bar */}
      {selectedFiles.length > 0 && (
        <div className="flex items-center gap-3 px-6 py-3 border-t shrink-0 animate-slide-in" style={{ borderColor: 'var(--color-border)', background: 'var(--color-bg-secondary)' }}>
          <span className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>
            已选择 {selectedFiles.length} 项
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={handleBatchDelete}
              className="btn-danger flex items-center gap-2 text-sm py-1.5"
            >
              <Trash2 className="w-4 h-4" />
              删除
            </button>
            <button
              onClick={() => setBatchMovePickerOpen(true)}
              className="btn-secondary flex items-center gap-2 text-sm py-1.5"
            >
              <Move className="w-4 h-4" />
              移动
            </button>
            <button
              onClick={clearSelection}
              className="btn-secondary flex items-center gap-2 text-sm py-1.5"
            >
              <X className="w-4 h-4" />
              取消
            </button>
          </div>
        </div>
      )}

      {/* Context menu */}
      {contextMenu.visible && contextMenu.file && (
        <div
          className="context-menu fixed"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.file.type !== 'folder' && (
            <button className="context-menu-item" onClick={() => { navigate(`/preview/${contextMenu.file!.id}`); setContextMenu((p) => ({ ...p, visible: false })); }}>
              <Eye className="w-4 h-4" /> 预览
            </button>
          )}
          <button className="context-menu-item" onClick={() => { handleDownload(contextMenu.file!); setContextMenu((p) => ({ ...p, visible: false })); }}>
            <Download className="w-4 h-4" /> 下载
          </button>
          <button className="context-menu-item" onClick={() => { setRenamingId(contextMenu.file!.id); setRenameValue(contextMenu.file!.name); setContextMenu((p) => ({ ...p, visible: false })); }}>
            <Edit3 className="w-4 h-4" /> 重命名
          </button>
          <button className="context-menu-item" onClick={() => { handleMoveClick(contextMenu.file!); }}>
            <Move className="w-4 h-4" /> 移动
          </button>
          <button className="context-menu-item" onClick={() => { handleCopy(contextMenu.file!); }}>
            <Copy className="w-4 h-4" /> 复制
          </button>
          <button className="context-menu-item" onClick={() => { handleShare(contextMenu.file!); setContextMenu((p) => ({ ...p, visible: false })); }}>
            <Share2 className="w-4 h-4" /> 分享
          </button>
          {contextMenu.file.type !== 'folder' && (
            <button className="context-menu-item" onClick={() => { navigate(`/versions/${contextMenu.file!.id}`); setContextMenu((p) => ({ ...p, visible: false })); }}>
              <History className="w-4 h-4" /> 版本历史
            </button>
          )}
          <div className="my-1 mx-3" style={{ borderTop: '1px solid var(--color-border)' }} />
          <button className="context-menu-item danger" onClick={() => { handleDelete(contextMenu.file!.id); setContextMenu((p) => ({ ...p, visible: false })); }}>
            <Trash2 className="w-4 h-4" /> 删除
          </button>
        </div>
      )}

      {/* New folder dialog */}
      {showNewFolderDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.5)' }} onClick={() => setShowNewFolderDialog(false)}>
          <div className="glass w-full max-w-sm p-6 animate-slide-in" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold mb-4" style={{ fontFamily: 'var(--font-heading)' }}>新建文件夹</h3>
            <input
              type="text"
              placeholder="文件夹名称"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleCreateFolder(); }}
              className="input-field mb-4"
              autoFocus
            />
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowNewFolderDialog(false)} className="btn-secondary text-sm">取消</button>
              <button onClick={handleCreateFolder} className="btn-primary text-sm">创建</button>
            </div>
          </div>
        </div>
      )}

      {/* Folder picker for single move */}
      <FolderPicker
        open={folderPickerOpen}
        onClose={() => setFolderPickerOpen(false)}
        onMove={handleMoveConfirm}
        currentFileId={moveTargetId ?? undefined}
      />

      {/* Folder picker for batch move */}
      <FolderPicker
        open={batchMovePickerOpen}
        onClose={() => setBatchMovePickerOpen(false)}
        onMove={handleBatchMove}
      />

      {/* Upload Manager */}
      <UploadManager />

      {/* Image Viewer */}
      {imageViewerState.open && (() => {
        const token = localStorage.getItem('token');
        const imageFiles = files.filter(f => f.type === 'image');
        const images = imageFiles.map(f => ({
          id: f.id,
          name: f.name,
          url: `/api/files/${f.id}/preview?token=${token}`,
          thumbnailUrl: `/api/files/${f.id}/thumbnail?size=small&token=${token}`,
        }));
        return (
          <ImageViewer
            images={images}
            currentIndex={imageViewerState.index}
            onClose={() => setImageViewerState({ open: false, index: 0 })}
            onNavigate={(i) => setImageViewerState(prev => ({ ...prev, index: i }))}
          />
        );
      })()}
    </div>
  );
}
