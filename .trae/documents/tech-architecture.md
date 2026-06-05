# Mikus Cloud Drive - 技术架构文档

## 1. 架构设计

```mermaid
graph TB
    subgraph "前端层"
        A["React + TypeScript<br/>Vite + TailwindCSS"]
        A1["Zustand 状态管理"]
        A2["React Router 路由"]
    end
    subgraph "后端层"
        B["Express + TypeScript"]
        B1["JWT 认证中间件"]
        B2["文件上传中间件<br/>multer"]
        B3["路由控制器"]
    end
    subgraph "数据层"
        C["SQLite 数据库"]
        C1["用户表"]
        C2["文件表"]
        C3["分享表"]
        C4["版本表"]
    end
    subgraph "存储层"
        D["本地文件系统<br/>uploads/"]
    end
    A -->|"HTTP/REST API"| B
    A1 --> A
    A2 --> A
    B1 --> B
    B2 --> B
    B3 --> B
    B -->|"SQL查询"| C
    B -->|"文件读写"| D
    C1 --> C
    C2 --> C
    C3 --> C
    C4 --> C
```

## 2. 技术说明
- **前端**：React@18 + TailwindCSS@3 + Vite + Zustand + React Router
- **初始化工具**：vite-init (react-express-ts 模板)
- **后端**：Express@4 + TypeScript (ESM)
- **数据库**：SQLite (better-sqlite3)
- **认证**：JWT (jsonwebtoken)
- **文件上传**：multer，支持分片上传
- **密码加密**：bcryptjs

## 3. 路由定义
| 路由 | 用途 |
|------|------|
| `/login` | 登录页面 |
| `/register` | 注册页面 |
| `/drive` | 文件管理主页 |
| `/drive/:folderId` | 文件夹内容页 |
| `/share/:shareId` | 分享访问页 |
| `/preview/:fileId` | 文件预览页 |
| `/search` | 搜索页 |
| `/storage` | 存储空间管理页 |
| `/settings` | 个人设置页 |
| `/versions/:fileId` | 文件版本历史页 |

## 4. API 定义

### 4.1 认证相关
```typescript
// POST /api/auth/register
interface RegisterRequest {
  email: string;
  password: string;
  nickname: string;
}
interface RegisterResponse {
  token: string;
  user: { id: number; email: string; nickname: string };
}

// POST /api/auth/login
interface LoginRequest {
  email: string;
  password: string;
}
interface LoginResponse {
  token: string;
  user: { id: number; email: string; nickname: string };
}

// GET /api/auth/me
interface MeResponse {
  id: number;
  email: string;
  nickname: string;
  avatar?: string;
  storageUsed: number;
  storageLimit: number;
}
```

### 4.2 文件操作
```typescript
// GET /api/files?parentId=&type=&search=&page=&limit=
interface FileListResponse {
  files: FileItem[];
  total: number;
}
interface FileItem {
  id: number;
  name: string;
  type: 'file' | 'folder';
  mimeType?: string;
  size?: number;
  parentId: number | null;
  createdAt: string;
  updatedAt: string;
  versions?: number;
}

// POST /api/files/folder
interface CreateFolderRequest {
  name: string;
  parentId: number | null;
}

// POST /api/files/upload (multipart/form-data)
// 支持分片上传字段: fileId, chunkIndex, totalChunks, file

// PUT /api/files/:id/rename
interface RenameRequest {
  name: string;
}

// PUT /api/files/:id/move
interface MoveRequest {
  parentId: number | null;
}

// DELETE /api/files/:id

// GET /api/files/:id/download

// POST /api/files/check-hash
interface CheckHashRequest {
  hash: string;
  name: string;
  size: number;
  parentId: number | null;
}
interface CheckHashResponse {
  exists: boolean;
  fileId?: number;
}
```

