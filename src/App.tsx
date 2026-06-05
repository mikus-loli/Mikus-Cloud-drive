import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import Layout from '@/components/Layout';
import ProtectedRoute from '@/components/ProtectedRoute';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import Drive from '@/pages/Drive';
import SharePage from '@/pages/SharePage';
import ShareAccess from '@/pages/ShareAccess';
import Preview from '@/pages/Preview';
import Storage from '@/pages/Storage';
import Search from '@/pages/Search';
import Settings from '@/pages/Settings';
import AdminStorage from '@/pages/AdminStorage';
import StoragePolicy from '@/pages/StoragePolicy';
import FileVersions from '@/pages/FileVersions';
import RecycleBin from '@/pages/RecycleBin';
import { useAuthStore } from '@/stores/authStore';

function AppRoutes() {
  const { fetchUser, isAuthenticated } = useAuthStore();

  useEffect(() => {
    if (isAuthenticated) {
      fetchUser();
    }
  }, []);

  return (
    <Routes>
      {/* Public routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/share/:shareId" element={<ShareAccess />} />

      {/* Protected routes with layout */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/drive" replace />} />
        <Route path="drive" element={<Drive />} />
        <Route path="drive/:folderId" element={<Drive />} />
        <Route path="shares" element={<SharePage />} />
        <Route path="preview/:fileId" element={<Preview />} />
        <Route path="search" element={<Search />} />
        <Route path="storage" element={<Storage />} />
        <Route path="settings" element={<Settings />} />
        <Route path="admin/storage" element={<AdminStorage />} />
        <Route path="admin/storage-policies" element={<StoragePolicy />} />
        <Route path="versions/:fileId" element={<FileVersions />} />
        <Route path="recycle-bin" element={<RecycleBin />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/drive" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <Router>
      <AppRoutes />
    </Router>
  );
}
