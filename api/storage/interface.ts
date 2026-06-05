import { Readable } from 'stream';

export interface StorageDriverConfig {
  [key: string]: any;
}

export interface PutResult {
  path: string;
  size: number;
  hash?: string;
}

export interface StorageDriver {
  readonly type: string;
  readonly name: string;

  // 初始化驱动
  init(config: StorageDriverConfig): Promise<void>;

  // 上传文件
  put(key: string, data: Buffer | Readable, contentType?: string): Promise<PutResult>;

  // 获取文件（返回流或Buffer）
  get(key: string): Promise<Readable>;

  // 获取文件Buffer
  getBuffer(key: string): Promise<Buffer>;

  // 删除文件
  delete(key: string): Promise<void>;

  // 检查文件是否存在
  exists(key: string): Promise<boolean>;

  // 获取文件大小
  getSize(key: string): Promise<number>;

  // 获取预签名URL（用于直接下载）
  getPresignedUrl(key: string, filename?: string, expiresIn?: number): Promise<string | null>;

  // 获取存储使用量
  getUsage(): Promise<{ used: number; total: number; available: number }>;

  // 测试连接
  testConnection(): Promise<{ success: boolean; message: string }>;
}
