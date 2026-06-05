import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

// 缩略图尺寸配置
export const THUMBNAIL_SIZES = {
  small: { width: 200, height: 200, quality: 70 },
  medium: { width: 400, height: 400, quality: 75 },
  large: { width: 800, height: 800, quality: 80 },
} as const;

export type ThumbnailSize = keyof typeof THUMBNAIL_SIZES;

// 支持的图片格式
const SUPPORTED_FORMATS = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/tiff',
  'image/bmp',
  'image/svg+xml',
]);

const THUMBNAILS_DIR = 'thumbnails';

interface ThumbnailResult {
  path: string;
  width: number;
  height: number;
  size: number;
  format: string;
}

function getThumbnailsBaseDir(): string {
  return path.resolve(process.cwd(), THUMBNAILS_DIR);
}

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function isImageFile(mimeType: string | null): boolean {
  if (!mimeType) return false;
  return SUPPORTED_FORMATS.has(mimeType);
}

/**
 * 为图片文件生成指定尺寸的缩略图
 */
export async function generateThumbnail(
  sourcePath: string,
  fileId: number,
  size: ThumbnailSize = 'small',
  options?: { width?: number; height?: number }
): Promise<ThumbnailResult> {
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`源文件不存在: ${sourcePath}`);
  }

  const config = THUMBNAIL_SIZES[size];
  const targetWidth = options?.width || config.width;
  const targetHeight = options?.height || config.height;
  const quality = config.quality;

  // 缩略图存储路径: thumbnails/{fileId}/{size}.webp
  const thumbDir = path.join(getThumbnailsBaseDir(), String(fileId));
  ensureDir(thumbDir);

  const thumbFilename = `${size}_${targetWidth}x${targetHeight}.webp`;
  const thumbPath = path.join(thumbDir, thumbFilename);
  const relativePath = path.join(String(fileId), thumbFilename);

  try {
    const metadata = await sharp(sourcePath).metadata();

    if (!metadata.width || !metadata.height) {
      throw new Error('无法读取图片尺寸信息');
    }

    // 计算保持宽高比的缩放尺寸
    const aspectRatio = metadata.width / metadata.height;
    let resizeWidth = targetWidth;
    let resizeHeight = targetHeight;

    if (aspectRatio > 1) {
      // 横向图片：宽度优先
      resizeHeight = Math.round(targetWidth / aspectRatio);
    } else {
      // 纵向图片：高度优先
      resizeWidth = Math.round(targetHeight * aspectRatio);
    }

    // 确保最小尺寸为1
    resizeWidth = Math.max(1, resizeWidth);
    resizeHeight = Math.max(1, resizeHeight);

    await sharp(sourcePath)
      .resize(resizeWidth, resizeHeight, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality })
      .toFile(thumbPath);

    // 获取实际输出尺寸（withoutEnlargement 可能导致输出小于计算值）
    const outputMetadata = await sharp(thumbPath).metadata();
    const actualWidth = outputMetadata.width || resizeWidth;
    const actualHeight = outputMetadata.height || resizeHeight;

    const stat = fs.statSync(thumbPath);

    return {
      path: relativePath,
      width: actualWidth,
      height: actualHeight,
      size: stat.size,
      format: 'webp',
    };
  } catch (error) {
    // 清理可能已创建的不完整文件
    if (fs.existsSync(thumbPath)) {
      try { fs.unlinkSync(thumbPath); } catch {}
    }
    throw new Error(`缩略图生成失败: ${(error as Error).message}`);
  }
}

/**
 * 为图片文件生成所有尺寸的缩略图
 */
export async function generateAllThumbnails(
  sourcePath: string,
  fileId: number
): Promise<Record<ThumbnailSize, ThumbnailResult>> {
  const results: Partial<Record<ThumbnailSize, ThumbnailResult>> = {};

  for (const size of Object.keys(THUMBNAIL_SIZES) as ThumbnailSize[]) {
    try {
      results[size] = await generateThumbnail(sourcePath, fileId, size);
    } catch (error) {
      console.error(`生成 ${size} 缩略图失败 (fileId=${fileId}):`, (error as Error).message);
    }
  }

  return results as Record<ThumbnailSize, ThumbnailResult>;
}

/**
 * 获取缩略图文件路径
 */
export function getThumbnailPath(fileId: number, size: ThumbnailSize = 'small'): string | null {
  const thumbDir = path.join(getThumbnailsBaseDir(), String(fileId));
  if (!fs.existsSync(thumbDir)) return null;

  const files = fs.readdirSync(thumbDir);
  const match = files.find(f => f.startsWith(`${size}_`));
  if (!match) return null;

  return path.join(thumbDir, match);
}

/**
 * 删除文件的所有缩略图
 */
export function deleteThumbnails(fileId: number): void {
  const thumbDir = path.join(getThumbnailsBaseDir(), String(fileId));
  if (fs.existsSync(thumbDir)) {
    // Windows 上 fs.rmSync 可能因文件锁定而静默失败
    // 使用递归删除确保彻底清理
    try {
      const entries = fs.readdirSync(thumbDir);
      for (const entry of entries) {
        const entryPath = path.join(thumbDir, entry);
        try { fs.unlinkSync(entryPath); } catch {}
      }
      try { fs.rmdirSync(thumbDir); } catch {}
    } catch {
      try { fs.rmSync(thumbDir, { recursive: true, force: true }); } catch {}
    }
  }
}

/**
 * 获取缩略图 Buffer
 */
export async function getThumbnailBuffer(fileId: number, size: ThumbnailSize = 'small'): Promise<Buffer | null> {
  const thumbPath = getThumbnailPath(fileId, size);
  if (!thumbPath) return null;
  return fs.readFileSync(thumbPath);
}

/**
 * 检查缩略图是否存在
 */
export function hasThumbnail(fileId: number, size: ThumbnailSize = 'small'): boolean {
  return getThumbnailPath(fileId, size) !== null;
}
