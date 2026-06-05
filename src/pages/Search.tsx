import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Search, Filter, Folder, FileText, Image, Video, Music, FileArchive, FileCode, File } from 'lucide-react';
import { api } from '@/utils/api';
import type { FileItem } from '@/stores/fileStore';

const typeFilters = [
  { value: '', label: '全部', icon: Filter },
  { value: 'folder', label: '文件夹', icon: Folder },
  { value: 'image', label: '图片', icon: Image },
  { value: 'video', label: '视频', icon: Video },
  { value: 'audio', label: '音频', icon: Music },
  { value: 'document', label: '文档', icon: FileText },
  { value: 'archive', label: '压缩包', icon: FileArchive },
  { value: 'code', label: '代码', icon: FileCode },
];

function getFileIcon(type: string) {
  const map: Record<string, React.ReactNode> = {
    folder: <Folder className="w-8 h-8" style={{ color: 'var(--color-accent)' }} />,
    image: <Image className="w-8 h-8" style={{ color: '#a78bfa' }} />,
    video: <Video className="w-8 h-8" style={{ color: '#f472b6' }} />,
    audio: <Music className="w-8 h-8" style={{ color: '#fbbf24' }} />,
    document: <FileText className="w-8 h-8" style={{ color: 'var(--color-success)' }} />,
    pdf: <FileText className="w-8 h-8" style={{ color: 'var(--color-error)' }} />,
    archive: <FileArchive className="w-8 h-8" style={{ color: '#fb923c' }} />,
    code: <FileCode className="w-8 h-8" style={{ color: '#38bdf8' }} />,
    text: <FileText className="w-8 h-8" style={{ color: '#94a3b8' }} />,
  };
  return map[type] || <File className="w-8 h-8" style={{ color: 'var(--color-text-muted)' }} />;
}

function formatSize(bytes: number) {
  if (bytes === 0) return '-';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit',
  });
}

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [typeFilter, setTypeFilter] = useState(searchParams.get('type') || '');
  const [results, setResults] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const doSearch = useCallback(async (q: string, type: string) => {
    if (!q.trim() && !type) return;
    setLoading(true);
    setSearched(true);
    try {
      const params: Record<string, string> = {};
      if (q.trim()) params.search = q.trim();
      if (type) params.type = type;
      const data = await api.get<FileItem[]>('/files', params);
      setResults(data);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const q = searchParams.get('q') || '';
    const type = searchParams.get('type') || '';
    if (q || type) {
      setQuery(q);
      setTypeFilter(type);
      doSearch(q, type);
    }
  }, [searchParams, doSearch]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params: Record<string, string> = {};
    if (query.trim()) params.q = query.trim();
    if (typeFilter) params.type = typeFilter;
    setSearchParams(params);
  };

  const handleFileClick = (file: FileItem) => {
    if (file.type === 'folder') {
      navigate(`/drive/${file.id}`);
    } else {
      navigate(`/preview/${file.id}`);
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="px-6 py-4 border-b shrink-0" style={{ borderColor: 'var(--color-border)' }}>
        <h1 className="text-xl font-semibold mb-4" style={{ fontFamily: 'var(--font-heading)' }}>搜索文件</h1>

        {/* Search form */}
        <form onSubmit={handleSearch} className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--color-text-muted)' }} />
            <input
              type="text"
              placeholder="输入关键词搜索..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="input-field pl-10 py-2.5"
            />
          </div>
          <button type="submit" className="btn-primary px-6">搜索</button>
        </form>

        {/* Type filters */}
        <div className="flex flex-wrap gap-2 mt-3">
          {typeFilters.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              onClick={() => {
                setTypeFilter(value);
                const params: Record<string, string> = {};
                if (query.trim()) params.q = query.trim();
                if (value) params.type = value;
                setSearchParams(params);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200"
              style={{
                background: typeFilter === value ? 'rgba(56, 189, 248, 0.12)' : 'var(--color-bg-tertiary)',
                color: typeFilter === value ? 'var(--color-accent)' : 'var(--color-text-muted)',
                border: typeFilter === value ? '1px solid rgba(56, 189, 248, 0.2)' : '1px solid transparent',
              }}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }} />
          </div>
        ) : !searched ? (
          <div className="flex flex-col items-center justify-center h-48 gap-3" style={{ color: 'var(--color-text-muted)' }}>
            <Search className="w-16 h-16 opacity-30" />
            <p>输入关键词开始搜索</p>
          </div>
        ) : results.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 gap-3" style={{ color: 'var(--color-text-muted)' }}>
            <File className="w-16 h-16 opacity-30" />
            <p>未找到匹配的文件</p>
          </div>
        ) : (
          <div className="space-y-2">
            {results.map((file) => (
              <div
                key={file.id}
                onClick={() => handleFileClick(file)}
                className="flex items-center gap-4 p-4 rounded-xl cursor-pointer transition-all duration-200 glass-hover"
                style={{ background: 'var(--color-bg-secondary)', border: '1px solid var(--color-border)' }}
              >
                {file.thumbnail ? (
                  <img src={file.thumbnail} alt={file.name} className="w-12 h-12 object-cover rounded-lg shrink-0" />
                ) : (
                  getFileIcon(file.type)
                )}
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate" style={{ color: 'var(--color-text-primary)' }}>{file.name}</div>
                  <div className="flex items-center gap-3 text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}>
                    <span>{formatSize(file.size)}</span>
                    <span>{formatDate(file.updatedAt)}</span>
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
