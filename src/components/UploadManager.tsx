import { Check, X, AlertCircle, ChevronUp, ChevronDown, Trash2 } from 'lucide-react';
import { useUploadStore } from '@/stores/uploadStore';

function formatSize(bytes: number) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export default function UploadManager() {
  const { uploads, isPanelOpen, togglePanel, clearCompleted, removeUpload } = useUploadStore();

  if (uploads.length === 0) return null;

  const activeCount = uploads.filter((u) => u.status === 'uploading' || u.status === 'pending').length;
  const doneCount = uploads.filter((u) => u.status === 'done').length;
  const errorCount = uploads.filter((u) => u.status === 'error').length;

  return (
    <div className="fixed bottom-4 right-4 z-50 w-80" style={{ fontFamily: 'var(--font-body)' }}>
      {/* Collapsed bar */}
      {!isPanelOpen && (
        <button
          onClick={togglePanel}
          className="glass w-full px-4 py-3 flex items-center justify-between animate-slide-in cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: activeCount > 0 ? 'var(--color-accent)' : 'var(--color-success)' }} />
            <span className="text-sm" style={{ color: 'var(--color-text-primary)' }}>
              {activeCount > 0 ? `${activeCount} 个文件上传中` : `${doneCount} 个上传完成`}
            </span>
            {errorCount > 0 && (
              <span className="text-xs" style={{ color: 'var(--color-error)' }}>{errorCount} 个失败</span>
            )}
          </div>
          <ChevronUp className="w-4 h-4" style={{ color: 'var(--color-text-muted)' }} />
        </button>
      )}

      {/* Expanded panel */}
      {isPanelOpen && (
        <div className="glass animate-slide-in overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: 'var(--color-border)' }}>
            <span className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>
              上传管理 ({uploads.length})
            </span>
            <div className="flex items-center gap-2">
              {doneCount > 0 && (
                <button
                  onClick={clearCompleted}
                  className="text-xs flex items-center gap-1 px-2 py-1 rounded-lg transition-colors"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  <Trash2 className="w-3 h-3" />
                  清除已完成
                </button>
              )}
              <button onClick={togglePanel} className="p-1 rounded-lg transition-colors" style={{ color: 'var(--color-text-muted)' }}>
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Upload list */}
          <div className="max-h-64 overflow-y-auto p-2 space-y-1">
            {uploads.map((upload) => (
              <div
                key={upload.id}
                className="flex items-center gap-3 px-3 py-2 rounded-lg"
                style={{ background: 'var(--color-bg-tertiary)' }}
              >
                {/* Status icon */}
                <div className="shrink-0">
                  {upload.status === 'done' && <Check className="w-4 h-4" style={{ color: 'var(--color-success)' }} />}
                  {upload.status === 'error' && <AlertCircle className="w-4 h-4" style={{ color: 'var(--color-error)' }} />}
                  {upload.status === 'uploading' && (
                    <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }} />
                  )}
                  {upload.status === 'pending' && (
                    <div className="w-4 h-4 border-2 rounded-full" style={{ borderColor: 'var(--color-bg-tertiary)', borderTopColor: 'var(--color-accent)' }} />
                  )}
                </div>

                {/* Name and progress */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs truncate" style={{ color: 'var(--color-text-primary)' }}>{upload.name}</span>
                    <span className="text-xs shrink-0 ml-2" style={{ color: 'var(--color-text-muted)' }}>
                      {upload.status === 'done' ? '完成' : upload.status === 'error' ? '失败' : `${upload.progress}%`}
                    </span>
                  </div>
                  {upload.status !== 'done' && upload.status !== 'error' && (
                    <div className="w-full h-1 rounded-full overflow-hidden" style={{ background: 'var(--color-bg-primary)' }}>
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${upload.progress}%`, background: 'var(--color-accent)' }}
                      />
                    </div>
                  )}
                  {upload.status === 'error' && upload.error && (
                    <p className="text-xs mt-0.5" style={{ color: 'var(--color-error)' }}>{upload.error}</p>
                  )}
                </div>

                {/* Remove button for done/error */}
                {(upload.status === 'done' || upload.status === 'error') && (
                  <button
                    onClick={() => removeUpload(upload.id)}
                    className="p-1 rounded transition-colors shrink-0"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
