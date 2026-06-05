import { useState, useEffect, useCallback, useRef } from 'react';
import {
  X, ZoomIn, ZoomOut, RotateCw, RotateCcw,
  ChevronLeft, ChevronRight, Maximize2, Minimize2,
  Download, Info, Loader2,
} from 'lucide-react';

interface ImageItem {
  id: number;
  name: string;
  url: string;
  thumbnailUrl?: string;
}

interface ImageViewerProps {
  images: ImageItem[];
  currentIndex: number;
  onClose: () => void;
  onNavigate?: (index: number) => void;
}

/**
 * 从预览 URL 构建缩略图 URL
 * 例如: /api/files/123/preview?token=xxx → /api/files/123/thumbnail?size=small&token=xxx
 */
function buildThumbnailUrl(previewUrl: string): string {
  try {
    const url = new URL(previewUrl, window.location.origin);
    const token = url.searchParams.get('token');
    const fileId = url.pathname.match(/\/files\/(\d+)\//)?.[1];
    if (fileId) {
      const params = new URLSearchParams();
      params.set('size', 'small');
      if (token) params.set('token', token);
      return `/api/files/${fileId}/thumbnail?${params.toString()}`;
    }
  } catch {
    // fallback: 简单替换
  }
  return previewUrl;
}

export default function ImageViewer({ images, currentIndex, onClose, onNavigate }: ImageViewerProps) {
  const [index, setIndex] = useState(currentIndex);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [dragState, setDragState] = useState<{ isDragging: boolean; startX: number; startY: number; offsetX: number; offsetY: number }>({
    isDragging: false, startX: 0, startY: 0, offsetX: 0, offsetY: 0,
  });
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const touchRef = useRef<{ startDist: number; startZoom: number; startX: number; startY: number; startTime: number } | null>(null);

  const currentImage = images[index];

  // 重置状态当切换图片时
  useEffect(() => {
    setZoom(1);
    setRotation(0);
    setPosition({ x: 0, y: 0 });
    setLoading(true);
    setError(false);
  }, [index]);

  // 键盘事件
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    switch (e.key) {
      case 'Escape':
        onClose();
        break;
      case 'ArrowLeft':
        navigatePrev();
        break;
      case 'ArrowRight':
        navigateNext();
        break;
      case '+':
      case '=':
        handleZoomIn();
        break;
      case '-':
        handleZoomOut();
        break;
      case 'r':
        setRotation(prev => prev + 90);
        break;
      case 'R':
        setRotation(prev => prev - 90);
        break;
      case '0':
        setZoom(1);
        setPosition({ x: 0, y: 0 });
        break;
      case 'f':
        toggleFullscreen();
        break;
    }
  }, [index, images.length, onClose]);

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // 阻止背景滚动
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  function navigatePrev() {
    if (index > 0) {
      const newIndex = index - 1;
      setIndex(newIndex);
      onNavigate?.(newIndex);
    }
  }

  function navigateNext() {
    if (index < images.length - 1) {
      const newIndex = index + 1;
      setIndex(newIndex);
      onNavigate?.(newIndex);
    }
  }

  function handleZoomIn() {
    setZoom(prev => Math.min(prev + 0.25, 5));
  }

  function handleZoomOut() {
    setZoom(prev => Math.max(prev - 0.25, 0.1));
  }

  function handleWheel(e: React.WheelEvent) {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      if (e.deltaY < 0) {
        handleZoomIn();
      } else {
        handleZoomOut();
      }
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  }

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  // 拖拽平移
  function handleMouseDown(e: React.MouseEvent) {
    if (zoom <= 1) return;
    setDragState({
      isDragging: true,
      startX: e.clientX - position.x,
      startY: e.clientY - position.y,
      offsetX: position.x,
      offsetY: position.y,
    });
  }

  function handleMouseMove(e: React.MouseEvent) {
    if (!dragState.isDragging) return;
    setPosition({
      x: e.clientX - dragState.startX,
      y: e.clientY - dragState.startY,
    });
  }

  function handleMouseUp() {
    setDragState(prev => ({ ...prev, isDragging: false }));
  }

  // 双击切换缩放
  function handleDoubleClick() {
    if (zoom > 1) {
      setZoom(1);
      setPosition({ x: 0, y: 0 });
    } else {
      setZoom(2);
    }
  }

  // 触摸手势支持
  function getTouchDistance(touches: React.TouchList): number {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function handleTouchStart(e: React.TouchEvent) {
    if (e.touches.length === 2) {
      // 双指 - 缩放
      e.preventDefault();
      touchRef.current = {
        startDist: getTouchDistance(e.touches),
        startZoom: zoom,
        startX: 0,
        startY: 0,
        startTime: 0,
      };
    } else if (e.touches.length === 1) {
      touchRef.current = {
        startDist: 0,
        startZoom: zoom,
        startX: e.touches[0].clientX,
        startY: e.touches[0].clientY,
        startTime: Date.now(),
      };
    }
  }

  function handleTouchMove(e: React.TouchEvent) {
    if (e.touches.length === 2 && touchRef.current) {
      // 双指缩放
      e.preventDefault();
      const dist = getTouchDistance(e.touches);
      const scale = dist / touchRef.current.startDist;
      const newZoom = Math.min(Math.max(touchRef.current.startZoom * scale, 0.1), 5);
      setZoom(newZoom);
    } else if (e.touches.length === 1 && zoom > 1 && touchRef.current) {
      // 单指拖拽（缩放状态下）
      const dx = e.touches[0].clientX - touchRef.current.startX;
      const dy = e.touches[0].clientY - touchRef.current.startY;
      setPosition(prev => ({ x: prev.x + dx, y: prev.y + dy }));
      touchRef.current.startX = e.touches[0].clientX;
      touchRef.current.startY = e.touches[0].clientY;
    }
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (e.touches.length === 0 && touchRef.current) {
      const elapsed = Date.now() - touchRef.current.startTime;
      // 快速滑动切换图片（未缩放状态下）
      if (zoom <= 1 && elapsed < 300) {
        const endX = e.changedTouches[0].clientX;
        const diff = endX - touchRef.current.startX;
        if (Math.abs(diff) > 50) {
          if (diff < 0) navigateNext();
          else navigatePrev();
        }
      }
      touchRef.current = null;
    }
  }

  // 下载
  function handleDownload() {
    const link = document.createElement('a');
    // 从预览URL构建下载URL
    try {
      const url = new URL(currentImage.url, window.location.origin);
      const token = url.searchParams.get('token');
      const fileId = url.pathname.match(/\/files\/(\d+)\//)?.[1];
      if (fileId) {
        const params = new URLSearchParams();
        if (token) params.set('token', token);
        link.href = `/api/files/${fileId}/download?${params.toString()}`;
      } else {
        link.href = currentImage.url;
      }
    } catch {
      link.href = currentImage.url;
    }
    link.download = currentImage.name;
    link.click();
  }

  // 构建图片变换样式：缩放时支持拖拽平移
  const imageTransform = [
    zoom !== 1 ? `translate(${position.x}px, ${position.y}px)` : '',
    zoom !== 1 ? `scale(${zoom})` : '',
    rotation !== 0 ? `rotate(${rotation}deg)` : '',
  ].filter(Boolean).join(' ') || undefined;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 flex flex-col"
      style={{ background: 'rgba(0,0,0,0.92)' }}
      onWheel={handleWheel}
    >
      {/* 顶部工具栏 */}
      <div
        className="flex items-center justify-between px-4 py-2 shrink-0"
        style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-white text-sm font-medium truncate max-w-[300px]">
            {currentImage.name}
          </span>
          <span className="text-white/50 text-xs">
            {index + 1} / {images.length}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {/* 缩放控制 */}
          <button onClick={handleZoomOut} className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors" title="缩小 (-)">
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-white/70 text-xs w-12 text-center">{Math.round(zoom * 100)}%</span>
          <button onClick={handleZoomIn} className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors" title="放大 (+)">
            <ZoomIn className="w-4 h-4" />
          </button>

          <div className="w-px h-5 bg-white/20 mx-1" />

          {/* 旋转控制 */}
          <button onClick={() => setRotation(prev => prev - 90)} className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors" title="逆时针旋转 (Shift+R)">
            <RotateCcw className="w-4 h-4" />
          </button>
          <button onClick={() => setRotation(prev => prev + 90)} className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors" title="顺时针旋转 (R)">
            <RotateCw className="w-4 h-4" />
          </button>

          <div className="w-px h-5 bg-white/20 mx-1" />

          {/* 全屏 */}
          <button onClick={toggleFullscreen} className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors" title="全屏 (F)">
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* 信息 */}
          <button onClick={() => setShowInfo(!showInfo)} className={`p-2 rounded-lg transition-colors ${showInfo ? 'text-white bg-white/20' : 'text-white/70 hover:text-white hover:bg-white/10'}`} title="图片信息">
            <Info className="w-4 h-4" />
          </button>

          {/* 下载 */}
          <button onClick={handleDownload} className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors" title="下载">
            <Download className="w-4 h-4" />
          </button>

          <div className="w-px h-5 bg-white/20 mx-1" />

          {/* 关闭 */}
          <button onClick={onClose} className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors" title="关闭 (Esc)">
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* 图片区域 */}
      <div
        className="flex-1 flex items-center justify-center relative overflow-hidden cursor-grab active:cursor-grabbing select-none"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onDoubleClick={handleDoubleClick}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* 加载指示器 */}
        {loading && !error && (
          <div className="absolute inset-0 flex items-center justify-center z-10">
            <Loader2 className="w-10 h-10 text-white/50 animate-spin" />
          </div>
        )}

        {/* 错误提示 */}
        {error && (
          <div className="flex flex-col items-center gap-3 text-white/60">
            <X className="w-12 h-12" />
            <p>图片加载失败</p>
            <button
              onClick={() => { setError(false); setLoading(true); }}
              className="text-sm px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
            >
              重试
            </button>
          </div>
        )}

        {/* 图片 - 渐进式加载：先显示缩略图，再加载原图 */}
        {!error && (
          <>
            {/* 缩略图占位（原图加载时显示） */}
            {loading && (currentImage.thumbnailUrl || buildThumbnailUrl(currentImage.url) !== currentImage.url) && (
              <img
                src={currentImage.thumbnailUrl || buildThumbnailUrl(currentImage.url)}
                alt=""
                className="absolute inset-0 w-full h-full object-contain"
                style={{
                  opacity: 0.3,
                  filter: 'blur(8px)',
                }}
                draggable={false}
              />
            )}
            {/* 原图 - 使用 object-contain 自适应容器，缩放通过 transform 实现 */}
            <img
              ref={imageRef}
              src={currentImage.url}
              alt={currentImage.name}
              className="max-w-full max-h-full object-contain"
              style={{
                transform: imageTransform,
                transformOrigin: 'center center',
                opacity: loading ? 0 : 1,
                transition: loading ? 'none' : 'transform 0.15s ease-out, opacity 0.3s ease',
              }}
              onLoad={() => setLoading(false)}
              onError={() => { setLoading(false); setError(true); }}
              draggable={false}
            />
          </>
        )}

        {/* 左箭头 */}
        {index > 0 && (
          <button
            onClick={navigatePrev}
            className="absolute left-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-black/40 text-white/80 hover:bg-black/60 hover:text-white transition-all"
            title="上一张 (←)"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        {/* 右箭头 */}
        {index < images.length - 1 && (
          <button
            onClick={navigateNext}
            className="absolute right-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-black/40 text-white/80 hover:bg-black/60 hover:text-white transition-all"
            title="下一张 (→)"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      {/* 底部缩略图导航 */}
      {images.length > 1 && (
        <div
          className="shrink-0 py-2 px-4 flex items-center justify-center gap-2 overflow-x-auto"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)' }}
        >
          {images.map((img, i) => (
            <button
              key={img.id}
              onClick={() => { setIndex(i); onNavigate?.(i); }}
              className={`shrink-0 w-12 h-12 rounded-md overflow-hidden border-2 transition-all ${
                i === index ? 'border-blue-400 scale-110' : 'border-transparent opacity-60 hover:opacity-90'
              }`}
            >
              <img
                src={img.thumbnailUrl || buildThumbnailUrl(img.url)}
                alt={img.name}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </button>
          ))}
        </div>
      )}

      {/* 图片信息面板 */}
      {showInfo && (
        <div
          className="absolute right-0 top-12 bottom-0 w-72 p-4 overflow-y-auto"
          style={{ background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(12px)' }}
        >
          <h3 className="text-white font-semibold mb-3 text-sm">图片信息</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-white/50">文件名</span>
              <span className="text-white/90 truncate ml-2 max-w-[160px]">{currentImage.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/50">缩放</span>
              <span className="text-white/90">{Math.round(zoom * 100)}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/50">旋转</span>
              <span className="text-white/90">{rotation}°</span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/50">序号</span>
              <span className="text-white/90">{index + 1} / {images.length}</span>
            </div>
          </div>

          <h4 className="text-white font-semibold mt-5 mb-2 text-sm">快捷键</h4>
          <div className="space-y-1.5 text-xs">
            {[
              ['←/→', '切换图片'],
              ['+/-', '缩放'],
              ['R/Shift+R', '旋转'],
              ['0', '重置视图'],
              ['F', '全屏'],
              ['双击', '切换2x缩放'],
              ['Ctrl+滚轮', '缩放'],
              ['Esc', '关闭'],
            ].map(([key, desc]) => (
              <div key={key} className="flex justify-between">
                <span className="text-white/50">{desc}</span>
                <kbd className="text-white/70 bg-white/10 px-1.5 py-0.5 rounded text-xs">{key}</kbd>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
