export const formatDate = (dateInput, fallback = '-') => {
  if (!dateInput) return fallback;
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const formatInputDate = (dateInput) => {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

export const formatRelativeTime = (dateInput) => {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (diffSeconds < 60) return 'Just now';
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;
  if (diffSeconds < 604800) return `${Math.floor(diffSeconds / 86400)}d ago`;
  return formatDate(dateInput);
};

export const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const describeActivity = (activity) => {
  const meta = activity.metadata || {};
  const actorName = activity.actor?.name || 'Someone';

  switch (activity.action) {
    case 'USER_REGISTERED':
      return `${actorName} joined SprintDesk as ${meta.role || 'Member'}`;
    case 'PROJECT_CREATED':
      return `${actorName} created project "${meta.projectName || 'Untitled'}"`;
    case 'PROJECT_UPDATED':
      return `${actorName} updated project "${meta.projectName || 'Untitled'}"`;
    case 'PROJECT_DELETED':
      return `${actorName} deleted project "${meta.projectName || 'Untitled'}"`;
    case 'MEMBER_ADDED':
      return `${actorName} added ${meta.memberName || 'a member'} to "${meta.projectName || 'project'}"`;
    case 'MEMBER_REMOVED':
      return `${actorName} removed ${meta.memberName || 'a member'} from "${meta.projectName || 'project'}"`;
    case 'TASK_CREATED':
      return `${actorName} created task "${meta.taskTitle || 'Untitled'}"`;
    case 'TASK_ASSIGNED':
      return `${actorName} assigned "${meta.taskTitle || 'task'}" to ${meta.assigneeName || 'a developer'}`;
    case 'TASK_STATUS_CHANGED':
      return `${actorName} moved "${meta.taskTitle || 'task'}" from ${meta.fromStatus || '?'} to ${meta.toStatus || '?'}`;
    case 'TASK_UPDATED':
      return `${actorName} updated task "${meta.taskTitle || 'Untitled'}"`;
    case 'TASK_DELETED':
      return `${actorName} deleted task "${meta.taskTitle || 'Untitled'}"`;
    case 'BUG_REPORTED':
      return `${actorName} reported ${meta.severity ? `${meta.severity.toLowerCase()} ` : ''}bug "${meta.bugTitle || 'Untitled'}"`;
    case 'BUG_RESOLVED':
      return `${actorName} resolved bug "${meta.bugTitle || 'Untitled'}"`;
    case 'BUG_STATUS_CHANGED':
      return `${actorName} changed bug "${meta.bugTitle || 'Untitled'}" status to ${meta.toStatus || '?'}`;
    case 'BUG_UPDATED':
      return `${actorName} updated bug "${meta.bugTitle || 'Untitled'}"`;
    case 'BUG_DELETED':
      return `${actorName} deleted bug "${meta.bugTitle || 'Untitled'}"`;
    case 'COMMENT_ADDED':
      return `${actorName} commented on "${meta.title || activity.entityType}"`;
    default:
      return `${actorName} performed ${activity.action.toLowerCase().replace(/_/g, ' ')}`;
  }
};
