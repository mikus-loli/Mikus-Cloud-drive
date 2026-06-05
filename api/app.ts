import express, {
  type Request,
  type Response,
  type NextFunction,
} from 'express';
import cors from 'cors';
import path from 'path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import authRoutes from './routes/auth.js';
import fileRoutes from './routes/files.js';
import shareRoutes from './routes/shares.js';
import storageRoutes from './routes/storage.js';
import adminRoutes from './routes/admin.js';
import recycleBinRoutes from './routes/recycleBin.js';
import storagePolicyRoutes from './routes/storagePolicy.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const app: express.Application = express();

app.use(cors());
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: true, limit: '100mb' }));

// 静态文件服务 - uploads 目录
const uploadsDir = path.resolve(__dirname, '../uploads');
app.use('/uploads', express.static(uploadsDir));

// API 路由
app.use('/api/auth', authRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/shares', shareRoutes);
app.use('/api/storage', storageRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/recycle-bin', recycleBinRoutes);
app.use('/api/admin/storage-policies', storagePolicyRoutes);

// 健康检查
app.use('/api/health', (req: Request, res: Response): void => {
  res.status(200).json({ success: true, message: 'ok' });
});

// 错误处理中间件
app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('Server error:', error);
  res.status(500).json({ success: false, error: '服务器内部错误' });
});

// 404 处理
app.use((req: Request, res: Response) => {
  res.status(404).json({ success: false, error: 'API 不存在' });
});

export default app;
