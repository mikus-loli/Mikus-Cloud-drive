import { StorageDriver, StorageDriverConfig, PutResult } from './interface.js';
import { Readable } from 'stream';

// @ts-ignore - optional dependency
type S3ClientType = import('@aws-sdk/client-s3').S3Client;

export class S3StorageDriver implements StorageDriver {
  readonly type = 's3';
  readonly name: string;
  private config: StorageDriverConfig = {};
  private client: any = null;

  constructor(name: string = 'S3存储') {
    this.name = name;
  }

  async init(config: StorageDriverConfig): Promise<void> {
    this.config = config;
    // Lazy load @aws-sdk/client-s3
    try {
      // @ts-ignore - optional dependency
      const { S3Client } = await import('@aws-sdk/client-s3');
      this.client = new S3Client({
        region: config.region || 'us-east-1',
        endpoint: config.endpoint || undefined,
        credentials: {
          accessKeyId: config.accessKeyId || '',
          secretAccessKey: config.secretAccessKey || '',
        },
        forcePathStyle: config.forcePathStyle !== false,
      });
    } catch {
      // @aws-sdk/client-s3 not installed, will use mock
      console.warn('@aws-sdk/client-s3 not installed, S3 storage will not work');
    }
  }

  private getBucket(): string {
    return this.config.bucket || 'cloud-drive';
  }

  async put(key: string, data: Buffer | Readable, contentType?: string): Promise<PutResult> {
    if (!this.client) throw new Error('S3客户端未初始化，请安装 @aws-sdk/client-s3');

    // @ts-ignore - optional dependency
    const { PutObjectCommand } = await import('@aws-sdk/client-s3');
    let body: Buffer | Readable | string;

    if (Buffer.isBuffer(data)) {
      body = data;
    } else {
      const chunks: Buffer[] = [];
      for await (const chunk of data) {
        chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
      }
      body = Buffer.concat(chunks);
    }

    await this.client.send(new PutObjectCommand({
      Bucket: this.getBucket(),
      Key: key,
      Body: body,
      ContentType: contentType,
    }));

    return { path: key, size: Buffer.isBuffer(body) ? body.length : 0 };
  }

  async get(key: string): Promise<Readable> {
    if (!this.client) throw new Error('S3客户端未初始化');

    // @ts-ignore - optional dependency
    const { GetObjectCommand } = await import('@aws-sdk/client-s3');
    const response = await this.client.send(new GetObjectCommand({
      Bucket: this.getBucket(),
      Key: key,
    }));

    if (!response.Body) throw new Error('文件不存在');
    return response.Body as Readable;
  }

  async getBuffer(key: string): Promise<Buffer> {
    const stream = await this.get(key);
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    }
    return Buffer.concat(chunks);
  }

  async delete(key: string): Promise<void> {
    if (!this.client) throw new Error('S3客户端未初始化');

    // @ts-ignore - optional dependency
    const { DeleteObjectCommand } = await import('@aws-sdk/client-s3');
    await this.client.send(new DeleteObjectCommand({
      Bucket: this.getBucket(),
      Key: key,
    }));
  }

  async exists(key: string): Promise<boolean> {
    try {
      await this.getSize(key);
      return true;
    } catch {
      return false;
    }
  }

  async getSize(key: string): Promise<number> {
    if (!this.client) throw new Error('S3客户端未初始化');

    // @ts-ignore - optional dependency
    const { HeadObjectCommand } = await import('@aws-sdk/client-s3');
    const response = await this.client.send(new HeadObjectCommand({
      Bucket: this.getBucket(),
      Key: key,
    }));
    return response.ContentLength || 0;
  }

  async getPresignedUrl(key: string, filename?: string, expiresIn: number = 3600): Promise<string | null> {
    try {
      if (!this.client) return null;
      // @ts-ignore - optional dependency
      const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
      // @ts-ignore - optional dependency
      const { GetObjectCommand } = await import('@aws-sdk/client-s3');

      const command = new GetObjectCommand({
        Bucket: this.getBucket(),
        Key: key,
        ResponseContentDisposition: filename ? `attachment; filename="${filename}"` : undefined,
      });

      return await getSignedUrl(this.client, command, { expiresIn });
    } catch {
      return null;
    }
  }

  async getUsage(): Promise<{ used: number; total: number; available: number }> {
    // S3 doesn't have a simple usage API, return 0s
    return { used: 0, total: 0, available: 0 };
  }

  async testConnection(): Promise<{ success: boolean; message: string }> {
    if (!this.client) {
      return { success: false, message: '@aws-sdk/client-s3 未安装' };
    }
    try {
      // @ts-ignore - optional dependency
      const { HeadBucketCommand } = await import('@aws-sdk/client-s3');
      await this.client.send(new HeadBucketCommand({ Bucket: this.getBucket() }));
      return { success: true, message: 'S3存储连接正常' };
    } catch (error) {
      return { success: false, message: `连接失败: ${(error as Error).message}` };
    }
  }
}
