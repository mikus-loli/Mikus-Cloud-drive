import { create } from 'zustand';
import { api } from '@/utils/api';

export interface FileItem {
  id: number;
  name: string;
  type: 'folder' | 'image' | 'video' | 'audio' | 'document' | 'pdf' | 'archive' | 'code' | 'text' | 'other';
  size: number;
  mimeType: string;
  parentId: number | null;
  createdAt: string;
  updatedAt: string;
  thumbnail?: string;
  shared?: boolean;
}

// 将后端的 file/folder 类型映射为前端展示类型
function mapFileType(backendType: string, mimeType: string | null): FileItem['type'] {
  if (backendType === 'folder') return 'folder';
  if (!mimeType) return 'other';
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType === 'application/pdf') return 'pdf';
  if (mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('7z') || mimeType.includes('tar') || mimeType.includes('gz')) return 'archive';
  if (mimeType.includes('word') || mimeType.includes('document') || mimeType.includes('spreadsheet') || mimeType.includes('presentation') || mimeType.includes('msword') || mimeType.includes('officedocument')) return 'document';
  if (mimeType.startsWith('text/') || mimeType.includes('json') || mimeType.includes('xml') || mimeType.includes('javascript') || mimeType.includes('typescript')) return 'code';
  return 'other';
}

interface BreadcrumbItem {
  id: number | null;
  name: string;
}

interface FileState {
  files: FileItem[];
  currentFolder: number | null;
  breadcrumbs: BreadcrumbItem[];
  selectedFiles: number[];
  viewMode: 'grid' | 'list';
  loading: boolean;
  fetchFiles: (parentId: number | null) => Promise<void>;
  createFolder: (name: string, parentId: number | null) => Promise<void>;
  renameFile: (id: number, name: string) => Promise<void>;
  moveFile: (id: number, parentId: number | null) => Promise<void>;
  deleteFile: (id: number) => Promise<void>;
  navigateToFolder: (folderId: number | null, folderName: string) => void;
  toggleSelect: (id: number) => void;
  selectAll: () => void;
  clearSelection: () => void;
  setViewMode: (mode: 'grid' | 'list') => void;
}

export const useFileStore = create<FileState>((set, get) => ({
  files: [],
  currentFolder: null,
  breadcrumbs: [{ id: null, name: '我的文件' }],
  selectedFiles: [],
  viewMode: 'grid',
  loading: false,

  fetchFiles: async (parentId: number | null) => {
    set({ loading: true, currentFolder: parentId });
    try {
      const params: Record<string, string> = {};
      if (parentId !== null) {
        params.parentId = String(parentId);
      }
      const files = await api.get<FileItem[]>('/files', params);
      // 映射文件类型并设置缩略图 URL
      const token = localStorage.getItem('token');
      const filesWithThumbnails = files.map((f: any) => {
        const mappedType = mapFileType(f.type, f.mimeType);
        const thumbnail = mappedType === 'image' && f.mimeType?.startsWith('image/')
          ? `/api/files/${f.id}/thumbnail?size=small&token=${token}`
          : undefined;
        return { ...f, type: mappedType, thumbnail };
      });
      set({ files: filesWithThumbnails, loading: false });
    } catch (error) {
      set({ loading: false });
      throw error;
    }
  },

  createFolder: async (name: string, parentId: number | null) => {
    const folder = await api.post<FileItem>('/files/folder', { name, parentId });
    const { currentFolder } = get();
    if (parentId === currentFolder) {
      set((state) => ({ files: [...state.files, folder] }));
    }
  },

  renameFile: async (id: number, name: string) => {
    await api.put(`/files/${id}/rename`, { name });
    set((state) => ({
      files: state.files.map((f) => (f.id === id ? { ...f, name } : f)),
    }));
  },

  moveFile: async (id: number, parentId: number | null) => {
    await api.put(`/files/${id}/move`, { parentId });
    set((state) => ({
      files: state.files.filter((f) => f.id !== id),
    }));
  },

  deleteFile: async (id: number) => {
    await api.delete(`/files/${id}`);
    set((state) => ({
      files: state.files.filter((f) => f.id !== id),
      selectedFiles: state.selectedFiles.filter((fid) => fid !== id),
    }));
  },

  navigateToFolder: (folderId: number | null, folderName: string) => {
    const { breadcrumbs } = get();
    const existingIndex = breadcrumbs.findIndex((b) => b.id === folderId);
    if (existingIndex >= 0) {
      set({ breadcrumbs: breadcrumbs.slice(0, existingIndex + 1) });
    } else {
      set({ breadcrumbs: [...breadcrumbs, { id: folderId, name: folderName }] });
    }
    set({ currentFolder: folderId, selectedFiles: [] });
  },

  toggleSelect: (id: number) => {
    set((state) => ({
      selectedFiles: state.selectedFiles.includes(id)
        ? state.selectedFiles.filter((fid) => fid !== id)
        : [...state.selectedFiles, id],
    }));
  },

  selectAll: () => {
    const { files } = get();
    set({ selectedFiles: files.map((f) => f.id) });
  },

  clearSelection: () => {
    set({ selectedFiles: [] });
  },

  setViewMode: (mode: 'grid' | 'list') => {
    set({ viewMode: mode });
  },
}));
