import { useState } from 'react';
import { Link, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, Moon, Sun, Shield, User } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import Button from '../components/common/Button';
import { BrandMark } from '../components/common/BrandLogo';
import FormField, { getInputClasses } from '../components/common/FormField';
import { validateEmail } from '../utils/validators';

export default function Login() {
  const { login, isAuthenticated } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [loginAs, setLoginAs] = useState('Admin');
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  const handleRoleSwitch = (nextRole) => {
    setLoginAs(nextRole);
    setErrors((prev) => ({ ...prev, general: undefined }));
  };

  const handleEmailChange = (e) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, email: value }));
    if (errors.email || errors.general) {
      setErrors((prev) => ({ ...prev, email: undefined, general: undefined }));
    }
  };

  const handleEmailBlur = () => {
    if (!form.email.trim()) return;
    const emailError = validateEmail(form.email);
    if (emailError) {
      setErrors((prev) => ({ ...prev, email: emailError }));
    }
  };

  const handlePasswordChange = (e) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, password: value }));
    if (errors.password || errors.general) {
      setErrors((prev) => ({ ...prev, password: undefined, general: undefined }));
    }
  };

  const validate = () => {
    const next = {};
    const emailError = validateEmail(form.email);
    if (emailError) {
      next.email = emailError;
    }
    if (!form.password) {
      next.password = 'Password is required.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate() || submitting) return;

    setSubmitting(true);
    try {
      const user = await login({
        email: form.email.trim().toLowerCase(),
        password: form.password,
        loginAs,
      });
      toast.success(`Welcome back, ${user.name}!`);
      navigate(from, { replace: true });
    } catch (err) {
      const nextErrors = { general: err.message };
      if (Array.isArray(err.errors)) {
        err.errors.forEach((item) => {
          if (item?.field && item?.message && !nextErrors[item.field]) {
            nextErrors[item.field] = item.message;
          }
        });
      }
      toast.error(err.message);
      setErrors(nextErrors);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 relative animate-page-in">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        className="absolute top-5 right-5 p-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 shadow-2xs transition-colors"
      >
        {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
      </button>

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex items-center justify-center mb-4">
          <BrandMark size={44} className="shadow-sm" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Sign in to SprintDesk</h1>
        <p className="text-sm text-slate-500 mt-1.5">
          Smart Engineering Project &amp; Bug Management Platform
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-7 px-6 sm:px-8 shadow-[0_4px_20px_rgba(15,23,42,0.06)] border border-slate-200 rounded-2xl">
          {/* Switchable Admin / Member Login Portal */}
          <div
            role="tablist"
            aria-label="Login role selector"
            className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/80 mb-5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={loginAs === 'Admin'}
              onClick={() => handleRoleSwitch('Admin')}
              className={`inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                loginAs === 'Admin'
                  ? 'bg-[#1A73E8] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              Admin Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={loginAs === 'Member'}
              onClick={() => handleRoleSwitch('Member')}
              className={`inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
                loginAs === 'Member'
                  ? 'bg-[#1A73E8] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              Member Login
            </button>
          </div>

          <p className="text-xs text-slate-500 mb-5">
            {loginAs === 'Admin'
              ? 'Admin portal: manage projects, team roles, and assign tasks across teams.'
              : 'Member portal: collaborate on assigned projects, update task status, and report bugs.'}
          </p>

          {errors.general && (
            <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {errors.general}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <FormField label="Work Email" htmlFor="login-email" required error={errors.email}>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={handleEmailChange}
                onBlur={handleEmailBlur}
                aria-invalid={Boolean(errors.email)}
                placeholder={loginAs === 'Admin' ? 'admin@company.com' : 'member@company.com'}
                className={getInputClasses(Boolean(errors.email))}
              />
            </FormField>

            <FormField label="Password" htmlFor="login-password" required error={errors.password}>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={form.password}
                  onChange={handlePasswordChange}
                  aria-invalid={Boolean(errors.password)}
                  placeholder="Enter your password"
                  className={getInputClasses(Boolean(errors.password), 'pr-10')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </FormField>

            <Button type="submit" size="lg" loading={submitting} className="w-full rounded-xl">
              <span>Sign In as {loginAs}</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500">
            New to SprintDesk?{' '}
            <Link to="/register" className="font-semibold text-[#1A73E8] hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
