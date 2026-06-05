import { StorageDriver, StorageDriverConfig, PutResult } from './interface.js';
import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import crypto from 'crypto';

export class LocalStorageDriver implements StorageDriver {
  readonly type = 'local';
  readonly name: string;
  private basePath = 'uploads';

  constructor(name: string = '本地存储') {
    this.name = name;
  }

  async init(config: StorageDriverConfig): Promise<void> {
    this.basePath = config.basePath || 'uploads';
    const fullPath = path.resolve(process.cwd(), this.basePath);
    if (!fs.existsSync(fullPath)) {
      fs.mkdirSync(fullPath, { recursive: true });
    }
  }

  private resolvePath(key: string): string {
    return path.resolve(process.cwd(), this.basePath, key);
  }

  async put(key: string, data: Buffer | Readable, contentType?: string): Promise<PutResult> {
    const filePath = this.resolvePath(key);
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    let buffer: Buffer;
    if (Buffer.isBuffer(data)) {
      buffer = data;
    } else {
      const chunks: Buffer[] = [];
      for await (const chunk of data) {
        chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
      }
      buffer = Buffer.concat(chunks);
    }

    fs.writeFileSync(filePath, buffer);
    const hash = crypto.createHash('md5').update(buffer).digest('hex');

    return { path: key, size: buffer.length, hash };
  }

  async get(key: string): Promise<Readable> {
    const filePath = this.resolvePath(key);
    if (!fs.existsSync(filePath)) throw new Error('文件不存在');
    return fs.createReadStream(filePath);
  }

  async getBuffer(key: string): Promise<Buffer> {
    const filePath = this.resolvePath(key);
    if (!fs.existsSync(filePath)) throw new Error('文件不存在');
    return fs.readFileSync(filePath);
  }

  async delete(key: string): Promise<void> {
    const filePath = this.resolvePath(key);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  async exists(key: string): Promise<boolean> {
    return fs.existsSync(this.resolvePath(key));
  }

  async getSize(key: string): Promise<number> {
    const filePath = this.resolvePath(key);
    if (!fs.existsSync(filePath)) throw new Error('文件不存在');
    const stat = fs.statSync(filePath);
    return stat.size;
  }

  async getPresignedUrl(key: string, filename?: string, expiresIn?: number): Promise<string | null> {
    // 本地存储不支持预签名URL，使用服务端代理
    return null;
  }

  async getUsage(): Promise<{ used: number; total: number; available: number }> {
    const fullPath = path.resolve(process.cwd(), this.basePath);
    let used = 0;

    const calcDirSize = (dirPath: string) => {
      try {
        const entries = fs.readdirSync(dirPath, { withFileTypes: true });
        for (const entry of entries) {
          const fp = path.join(dirPath, entry.name);
          if (entry.isFile()) {
            try { used += fs.statSync(fp).size; } catch {}
          } else if (entry.isDirectory()) {
            calcDirSize(fp);
          }
        }
      } catch {}
    };

    if (fs.existsSync(fullPath)) calcDirSize(fullPath);

    // 获取磁盘总空间
    let total = 0;
    let available = 0;
    try {
      if (process.platform === 'win32') {
        const { execSync } = await import('child_process');
        const drive = path.parse(fullPath).root.replace('\\', '');
        const output = execSync(`wmic logicaldisk where "DeviceID='${drive}'" get Size,FreeSpace /format:list`, { encoding: 'utf-8' });
        const sizeMatch = output.match(/Size=(\d+)/);
        const freeMatch = output.match(/FreeSpace=(\d+)/);
        if (sizeMatch) total = parseInt(sizeMatch[1]);
        if (freeMatch) available = parseInt(freeMatch[1]);
      } else if (typeof fs.statfsSync === 'function') {
        const stats = fs.statfsSync(fullPath);
        total = (stats as any).blocks * (stats as any).bsize;
        available = (stats as any).bavail * (stats as any).bsize;
      }
    } catch {}

    return { used, total, available };
  }

  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      const fullPath = path.resolve(process.cwd(), this.basePath);
      fs.mkdirSync(fullPath, { recursive: true });
      const testFile = path.join(fullPath, '.test-connection');
      fs.writeFileSync(testFile, 'test');
      fs.unlinkSync(testFile);
      return { success: true, message: '本地存储连接正常' };
    } catch (error) {
      return { success: false, message: `连接失败: ${(error as Error).message}` };
    }
  }
}
