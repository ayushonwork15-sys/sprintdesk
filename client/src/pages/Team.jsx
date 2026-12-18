import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, Users as UsersIcon, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import { dashboardService } from '../services/dashboardService';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/common/PageHeader';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import EmptyState from '../components/common/EmptyState';
import { SectionLoader, ErrorBanner } from '../components/common/Loader';
import { formatRelativeTime } from '../utils/formatters';

export default function Team() {
  const { user: currentUser, isAdmin } = useAuth();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [updatingRoleId, setUpdatingRoleId] = useState(null);

  const loadTeam = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await dashboardService.getTeam({
        search: search.trim() || undefined,
        role: roleFilter || undefined,
      });
      setMembers(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    const timer = setTimeout(loadTeam, 160);
    return () => clearTimeout(timer);
  }, [loadTeam]);

  const handleRoleChange = async (member, nextRole) => {
    if (member.role === nextRole || updatingRoleId === member._id) return;
    setUpdatingRoleId(member._id);
    try {
      await dashboardService.updateUserRole(member._id, nextRole);
      toast.success(`Updated ${member.name}'s role to ${nextRole}.`);
      loadTeam();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdatingRoleId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team"
        subtitle="Workspace engineers, project memberships, workload summary, and role permissions."
      />

      {/* Search & Filter */}
      <Card padding="p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search team members by name, email, or title..."
              className="w-full pl-10 pr-4 py-2 text-sm rounded-lg border border-slate-200 focus:border-[#1A73E8] focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/15"
            />
          </div>
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Roles</option>
            <option value="Admin">Admins</option>
            <option value="Member">Members</option>
          </select>
        </div>
      </Card>

      {error && <ErrorBanner message={error} onRetry={loadTeam} />}

      {loading ? (
        <SectionLoader message="Loading team directory..." />
      ) : members.length === 0 ? (
        <EmptyState
          icon={UsersIcon}
          title="No team members found"
          description="Try clearing your search or role filter."
        />
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-5">Member</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Assigned Projects</th>
                  <th className="py-3 px-4">Tasks</th>
                  <th className="py-3 px-4">Activity</th>
                  <th className="py-3 px-5 text-right">Last Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {members.map((member) => {
                  const isSelf = member._id === currentUser?._id;
                  return (
                    <tr key={member._id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <Avatar name={member.name} size="md" />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900">
                              {member.name}
                              {isSelf && (
                                <span className="ml-1.5 text-[11px] font-medium text-[#1A73E8]">
                                  (You)
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-slate-500">
                              {member.email} · {member.jobTitle}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {isAdmin ? (
                          <div className="inline-flex items-center gap-1.5">
                            <Shield className="w-3.5 h-3.5 text-[#1A73E8]" />
                            <select
                              aria-label={`Role for ${member.name}`}
                              value={member.role}
                              disabled={updatingRoleId === member._id}
                              onChange={(e) => handleRoleChange(member, e.target.value)}
                              className="text-xs font-medium rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700"
                            >
                              <option value="Admin">Admin</option>
                              <option value="Member">Member</option>
                            </select>
                          </div>
                        ) : (
                          <Badge value={member.role}>{member.role}</Badge>
                        )}
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        {member.assignedProjects?.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {member.assignedProjects.slice(0, 3).map((proj) => (
                              <Link
                                key={proj._id}
                                to={`/projects/${proj._id}`}
                                className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md bg-slate-100 text-slate-700 hover:bg-[#E8F0FE] hover:text-[#1A73E8] transition-colors"
                              >
                                {proj.name}
                              </Link>
                            ))}
                            {member.assignedProjects.length > 3 && (
                              <span className="text-xs text-slate-400 self-center">
                                +{member.assignedProjects.length - 3} more
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">No shared projects</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-xs tabular-nums">
                        <span className="font-semibold text-slate-800">
                          {member.stats?.completedTasks || 0}/{member.stats?.assignedTasks || 0}
                        </span>{' '}
                        <span className="text-slate-400">done</span>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-600 tabular-nums">
                        {member.stats?.activityCount || 0} events
                      </td>

                      <td className="py-3.5 px-5 text-right text-xs text-slate-500">
                        {formatRelativeTime(member.stats?.lastActiveAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
