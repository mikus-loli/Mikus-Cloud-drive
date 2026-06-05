import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Image, Video, Music, FileText, FileArchive, FileCode, File, HardDrive, Server, Database, Folder } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/utils/api';

function formatSize(bytes: number) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

interface StorageByType {
  type: string;
  label: string;
  size: number;
  count: number;
  color: string;
  icon: React.ReactNode;
}

interface DiskInfo {
  disk: { total: number; used: number; available: number; usagePercent: number };
  uploads: { size: number; fileCount: number; path: string };
}

export default function Storage() {
  const { user, fetchUser } = useAuthStore();
  const navigate = useNavigate();
  const [storageByType, setStorageByType] = useState<StorageByType[]>([]);
  const [diskInfo, setDiskInfo] = useState<DiskInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      await fetchUser();
      const data = await api.get<{
        used: number; limit: number;
        byType: {
          images: number; videos: number; audios: number; documents: number;
          archives: number; code: number; others: number;
          imageCount: number; videoCount: number; audioCount: number; docCount: number;
          archiveCount: number; codeCount: number; otherCount: number;
        };
      }>('/storage/stats');

      const b = data.byType;
      setStorageByType([
        { type: 'image', label: '图片', size: b.images, count: b.imageCount, color: '#a78bfa', icon: <Image className="w-5 h-5" /> },
        { type: 'video', label: '视频', size: b.videos, count: b.videoCount, color: '#f472b6', icon: <Video className="w-5 h-5" /> },
        { type: 'audio', label: '音频', size: b.audios, count: b.audioCount, color: '#fbbf24', icon: <Music className="w-5 h-5" /> },
        { type: 'document', label: '文档', size: b.documents, count: b.docCount, color: '#34d399', icon: <FileText className="w-5 h-5" /> },
        { type: 'archive', label: '压缩包', size: b.archives, count: b.archiveCount, color: '#fb923c', icon: <FileArchive className="w-5 h-5" /> },
        { type: 'code', label: '代码', size: b.code, count: b.codeCount, color: '#38bdf8', icon: <FileCode className="w-5 h-5" /> },
        { type: 'other', label: '其他', size: b.others, count: b.otherCount, color: '#94a3b8', icon: <File className="w-5 h-5" /> },
      ]);

      // 获取磁盘信息
      try {
        const disk = await api.get<DiskInfo>('/storage/disk');
        setDiskInfo(disk);
      } catch {
        // 非管理员可能无权限，忽略
      }
    } catch {
      setStorageByType([]);
    } finally {
      setLoading(false);
    }
  };

  const storageUsed = user?.storageUsed || 0;
  const storageLimit = user?.storageLimit || 1;
  const usagePercent = Math.min((storageUsed / storageLimit) * 100, 100);

  // SVG ring chart
  const radius = 90;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (usagePercent / 100) * circumference;

  // 磁盘 ring chart
  const diskRadius = 70;
  const diskCircumference = 2 * Math.PI * diskRadius;
  const diskStrokeDashoffset = diskInfo ? diskCircumference - (diskInfo.disk.usagePercent / 100) * diskCircumference : diskCircumference;

  return (
    <div className="h-full overflow-y-auto">
      <div className="px-6 py-4 border-b" style={{ borderColor: 'var(--color-border)' }}>
        <h1 className="text-xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>存储空间</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>查看您的云盘存储使用情况</p>
      </div>

      <div className="px-6 py-6">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }} />
          </div>
        ) : (
          <div className="space-y-6">
            {/* 用户配额 + 磁盘信息 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* 用户配额 Ring chart */}
              <div className="glass p-8 flex flex-col items-center justify-center animate-slide-in">
                <h3 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ fontFamily: 'var(--font-heading)', color: 'var(--color-text-secondary)' }}>
                  <HardDrive className="w-4 h-4" style={{ color: 'var(--color-accent)' }} />
                  我的存储配额
                </h3>
                <div className="relative">
                  <svg width="220" height="220" viewBox="0 0 220 220">
                    <circle cx="110" cy="110" r={radius} fill="none" stroke="var(--color-bg-tertiary)" strokeWidth="16" />
                    <circle
                      cx="110" cy="110" r={radius} fill="none"
                      stroke={usagePercent > 90 ? 'var(--color-error)' : usagePercent > 70 ? 'var(--color-warning)' : 'var(--color-accent)'}
                      strokeWidth="16" strokeLinecap="round"
                      strokeDasharray={circumference} strokeDashoffset={strokeDashoffset}
                      transform="rotate(-90 110 110)"
                      style={{ transition: 'stroke-dashoffset 1s ease' }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-bold" style={{ fontFamily: 'var(--font-heading)', color: 'var(--color-text-primary)' }}>
                      {usagePercent.toFixed(1)}%
                    </span>
                    <span className="text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}>已使用</span>
                  </div>
                </div>
                <div className="mt-6 text-center">
                  <div className="flex items-center justify-center gap-2 mb-1">
                    <HardDrive className="w-4 h-4" style={{ color: 'var(--color-accent)' }} />
                    <span className="text-lg font-semibold">{formatSize(storageUsed)}</span>
                    <span style={{ color: 'var(--color-text-muted)' }}>/ {formatSize(storageLimit)}</span>
                  </div>
                  <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
                    剩余 {formatSize(storageLimit - storageUsed)} 可用空间
                  </p>
                </div>
              </div>

              {/* 服务器磁盘信息 */}
              <div className="glass p-8 flex flex-col items-center justify-center animate-slide-in">
                <h3 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ fontFamily: 'var(--font-heading)', color: 'var(--color-text-secondary)' }}>
                  <Server className="w-4 h-4" style={{ color: '#a78bfa' }} />
                  服务器磁盘
                </h3>
                {diskInfo ? (
                  <>
                    <div className="relative">
                      <svg width="180" height="180" viewBox="0 0 180 180">
                        <circle cx="90" cy="90" r={diskRadius} fill="none" stroke="var(--color-bg-tertiary)" strokeWidth="14" />
                        <circle
                          cx="90" cy="90" r={diskRadius} fill="none"
                          stroke={diskInfo.disk.usagePercent > 90 ? 'var(--color-error)' : diskInfo.disk.usagePercent > 70 ? 'var(--color-warning)' : '#a78bfa'}
                          strokeWidth="14" strokeLinecap="round"
                          strokeDasharray={diskCircumference} strokeDashoffset={diskStrokeDashoffset}
                          transform="rotate(-90 90 90)"
                          style={{ transition: 'stroke-dashoffset 1s ease' }}
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-2xl font-bold" style={{ fontFamily: 'var(--font-heading)', color: 'var(--color-text-primary)' }}>
                          {diskInfo.disk.usagePercent.toFixed(1)}%
                        </span>
                        <span className="text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}>磁盘使用率</span>
                      </div>
                    </div>
                    <div className="mt-4 w-full space-y-2">
                      <div className="flex justify-between text-sm">
                        <span style={{ color: 'var(--color-text-muted)' }}>磁盘总容量</span>
                        <span className="font-medium">{formatSize(diskInfo.disk.total)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span style={{ color: 'var(--color-text-muted)' }}>已使用</span>
                        <span className="font-medium" style={{ color: 'var(--color-warning)' }}>{formatSize(diskInfo.disk.used)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span style={{ color: 'var(--color-text-muted)' }}>可用空间</span>
                        <span className="font-medium" style={{ color: 'var(--color-success)' }}>{formatSize(diskInfo.disk.available)}</span>
                      </div>
                      <div className="my-2 border-t" style={{ borderColor: 'var(--color-border)' }} />
                      <div className="flex justify-between text-sm">
                        <span style={{ color: 'var(--color-text-muted)' }}>上传目录占用</span>
                        <span className="font-medium" style={{ color: 'var(--color-accent)' }}>{formatSize(diskInfo.uploads.size)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span style={{ color: 'var(--color-text-muted)' }}>物理文件数</span>
                        <span className="font-medium">{diskInfo.uploads.fileCount}</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-3 py-8" style={{ color: 'var(--color-text-muted)' }}>
                    <Server className="w-12 h-12 opacity-30" />
                    <p className="text-sm">磁盘信息不可用</p>
                  </div>
                )}
              </div>
            </div>

            {/* 按类型统计 */}
            <div className="glass p-6 animate-slide-in">
              <h3 className="text-lg font-semibold mb-4" style={{ fontFamily: 'var(--font-heading)' }}>按类型统计</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {storageByType.map((item) => {
                  const percent = storageUsed > 0 ? (item.size / storageUsed) * 100 : 0;
                  return (
                    <button
                      key={item.type}
                      onClick={() => navigate(`/search?type=${item.type}`)}
                      className="w-full flex items-center gap-3 p-3 rounded-xl transition-all duration-200 hover:bg-white/5 text-left"
                    >
                      <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${item.color}20`, color: item.color }}>
                        {item.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>{item.label}</span>
                          <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                            {formatSize(item.size)} · {item.count} 个文件
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--color-bg-tertiary)' }}>
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${percent}%`, background: item.color }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 存储详情卡片 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="glass-sm p-4 animate-slide-in text-center">
                <Database className="w-6 h-6 mx-auto mb-2" style={{ color: 'var(--color-accent)' }} />
                <div className="text-lg font-bold" style={{ fontFamily: 'var(--font-heading)' }}>{formatSize(storageUsed)}</div>
                <div className="text-xs" style={{ color: 'var(--color-text-muted)' }}>已使用</div>
              </div>
              <div className="glass-sm p-4 animate-slide-in text-center">
                <HardDrive className="w-6 h-6 mx-auto mb-2" style={{ color: 'var(--color-success)' }} />
                <div className="text-lg font-bold" style={{ fontFamily: 'var(--font-heading)' }}>{formatSize(storageLimit - storageUsed)}</div>
                <div className="text-xs" style={{ color: 'var(--color-text-muted)' }}>剩余配额</div>
              </div>
              <div className="glass-sm p-4 animate-slide-in text-center">
                <Folder className="w-6 h-6 mx-auto mb-2" style={{ color: '#fbbf24' }} />
                <div className="text-lg font-bold" style={{ fontFamily: 'var(--font-heading)' }}>{storageByType.reduce((s, t) => s + t.count, 0)}</div>
                <div className="text-xs" style={{ color: 'var(--color-text-muted)' }}>文件总数</div>
              </div>
              <div className="glass-sm p-4 animate-slide-in text-center">
                <File className="w-6 h-6 mx-auto mb-2" style={{ color: '#a78bfa' }} />
                <div className="text-lg font-bold" style={{ fontFamily: 'var(--font-heading)' }}>{storageByType.filter(t => t.size > 0).length}</div>
                <div className="text-xs" style={{ color: 'var(--color-text-muted)' }}>文件类型</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
