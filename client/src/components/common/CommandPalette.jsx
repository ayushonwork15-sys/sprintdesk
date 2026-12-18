import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  Bug,
  Users,
  History,
  Settings,
  ArrowRight,
  CornerDownLeft,
  MessageSquareText,
} from 'lucide-react';
import { projectService } from '../../services/projectService';
import { taskService } from '../../services/taskService';
import { bugService } from '../../services/bugService';
import Badge from './Badge';

const QUICK_PAGES = [
  { id: 'nav-dashboard', label: 'Go to Dashboard', to: '/dashboard', icon: LayoutDashboard, group: 'Navigation' },
  { id: 'nav-projects', label: 'Go to Projects', to: '/projects', icon: FolderKanban, group: 'Navigation' },
  { id: 'nav-tasks', label: 'Go to Tasks Kanban', to: '/tasks', icon: CheckSquare, group: 'Navigation' },
  { id: 'nav-bugs', label: 'Go to Bug Tracker', to: '/bugs', icon: Bug, group: 'Navigation' },
  { id: 'nav-ai', label: 'Open Workspace Assistant', to: '/ai', icon: MessageSquareText, group: 'Navigation' },
  { id: 'nav-team', label: 'Go to Team Directory', to: '/team', icon: Users, group: 'Navigation' },
  { id: 'nav-activity', label: 'Go to Activity History', to: '/activity', icon: History, group: 'Navigation' },
  { id: 'nav-settings', label: 'Go to Settings', to: '/settings', icon: Settings, group: 'Navigation' },
];

export default function CommandPalette({ isOpen, onClose }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [records, setRecords] = useState({ projects: [], tasks: [], bugs: [] });

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setSelectedIndex(0);
    setTimeout(() => inputRef.current?.focus(), 20);

    let active = true;
    setLoading(true);
    Promise.all([
      projectService.getAll({ limit: 20 }),
      taskService.getAll({ limit: 25 }),
      bugService.getAll({ limit: 25 }),
    ])
      .then(([projRes, taskRes, bugRes]) => {
        if (!active) return;
        setRecords({
          projects: projRes.data || [],
          tasks: taskRes.data || [],
          bugs: bugRes.data || [],
        });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();

    const projectItems = records.projects
      .filter((p) => !q || p.name.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q))
      .slice(0, 5)
      .map((p) => ({
        id: `proj-${p._id}`,
        label: p.name,
        meta: `${p.progress}% · ${p.status}`,
        badge: p.status,
        to: `/projects/${p._id}`,
        icon: FolderKanban,
        group: 'Projects',
      }));

    const taskItems = records.tasks
      .filter((t) => !q || t.title.toLowerCase().includes(q) || (t.project?.name || '').toLowerCase().includes(q))
      .slice(0, 5)
      .map((t) => ({
        id: `task-${t._id}`,
        label: t.title,
        meta: t.project?.name || 'Task',
        badge: t.status,
        to: `/tasks`,
        icon: CheckSquare,
        group: 'Tasks',
      }));

    const bugItems = records.bugs
      .filter((b) => !q || b.title.toLowerCase().includes(q) || (b.project?.name || '').toLowerCase().includes(q))
      .slice(0, 4)
      .map((b) => ({
        id: `bug-${b._id}`,
        label: b.title,
        meta: b.project?.name || 'Bug',
        badge: b.severity,
        to: `/bugs`,
        icon: Bug,
        group: 'Bugs',
      }));

    const navItems = QUICK_PAGES.filter((p) => !q || p.label.toLowerCase().includes(q));

    return q
      ? [...projectItems, ...taskItems, ...bugItems, ...navItems]
      : [...projectItems.slice(0, 3), ...navItems];
  }, [query, records]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[selectedIndex]) {
        e.preventDefault();
        navigate(items[selectedIndex].to);
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, items, selectedIndex, navigate, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-slate-900/40 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick search command palette"
        className="animate-modal-in w-full max-w-xl bg-white rounded-2xl border border-slate-200/90 shadow-[0_24px_60px_rgba(15,23,42,0.2)] overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-100">
          <Search className="w-4 h-4 text-[#1A73E8] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a project, task, bug, or workspace page..."
            className="composer-input flex-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none bg-transparent"
          />
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 bg-slate-100 border border-slate-200 rounded">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto py-2">
          {loading && items.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">Indexing workspace...</p>
          ) : items.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">
              No matching projects, tasks, bugs, or pages for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              const prevGroup = idx > 0 ? items[idx - 1].group : null;
              const showHeader = item.group !== prevGroup;

              return (
                <div key={item.id}>
                  {showHeader && (
                    <div className="px-4 pt-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => {
                      navigate(item.to);
                      onClose?.();
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                      isSelected ? 'bg-[#E8F0FE] text-[#1A73E8]' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isSelected ? 'text-[#1A73E8]' : 'text-slate-400'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{item.label}</p>
                        {item.meta && (
                          <p className="text-[11px] text-slate-400 truncate">{item.meta}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {item.badge && <Badge value={item.badge}>{item.badge}</Badge>}
                      {isSelected && <ArrowRight className="w-3.5 h-3.5 text-[#1A73E8]" />}
                    </div>
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1 py-0.5 bg-white border border-slate-200 rounded text-[10px]">↑↓</kbd>
              Navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="w-3 h-3" />
              Open
            </span>
          </div>
          <span>SprintDesk Quick Jump</span>
        </div>
      </div>
    </div>
  );
}
