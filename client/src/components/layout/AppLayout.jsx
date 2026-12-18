import { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  Bug,
  Users,
  History,
  Settings,
  Menu,
  X,
  Bell,
  LogOut,
  ChevronDown,
  User as UserIcon,
  Search,
  Plus,
  Moon,
  Sun,
  MessageSquareText,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { dashboardService } from '../../services/dashboardService';
import { projectService } from '../../services/projectService';
import Avatar from '../common/Avatar';
import Badge from '../common/Badge';
import BrandLogo from '../common/BrandLogo';
import CommandPalette from '../common/CommandPalette';
import ProjectFormModal from '../projects/ProjectFormModal';
import TaskFormModal from '../tasks/TaskFormModal';
import BugFormModal from '../bugs/BugFormModal';
import { describeActivity, formatRelativeTime } from '../../utils/formatters';

const NAV_GROUPS = [
  {
    title: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/projects', label: 'Projects', icon: FolderKanban },
      { to: '/tasks', label: 'Tasks', icon: CheckSquare },
      { to: '/bugs', label: 'Bug Tracker', icon: Bug },
      { to: '/ai', label: 'Assistant', icon: MessageSquareText },
    ],
  },
  {
    title: 'Organization',
    items: [
      { to: '/team', label: 'Team', icon: Users },
      { to: '/activity', label: 'Activity', icon: History },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const [notifications, setNotifications] = useState([]);
  const [notifLoading, setNotifLoading] = useState(false);

  // Global Quick-Create Modals
  const [quickProjects, setQuickProjects] = useState([]);
  const [quickTeam, setQuickTeam] = useState([]);
  const [activeQuickModal, setActiveQuickModal] = useState(null); // 'project' | 'task' | 'bug' | null

  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const quickAddRef = useRef(null);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const handleShortcut = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
      if (quickAddRef.current && !quickAddRef.current.contains(e.target)) setQuickAddOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const openNotifications = async () => {
    const next = !notifOpen;
    setNotifOpen(next);
    setProfileOpen(false);
    setQuickAddOpen(false);
    if (next) {
      setNotifLoading(true);
      try {
        const res = await dashboardService.getActivities({ limit: 8 });
        setNotifications(res.data || []);
      } catch {
        setNotifications([]);
      } finally {
        setNotifLoading(false);
      }
    }
  };

  const openQuickModal = async (type) => {
    setQuickAddOpen(false);
    try {
      const [projRes, teamRes] = await Promise.all([
        projectService.getAll({ limit: 100 }),
        dashboardService.getTeam(),
      ]);
      setQuickProjects(projRes.data || []);
      setQuickTeam(teamRes.data || []);
    } catch {
      // keep existing state if prefetch fails
    }
    setActiveQuickModal(type);
  };

  const handleQuickSaved = (targetRoute) => {
    if (location.pathname === targetRoute) {
      window.location.reload();
    } else {
      navigate(targetRoute);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const currentNav = ALL_NAV_ITEMS.find((item) => location.pathname.startsWith(item.to));

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100">
        <Link to="/dashboard" className="group focus:outline-none">
          <BrandLogo size={32} showSubtitle />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 px-3 py-5 space-y-6 overflow-y-auto" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map(({ to, label, icon: Icon, badge }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] font-medium transition-all duration-150 ${
                      isActive
                        ? 'bg-[#E8F0FE] text-[#1A73E8] shadow-[inset_0_0_0_1px_rgba(26,115,232,0.12)]'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#1A73E8]" />
                      )}
                      <Icon
                        className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                          isActive ? 'text-[#1A73E8]' : 'text-slate-400'
                        }`}
                      />
                      <span className="flex-1">{label}</span>
                      {badge && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-md bg-[#E8F0FE] text-[#1A73E8] border border-[#D2E3FC]">
                          {badge}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom User Card */}
      <div className="p-3 border-t border-slate-100">
        <Link
          to="/settings"
          className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50/90 hover:bg-slate-100/80 border border-slate-200/70 transition-colors"
        >
          <Avatar name={user?.name} size="md" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900 truncate">{user?.name}</p>
            <p className="text-[11px] text-slate-500 truncate">{user?.jobTitle || user?.email}</p>
          </div>
          <Badge value={user?.role}>{user?.role}</Badge>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200/90 z-30">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] bg-white h-full shadow-2xl z-10">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Navbar */}
        <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/90 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Breadcrumb Context */}
            <div className="hidden xl:flex items-center gap-2 text-sm text-slate-500 shrink-0">
              <span className="font-medium text-slate-400">Workspace</span>
              <span className="text-slate-300">/</span>
              <span className="font-semibold text-slate-800">
                {currentNav?.label || 'SprintDesk'}
              </span>
            </div>

            {/* Global Command Search Trigger */}
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="flex items-center justify-between gap-3 w-48 sm:w-72 md:w-80 xl:ml-4 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100/90 border border-slate-200/80 text-xs text-slate-400 transition-colors"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">Search projects, tasks, bugs...</span>
              </span>
              <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 bg-white border border-slate-200 rounded-md shadow-2xs shrink-0">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Workspace Assistant Shortcut */}
            <Link
              to="/ai"
              className={`hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                location.pathname.startsWith('/ai')
                  ? 'bg-[#E8F0FE] border-[#D2E3FC] text-[#1A73E8]'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-[#D2E3FC] hover:text-[#1A73E8] hover:bg-[#E8F0FE]/50'
              }`}
            >
              <MessageSquareText className="w-3.5 h-3.5 text-[#1A73E8]" />
              Assistant
            </Link>

            {/* Global Quick Create Button */}
            <div className="relative" ref={quickAddRef}>
              <button
                type="button"
                onClick={() => {
                  setQuickAddOpen((prev) => !prev);
                  setNotifOpen(false);
                  setProfileOpen(false);
                }}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs font-semibold shadow-xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Create</span>
                <ChevronDown className="w-3 h-3 opacity-80 hidden sm:inline" />
              </button>

              {quickAddOpen && (
                <div className="animate-modal-in absolute right-0 mt-2 w-52 bg-white rounded-xl border border-slate-200 shadow-lg py-1.5 z-40">
                  <button
                    type="button"
                    onClick={() => openQuickModal('project')}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-[#E8F0FE] hover:text-[#1A73E8] text-left transition-colors"
                  >
                    <FolderKanban className="w-4 h-4 text-[#1A73E8]" />
                    New Project
                  </button>
                  <button
                    type="button"
                    onClick={() => openQuickModal('task')}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-[#E8F0FE] hover:text-[#1A73E8] text-left transition-colors"
                  >
                    <CheckSquare className="w-4 h-4 text-blue-600" />
                    New Task
                  </button>
                  <button
                    type="button"
                    onClick={() => openQuickModal('bug')}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-red-50 hover:text-red-600 text-left transition-colors"
                  >
                    <Bug className="w-4 h-4 text-red-600" />
                    Report Bug
                  </button>
                </div>
              )}
            </div>

            {/* Theme Toggle (Light / Dark) */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            >
              {isDark ? (
                <Sun className="w-[18px] h-[18px] text-amber-400" />
              ) : (
                <Moon className="w-[18px] h-[18px]" />
              )}
            </button>

            {/* Notifications Bell */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={openNotifications}
                aria-label="Recent activity notifications"
                className="relative p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
              >
                <Bell className="w-[18px] h-[18px]" />
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#1A73E8] ring-2 ring-white" />
              </button>

              {notifOpen && (
                <div className="animate-modal-in absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
                    <span className="text-xs font-semibold text-slate-900">Recent Workspace Activity</span>
                    <Link
                      to="/activity"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs font-semibold text-[#1A73E8] hover:underline"
                    >
                      View all
                    </Link>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifLoading ? (
                      <p className="text-xs text-slate-400 text-center py-8">Loading activity...</p>
                    ) : notifications.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-8">
                        No recent activity recorded yet.
                      </p>
                    ) : (
                      notifications.map((item) => (
                        <div key={item._id} className="px-4 py-3 hover:bg-slate-50/70 transition-colors">
                          <p className="text-xs text-slate-700 leading-relaxed">
                            {describeActivity(item)}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-1">
                            {formatRelativeTime(item.createdAt)}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotifOpen(false);
                  setQuickAddOpen(false);
                }}
                className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1.5 rounded-xl hover:bg-slate-100 transition-colors"
              >
                <Avatar name={user?.name} size="sm" />
                <div className="hidden md:block text-left">
                  <p className="text-xs font-semibold text-slate-800 leading-tight">{user?.name}</p>
                  <p className="text-[11px] text-slate-400 leading-tight">{user?.role}</p>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden md:block" />
              </button>

              {profileOpen && (
                <div className="animate-modal-in absolute right-0 mt-2 w-56 bg-white rounded-2xl border border-slate-200 shadow-xl py-1.5 z-40">
                  <div className="px-3.5 py-2.5 border-b border-slate-100">
                    <p className="text-xs font-semibold text-slate-900 truncate">{user?.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
                  </div>
                  <Link
                    to="/settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <UserIcon className="w-4 h-4 text-slate-400" />
                    Profile &amp; Settings
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content with smooth route transition */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <div key={location.pathname} className="animate-page-in">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Global Command Palette (Cmd+K) */}
      <CommandPalette isOpen={commandOpen} onClose={() => setCommandOpen(false)} />

      {/* Global Quick-Create Modals */}
      <ProjectFormModal
        isOpen={activeQuickModal === 'project'}
        onClose={() => setActiveQuickModal(null)}
        teamMembers={quickTeam}
        onSaved={() => handleQuickSaved('/projects')}
      />
      <TaskFormModal
        isOpen={activeQuickModal === 'task'}
        onClose={() => setActiveQuickModal(null)}
        projects={quickProjects}
        onSaved={() => handleQuickSaved('/tasks')}
      />
      <BugFormModal
        isOpen={activeQuickModal === 'bug'}
        onClose={() => setActiveQuickModal(null)}
        projects={quickProjects}
        onSaved={() => handleQuickSaved('/bugs')}
      />
    </div>
  );
}
