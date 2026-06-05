import { create } from 'zustand';

interface UploadItem {
  id: string;
  name: string;
  size: number;
  progress: number;
  status: 'pending' | 'uploading' | 'done' | 'error';
  error?: string;
}

interface UploadState {
  uploads: UploadItem[];
  isPanelOpen: boolean;
  addUpload: (item: UploadItem) => void;
  updateUpload: (id: string, data: Partial<UploadItem>) => void;
  removeUpload: (id: string) => void;
  clearCompleted: () => void;
  togglePanel: () => void;
}

export const useUploadStore = create<UploadState>((set) => ({
  uploads: [],
  isPanelOpen: false,
  addUpload: (item) => set((s) => ({ uploads: [...s.uploads, item], isPanelOpen: true })),
  updateUpload: (id, data) => set((s) => ({
    uploads: s.uploads.map((u) => (u.id === id ? { ...u, ...data } : u)),
  })),
  removeUpload: (id) => set((s) => ({ uploads: s.uploads.filter((u) => u.id !== id) })),
  clearCompleted: () => set((s) => ({ uploads: s.uploads.filter((u) => u.status !== 'done' && u.status !== 'error') })),
  togglePanel: () => set((s) => ({ isPanelOpen: !s.isPanelOpen })),
}));
