import { useState, useMemo } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, Moon, Sun } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import Button from '../components/common/Button';
import { BrandMark } from '../components/common/BrandLogo';
import FormField, { getInputClasses } from '../components/common/FormField';
import { validateEmail } from '../utils/validators';

const getPasswordStrength = (pw) => {
  if (!pw) return { score: 0, label: '', color: 'bg-slate-200' };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-red-500' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-[#1A73E8]' };
  return { score: 4, label: 'Strong', color: 'bg-emerald-500' };
};

export default function Register() {
  const { register, isAuthenticated } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const strength = useMemo(() => getPasswordStrength(form.password), [form.password]);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const updateField = (field) => (e) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field] || errors.general) {
      setErrors((prev) => ({ ...prev, [field]: undefined, general: undefined }));
    }
  };

  const handleEmailBlur = () => {
    if (!form.email.trim()) return;
    const emailError = validateEmail(form.email);
    if (emailError) {
      setErrors((prev) => ({ ...prev, email: emailError }));
    }
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      next.name = 'Full name must be at least 2 characters.';
    }
    const emailError = validateEmail(form.email);
    if (emailError) {
      next.email = emailError;
    }
    if (!form.password || form.password.length < 8) {
      next.password = 'Password must be at least 8 characters long.';
    } else if (!/(?=.*[A-Za-z])(?=.*\d)/.test(form.password)) {
      next.password = 'Password must include at least one letter and one number.';
    }
    if (form.confirmPassword !== form.password) {
      next.confirmPassword = 'Passwords do not match.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate() || submitting) return;

    setSubmitting(true);
    try {
      const user = await register({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      toast.success(`Account created! Welcome to SprintDesk, ${user.name}.`);
      navigate('/dashboard', { replace: true });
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
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Create your workspace account
        </h1>
        <p className="text-sm text-slate-500 mt-1.5">
          Manage projects, sprints, tasks, and bugs in one place
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 sm:px-8 shadow-[0_4px_20px_rgba(15,23,42,0.06)] border border-slate-200 rounded-2xl">
          {errors.general && (
            <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {errors.general}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <FormField label="Full Name" htmlFor="reg-name" required error={errors.name}>
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                value={form.name}
                onChange={updateField('name')}
                aria-invalid={Boolean(errors.name)}
                placeholder="Maya Lin"
                className={getInputClasses(Boolean(errors.name))}
              />
            </FormField>

            <FormField label="Work Email" htmlFor="reg-email" required error={errors.email}>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={updateField('email')}
                onBlur={handleEmailBlur}
                aria-invalid={Boolean(errors.email)}
                placeholder="maya@company.com"
                className={getInputClasses(Boolean(errors.email))}
              />
            </FormField>

            <FormField
              label="Password"
              htmlFor="reg-password"
              required
              error={errors.password}
              hint="Minimum 8 characters with at least one letter and one number."
            >
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={form.password}
                  onChange={updateField('password')}
                  aria-invalid={Boolean(errors.password)}
                  placeholder="Create a strong password"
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
              {form.password && (
                <div className="pt-1.5 flex items-center gap-2">
                  <div className="flex-1 grid grid-cols-4 gap-1">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className={`h-1 rounded-full transition-colors ${
                          step <= strength.score ? strength.color : 'bg-slate-100'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] font-medium text-slate-500 w-10 text-right">
                    {strength.label}
                  </span>
                </div>
              )}
            </FormField>

            <FormField
              label="Confirm Password"
              htmlFor="reg-confirm"
              required
              error={errors.confirmPassword}
            >
              <input
                id="reg-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={form.confirmPassword}
                onChange={updateField('confirmPassword')}
                aria-invalid={Boolean(errors.confirmPassword)}
                placeholder="Re-enter your password"
                className={getInputClasses(Boolean(errors.confirmPassword))}
              />
            </FormField>

            <Button type="submit" size="lg" loading={submitting} className="w-full rounded-xl mt-2">
              <span>Create Account</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[#1A73E8] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
