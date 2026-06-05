import { useState } from 'react';
import { User, Mail, Lock, Camera, Save, Check } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/utils/api';

export default function Settings() {
  const { user, fetchUser } = useAuthStore();
  const [nickname, setNickname] = useState(user?.nickname || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSaveNickname = async () => {
    if (!nickname.trim()) return;
    setSaving(true);
    setMessage(null);
    try {
      await api.put('/auth/profile', { nickname: nickname.trim() });
      await fetchUser();
      setMessage({ type: 'success', text: '昵称修改成功' });
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : '修改失败' });
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('avatar', file);
    try {
      await api.upload('/auth/avatar', formData);
      await fetchUser();
      setMessage({ type: 'success', text: '头像更新成功' });
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : '头像上传失败' });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: '两次输入的密码不一致' });
      return;
    }
    if (newPassword.length < 6) {
      setMessage({ type: 'error', text: '密码长度至少6位' });
      return;
    }
    setSaving(true);
    try {
      await api.put('/auth/password', { oldPassword: currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setMessage({ type: 'success', text: '密码修改成功' });
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : '密码修改失败' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="px-6 py-4 border-b" style={{ borderColor: 'var(--color-border)' }}>
        <h1 className="text-xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>个人设置</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--color-text-muted)' }}>管理您的账户信息</p>
      </div>

      <div className="max-w-2xl mx-auto px-6 py-6 space-y-6">
        {/* Message */}
        {message && (
          <div
            className="p-3 rounded-xl text-sm animate-fade-in flex items-center gap-2"
            style={{
              background: message.type === 'success' ? 'rgba(52, 211, 153, 0.1)' : 'rgba(248, 113, 113, 0.1)',
              color: message.type === 'success' ? 'var(--color-success)' : 'var(--color-error)',
              border: `1px solid ${message.type === 'success' ? 'rgba(52, 211, 153, 0.2)' : 'rgba(248, 113, 113, 0.2)'}`,
            }}
          >
            <Check className="w-4 h-4" />
            {message.text}
          </div>
        )}

        {/* Avatar */}
        <div className="glass p-6 animate-slide-in">
          <h3 className="text-lg font-semibold mb-4" style={{ fontFamily: 'var(--font-heading)' }}>头像</h3>
          <div className="flex items-center gap-6">
            <div className="relative group">
              {user?.avatar ? (
                <img src={user.avatar} alt="avatar" className="w-20 h-20 rounded-full object-cover" style={{ border: '2px solid var(--color-border)' }} />
              ) : (
                <div
                  className="w-20 h-20 rounded-full flex items-center justify-center text-2xl font-bold"
                  style={{ background: 'rgba(56, 189, 248, 0.15)', color: 'var(--color-accent)' }}
                >
                  {user?.nickname?.charAt(0)?.toUpperCase() || 'U'}
                </div>
              )}
              <label className="absolute inset-0 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer" style={{ background: 'rgba(0,0,0,0.5)' }}>
                <Camera className="w-6 h-6 text-white" />
                <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
              </label>
            </div>
            <div>
              <p className="font-medium" style={{ color: 'var(--color-text-primary)' }}>{user?.nickname || '用户'}</p>
              <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>{user?.email || ''}</p>
            </div>
          </div>
        </div>

        {/* Profile */}
        <div className="glass p-6 animate-slide-in">
          <h3 className="text-lg font-semibold mb-4" style={{ fontFamily: 'var(--font-heading)' }}>基本信息</h3>
          <div className="space-y-4">
            <div>
              <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>邮箱</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--color-text-muted)' }} />
                <input
                  type="email"
                  value={user?.email || ''}
                  className="input-field pl-11 opacity-60"
                  disabled
                />
              </div>
            </div>
            <div>
              <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>昵称</label>
              <div className="flex gap-3">
                <div className="relative flex-1">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--color-text-muted)' }} />
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    className="input-field pl-11"
                  />
                </div>
                <button
                  onClick={handleSaveNickname}
                  disabled={saving}
                  className="btn-primary flex items-center gap-2 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" /> 保存
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Password */}
        <div className="glass p-6 animate-slide-in">
          <h3 className="text-lg font-semibold mb-4" style={{ fontFamily: 'var(--font-heading)' }}>修改密码</h3>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>当前密码</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--color-text-muted)' }} />
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="input-field pl-11"
                  required
                />
              </div>
            </div>
            <div>
              <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>新密码</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--color-text-muted)' }} />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="input-field pl-11"
                  required
                  minLength={6}
                />
              </div>
            </div>
            <div>
              <label className="text-sm mb-1 block" style={{ color: 'var(--color-text-secondary)' }}>确认新密码</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--color-text-muted)' }} />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="input-field pl-11"
                  required
                  minLength={6}
                />
              </div>
            </div>
            <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2 disabled:opacity-50">
              <Save className="w-4 h-4" /> 修改密码
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