### 4.3 文件分享
```typescript
// POST /api/shares
interface CreateShareRequest {
  fileId: number;
  password?: string;
  expireAt?: string;
}
interface CreateShareResponse {
  shareId: string;
  link: string;
}

// GET /api/shares (我的分享列表)
interface ShareListResponse {
  shares: ShareItem[];
}

// GET /api/shares/:shareId (访问分享)
interface ShareAccessResponse {
  file: FileItem;
  needPassword: boolean;
}

// POST /api/shares/:shareId/verify
interface VerifyShareRequest {
  password: string;
}

// DELETE /api/shares/:shareId
```

### 4.4 文件版本
```typescript
// GET /api/files/:id/versions
interface VersionListResponse {
  versions: VersionItem[];
}
interface VersionItem {
  id: number;
  fileId: number;
  size: number;
  createdAt: string;
}

// POST /api/files/:id/versions/:versionId/restore
```

### 4.5 存储空间
```typescript
// GET /api/storage/stats
interface StorageStatsResponse {
  used: number;
  limit: number;
  byType: {
    images: number;
    videos: number;
    documents: number;
    others: number;
  };
}
```

### 4.6 用户设置
```typescript
// PUT /api/users/profile
interface UpdateProfileRequest {
  nickname?: string;
  avatar?: string;
}

// PUT /api/users/password
interface UpdatePasswordRequest {
  oldPassword: string;
  newPassword: string;
}
```

## 5. 服务器架构图

```mermaid
graph LR
    A["Controller<br/>路由处理"] --> B["Service<br/>业务逻辑"]
    B --> C["Repository<br/>数据访问"]
    C --> D["SQLite<br/>数据库"]
    B --> E["FileService<br/>文件操作"]
    E --> F["文件系统<br/>uploads/"]
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    "users" {
        int id PK
        string email UK
        string password_hash
        string nickname
        string avatar
        int storage_used
        int storage_limit
        datetime created_at
        datetime updated_at
    }
    "files" {
        int id PK
        string name
        string type
        string mime_type
        bigint size
        string hash
        int parent_id FK
        int user_id FK
        string storage_path
        datetime created_at
        datetime updated_at
    }
    "file_versions" {
        int id PK
        int file_id FK
        string storage_path
        bigint size
        string hash
        datetime created_at
    }
    "shares" {
        int id PK
        string share_id UK
        int file_id FK
        int user_id FK
        string password_hash
        datetime expire_at
        datetime created_at
    }
    "upload_chunks" {
        int id PK
        string upload_id
        int chunk_index
        string storage_path
        datetime created_at
    }
    "users" ||--o{ "files" : "拥有"
    "files" ||--o{ "files" : "父目录"
    "files" ||--o{ "file_versions" : "版本"
    "files" ||--o{ "shares" : "分享"
    "users" ||--o{ "shares" : "创建"
```

### 6.2 数据定义语言

```sql
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  nickname TEXT NOT NULL,
  avatar TEXT,
  storage_used INTEGER NOT NULL DEFAULT 0,
  storage_limit INTEGER NOT NULL DEFAULT 10737418240,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('file', 'folder')),
  mime_type TEXT,
  size INTEGER DEFAULT 0,
  hash TEXT,
  parent_id INTEGER,
  user_id INTEGER NOT NULL,
  storage_path TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (parent_id) REFERENCES files(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_files_user_id ON files(user_id);
CREATE INDEX idx_files_parent_id ON files(parent_id);
CREATE INDEX idx_files_hash ON files(hash);

CREATE TABLE file_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  file_id INTEGER NOT NULL,
  storage_path TEXT NOT NULL,
  size INTEGER NOT NULL,
  hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE CASCADE
);

CREATE INDEX idx_file_versions_file_id ON file_versions(file_id);

CREATE TABLE shares (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  share_id TEXT NOT NULL UNIQUE,
  file_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  password_hash TEXT,
  expire_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_shares_share_id ON shares(share_id);
CREATE INDEX idx_shares_user_id ON shares(user_id);

CREATE TABLE upload_chunks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  upload_id TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,
  storage_path TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_upload_chunks_upload_id ON upload_chunks(upload_id);
```
