import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { HardDrive, Share2, PieChart, Search, Settings, LogOut, Cloud, Shield, Trash2, Sun, Moon, Database } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useState, useEffect } from 'react';

const getNavItems = (isAdmin: boolean) => {
  const items = [
    { to: '/drive', icon: HardDrive, label: '我的文件' },
    { to: '/shares', icon: Share2, label: '分享管理' },
    { to: '/storage', icon: PieChart, label: '存储空间' },
    { to: '/recycle-bin', icon: Trash2, label: '回收站' },
    { to: '/search', icon: Search, label: '搜索' },
    { to: '/settings', icon: Settings, label: '个人设置' },
  ];
  if (isAdmin) {
    items.splice(2, 0, { to: '/admin/storage', icon: Shield, label: '存储管理' });
    items.splice(3, 0, { to: '/admin/storage-policies', icon: Database, label: '存储策略' });
  }
  return items;
};

export default function Layout() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';
  const navItems = getNavItems(isAdmin);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('theme') as 'light' | 'dark') || 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const storagePercent = user
    ? Math.min((user.storageUsed / user.storageLimit) * 100, 100)
    : 0;

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--color-bg-primary)' }}>
      {/* Sidebar */}
      <aside className="hidden md:flex flex-col w-64 shrink-0 border-r" style={{ background: 'var(--color-bg-secondary)', borderColor: 'var(--color-border)' }}>
        {/* Logo */}
        <div className="flex items-center gap-3 px-6 h-16 shrink-0">
          <Cloud className="w-7 h-7" style={{ color: 'var(--color-accent)' }} />
          <span className="text-xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>
            Mikus Cloud
          </span>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'text-white'
                    : ''
                }`
              }
              style={({ isActive }) => ({
                background: isActive ? 'rgba(56, 189, 248, 0.12)' : 'transparent',
                color: isActive ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                border: isActive ? '1px solid rgba(56, 189, 248, 0.2)' : '1px solid transparent',
              })}
            >
              <Icon className="w-5 h-5" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Storage usage */}
        <div className="px-5 py-4 border-t" style={{ borderColor: 'var(--color-border)' }}>
          <div className="text-xs mb-2" style={{ color: 'var(--color-text-muted)' }}>存储用量</div>
          <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: 'var(--color-bg-tertiary)' }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${storagePercent}%`,
                background: storagePercent > 90
                  ? 'var(--color-error)'
                  : storagePercent > 70
                    ? 'var(--color-warning)'
                    : 'var(--color-accent)',
              }}
            />
          </div>
          <div className="text-xs mt-2" style={{ color: 'var(--color-text-muted)' }}>
            {user ? `${formatSize(user.storageUsed)} / ${formatSize(user.storageLimit)}` : '加载中...'}
          </div>
        </div>

        {/* Theme toggle */}
        <div className="px-5 py-3 border-t flex items-center justify-between" style={{ borderColor: 'var(--color-border)' }}>
          <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            {theme === 'dark' ? '深色模式' : '浅色模式'}
          </span>
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg transition-all duration-300"
            style={{ color: 'var(--color-text-muted)', background: 'var(--color-bg-tertiary)' }}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        {/* User info & logout */}
        <div className="px-4 py-3 border-t flex items-center gap-3" style={{ borderColor: 'var(--color-border)' }}>
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold"
            style={{ background: 'rgba(56, 189, 248, 0.15)', color: 'var(--color-accent)' }}
          >
            {user?.nickname?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm truncate" style={{ color: 'var(--color-text-primary)' }}>
              {user?.nickname || '用户'}
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="p-1.5 rounded-lg transition-colors duration-200"
            style={{ color: 'var(--color-text-muted)' }}
            onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--color-error)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--color-text-muted)'; }}
            title="退出登录"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Mobile header */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-40 h-14 flex items-center px-4 border-b" style={{ background: 'var(--color-bg-secondary)', borderColor: 'var(--color-border)' }}>
        <Cloud className="w-6 h-6 mr-2" style={{ color: 'var(--color-accent)' }} />
        <span className="text-lg font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>Mikus Cloud</span>
      </div>

      {/* Mobile bottom nav */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around h-16 border-t" style={{ background: 'var(--color-bg-secondary)', borderColor: 'var(--color-border)' }}>
        {navItems.slice(0, 4).map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={() =>
              `flex flex-col items-center gap-1 px-3 py-1.5 rounded-lg text-xs transition-colors`
            }
            style={({ isActive }) => ({
              color: isActive ? 'var(--color-accent)' : 'var(--color-text-muted)',
            })}
          >
            <Icon className="w-5 h-5" />
            <span>{label}</span>
          </NavLink>
        ))}
        <button
          onClick={handleLogout}
          className="flex flex-col items-center gap-1 px-3 py-1.5 rounded-lg text-xs"
          style={{ color: 'var(--color-text-muted)' }}
        >
          <LogOut className="w-5 h-5" />
          <span>退出</span>
        </button>
      </div>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto pt-14 md:pt-0 pb-16 md:pb-0">
        <Outlet />
      </main>
    </div>
  );
}
