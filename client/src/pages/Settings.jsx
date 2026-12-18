import { useState, useEffect } from 'react';
import { ShieldCheck, Save, KeyRound, Server, Sun, Moon, Palette } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { authService } from '../services/authService';
import { dashboardService } from '../services/dashboardService';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import FormField, { inputBaseClasses } from '../components/common/FormField';
import { formatDate } from '../utils/formatters';

export default function Settings() {
  const { user, updateUser } = useAuth();
  const { theme, setTheme } = useTheme();

  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    jobTitle: user?.jobTitle || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [pwError, setPwError] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const [apiHealth, setApiHealth] = useState(null);

  useEffect(() => {
    setProfileForm({
      name: user?.name || '',
      jobTitle: user?.jobTitle || '',
    });
  }, [user]);

  useEffect(() => {
    dashboardService
      .getHealth()
      .then((data) => setApiHealth(data))
      .catch(() => setApiHealth(null));
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!profileForm.name.trim() || profileForm.name.trim().length < 2) {
      toast.error('Full name must be at least 2 characters.');
      return;
    }

    setSavingProfile(true);
    try {
      const updated = await authService.updateProfile({
        name: profileForm.name.trim(),
        jobTitle: profileForm.jobTitle.trim(),
      });
      updateUser(updated);
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwError('');

    if (!pwForm.currentPassword) {
      setPwError('Please enter your current password.');
      return;
    }
    if (pwForm.newPassword.length < 8 || !/(?=.*[A-Za-z])(?=.*\d)/.test(pwForm.newPassword)) {
      setPwError('New password must be at least 8 characters with a letter and a number.');
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmNewPassword) {
      setPwError('New passwords do not match.');
      return;
    }

    setSavingPw(true);
    try {
      await authService.changePassword({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      toast.success('Password updated successfully.');
      setPwForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
    } catch (err) {
      setPwError(err.message);
      toast.error(err.message);
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Settings"
        subtitle="Manage your profile details, security credentials, and workspace status."
      />

      {/* Account Overview */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar name={user?.name} size="lg" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">{user?.name}</h2>
                <Badge value={user?.role}>{user?.role}</Badge>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">{user?.email}</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Member since {formatDate(user?.createdAt)}
              </p>
            </div>
          </div>

          {apiHealth && (
            <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              <Server className="w-4 h-4 text-emerald-600" />
              <div>
                <p className="font-semibold leading-tight">API Connected</p>
                <p className="text-[11px] text-emerald-700">MongoDB: {apiHealth.database}</p>
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Appearance / Theme Preference */}
      <Card>
        <div className="flex items-center gap-2 mb-4">
          <Palette className="w-4 h-4 text-[#1A73E8]" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Appearance</h2>
            <p className="text-xs text-slate-500">Choose how SprintDesk looks across your workspace</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`flex items-center gap-3.5 p-4 rounded-xl border text-left transition-all ${
              theme === 'light'
                ? 'border-[#1A73E8] bg-[#E8F0FE] ring-2 ring-[#1A73E8]/20'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
              <Sun className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Light Mode</p>
              <p className="text-xs text-slate-500 mt-0.5">Clean white surfaces on soft slate</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`flex items-center gap-3.5 p-4 rounded-xl border text-left transition-all ${
              theme === 'dark'
                ? 'border-[#1A73E8] bg-[#E8F0FE] ring-2 ring-[#1A73E8]/20'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center shrink-0">
              <Moon className="w-5 h-5 text-[#8AB4F8]" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Dark Mode</p>
              <p className="text-xs text-slate-500 mt-0.5">Google Dark surfaces built for low light</p>
            </div>
          </button>
        </div>
      </Card>

      {/* Profile Form */}
      <Card>
        <div className="flex items-center gap-2 mb-5">
          <ShieldCheck className="w-4 h-4 text-[#1A73E8]" />
          <h2 className="text-sm font-semibold text-slate-900">Profile Information</h2>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Full Name" htmlFor="settings-name" required>
              <input
                id="settings-name"
                type="text"
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                className={inputBaseClasses}
              />
            </FormField>

            <FormField label="Job Title" htmlFor="settings-title">
              <input
                id="settings-title"
                type="text"
                value={profileForm.jobTitle}
                onChange={(e) => setProfileForm({ ...profileForm, jobTitle: e.target.value })}
                placeholder="e.g., Senior Backend Engineer"
                className={inputBaseClasses}
              />
            </FormField>
          </div>

          <FormField label="Email Address" htmlFor="settings-email" hint="Email is used for sign-in and cannot be changed here.">
            <input
              id="settings-email"
              type="email"
              value={user?.email || ''}
              disabled
              className={inputBaseClasses}
            />
          </FormField>

          <div className="pt-2 flex justify-end">
            <Button type="submit" loading={savingProfile}>
              <Save className="w-4 h-4" />
              Save Profile
            </Button>
          </div>
        </form>
      </Card>

      {/* Change Password Form */}
      <Card>
        <div className="flex items-center gap-2 mb-5">
          <KeyRound className="w-4 h-4 text-[#1A73E8]" />
          <h2 className="text-sm font-semibold text-slate-900">Change Password</h2>
        </div>

        {pwError && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
            {pwError}
          </div>
        )}

        <form onSubmit={handleChangePassword} className="space-y-4">
          <FormField label="Current Password" htmlFor="pw-current" required>
            <input
              id="pw-current"
              type="password"
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              className={inputBaseClasses}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              label="New Password"
              htmlFor="pw-new"
              required
              hint="Minimum 8 chars, 1 letter, 1 number."
            >
              <input
                id="pw-new"
                type="password"
                value={pwForm.newPassword}
                onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                className={inputBaseClasses}
              />
            </FormField>

            <FormField label="Confirm New Password" htmlFor="pw-confirm" required>
              <input
                id="pw-confirm"
                type="password"
                value={pwForm.confirmNewPassword}
                onChange={(e) => setPwForm({ ...pwForm, confirmNewPassword: e.target.value })}
                className={inputBaseClasses}
              />
            </FormField>
          </div>

          <div className="pt-2 flex justify-end">
            <Button type="submit" variant="secondary" loading={savingPw}>
              Update Password
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
