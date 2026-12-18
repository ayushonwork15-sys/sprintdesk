import { useState, useEffect, useCallback } from 'react';
import { X, Send, Trash2, MessageSquare, Calendar, FolderKanban, User as UserIcon, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import { commentService } from '../../services/commentService';
import { useAuth } from '../../context/AuthContext';
import Avatar from './Avatar';
import Badge from './Badge';
import Button from './Button';
import { formatDate, formatRelativeTime } from '../../utils/formatters';

export default function DetailDrawer({ isOpen, onClose, entityType, item, onEdit }) {
  const { user, isAdmin } = useAuth();
  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentBody, setCommentBody] = useState('');
  const [posting, setPosting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const loadComments = useCallback(async () => {
    if (!item?._id || !entityType) return;
    setLoadingComments(true);
    try {
      const list = await commentService.getByEntity(entityType, item._id);
      setComments(list);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoadingComments(false);
    }
  }, [entityType, item?._id]);

  useEffect(() => {
    if (!isOpen || !item?._id) return undefined;
    setCommentBody('');
    loadComments();

    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, item?._id, loadComments, onClose]);

  if (!isOpen || !item) return null;

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!commentBody.trim() || posting) return;

    setPosting(true);
    try {
      const created = await commentService.create({
        entityType,
        entityId: item._id,
        body: commentBody.trim(),
      });
      setComments((prev) => [...prev, created]);
      setCommentBody('');
      toast.success('Comment posted.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPosting(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (deletingId === commentId) return;
    setDeletingId(commentId);
    try {
      await commentService.remove(commentId);
      setComments((prev) => prev.filter((c) => c._id !== commentId));
      toast.success('Comment deleted.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeletingId(null);
    }
  };

  const isTask = entityType === 'Task';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${entityType} details and discussion`}
        className="animate-drawer-in w-full max-w-xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge tone={isTask ? 'purple' : 'red'}>{entityType}</Badge>
            <Badge value={item.status} dot>{item.status}</Badge>
            {isTask ? (
              <Badge value={item.priority}>{item.priority} Priority</Badge>
            ) : (
              <Badge value={item.severity}>{item.severity} Severity</Badge>
            )}
            {item.isOverdue && (
              <Badge tone="red">
                <Clock className="w-3 h-3" />
                Overdue
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {onEdit && (
              <Button variant="outline" size="xs" onClick={() => onEdit(item)}>
                Edit
              </Button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close detail drawer"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-slate-900 leading-snug">
              {item.title}
            </h2>
            <p className="text-sm text-slate-600 mt-2.5 leading-relaxed whitespace-pre-line">
              {item.description || 'No detailed description provided yet.'}
            </p>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50/90 border border-slate-100 text-xs">
            <div className="space-y-1">
              <p className="text-slate-400 font-medium inline-flex items-center gap-1.5">
                <FolderKanban className="w-3.5 h-3.5" />
                Project
              </p>
              <p className="font-semibold text-slate-800">{item.project?.name || '—'}</p>
            </div>

            <div className="space-y-1">
              <p className="text-slate-400 font-medium inline-flex items-center gap-1.5">
                <UserIcon className="w-3.5 h-3.5" />
                Assigned To
              </p>
              {item.assignedTo ? (
                <div className="flex items-center gap-1.5">
                  <Avatar name={item.assignedTo.name} size="xs" />
                  <span className="font-semibold text-slate-800">{item.assignedTo.name}</span>
                </div>
              ) : (
                <p className="text-slate-500">Unassigned</p>
              )}
            </div>

            <div className="space-y-1">
              <p className="text-slate-400 font-medium inline-flex items-center gap-1.5">
                <UserIcon className="w-3.5 h-3.5" />
                {isTask ? 'Created By' : 'Reported By'}
              </p>
              <p className="font-medium text-slate-700">
                {(isTask ? item.createdBy?.name : item.reportedBy?.name) || '—'}
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-slate-400 font-medium inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                {isTask ? 'Due Date' : 'Logged On'}
              </p>
              <p className={`font-medium tabular-nums ${item.isOverdue ? 'text-red-600' : 'text-slate-700'}`}>
                {formatDate(isTask ? item.dueDate : item.createdAt)}
              </p>
            </div>
          </div>

          {/* Discussion Thread */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#1A73E8]" />
                <h3 className="text-sm font-semibold text-slate-900">Team Discussion</h3>
              </div>
              <span className="text-xs text-slate-400 tabular-nums">
                {comments.length} {comments.length === 1 ? 'comment' : 'comments'}
              </span>
            </div>

            {loadingComments ? (
              <p className="text-xs text-slate-400 py-4 text-center">Loading discussion...</p>
            ) : comments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-8 px-4 text-center">
                <p className="text-xs font-medium text-slate-500">No comments yet</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Share implementation updates, root-cause findings, or QA notes below.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {comments.map((comment) => {
                  const canDelete = isAdmin || comment.author?._id === user?._id;
                  return (
                    <div
                      key={comment._id}
                      className="rounded-xl border border-slate-200/80 bg-white p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Avatar name={comment.author?.name} size="xs" />
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {comment.author?.name || 'Engineer'}
                          </span>
                          <span className="text-[11px] text-slate-400 shrink-0">
                            {formatRelativeTime(comment.createdAt)}
                          </span>
                        </div>
                        {canDelete && (
                          <button
                            type="button"
                            disabled={deletingId === comment._id}
                            onClick={() => handleDeleteComment(comment._id)}
                            aria-label="Delete comment"
                            className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                        {comment.body}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Comment Composer */}
        <form
          onSubmit={handlePostComment}
          className="px-6 py-4 border-t border-slate-200 bg-slate-50/70 space-y-2.5"
        >
          <textarea
            rows={2}
            value={commentBody}
            onChange={(e) => setCommentBody(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                handlePostComment(e);
              }
            }}
            placeholder={`Write a comment on this ${entityType.toLowerCase()}... (⌘+Enter to send)`}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1A73E8] focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/15 resize-none"
          />
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400">Saved to MongoDB &amp; logged in Activity</span>
            <Button type="submit" size="sm" disabled={!commentBody.trim()} loading={posting}>
              <Send className="w-3.5 h-3.5" />
              Post Comment
            </Button>
          </div>
        </form>
      </aside>
    </div>
  );
}
