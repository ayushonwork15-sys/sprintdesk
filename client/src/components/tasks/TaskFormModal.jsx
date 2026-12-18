import { useState, useEffect, useMemo } from 'react';
import toast from 'react-hot-toast';
import Modal from '../common/Modal';
import Button from '../common/Button';
import FormField, { inputBaseClasses } from '../common/FormField';
import { taskService } from '../../services/taskService';
import { useAuth } from '../../context/AuthContext';
import { formatInputDate } from '../../utils/formatters';

export default function TaskFormModal({
  isOpen,
  onClose,
  task = null,
  projects = [],
  defaultProjectId = '',
  defaultStatus = 'To Do',
  onSaved,
}) {
  const { isAdmin } = useAuth();
  const isEditing = Boolean(task);
  const [form, setForm] = useState({
    title: '',
    description: '',
    project: '',
    assignedTo: '',
    priority: 'Medium',
    status: 'To Do',
    dueDate: '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    if (task) {
      setForm({
        title: task.title || '',
        description: task.description || '',
        project: task.project?._id || task.project || defaultProjectId || '',
        assignedTo: task.assignedTo?._id || task.assignedTo || '',
        priority: task.priority || 'Medium',
        status: task.status || 'To Do',
        dueDate: formatInputDate(task.dueDate),
      });
    } else {
      setForm({
        title: '',
        description: '',
        project: defaultProjectId || projects[0]?._id || '',
        assignedTo: '',
        priority: 'Medium',
        status: defaultStatus || 'To Do',
        dueDate: '',
      });
    }
  }, [isOpen, task, defaultProjectId, defaultStatus, projects]);

  const selectedProject = useMemo(
    () => projects.find((p) => p._id === form.project),
    [projects, form.project]
  );

  const projectMembers = useMemo(() => {
    if (!selectedProject) return [];
    const list = [];
    const seen = new Set();
    const add = (u) => {
      if (u && u._id && !seen.has(u._id)) {
        seen.add(u._id);
        list.push(u);
      }
    };
    add(selectedProject.owner);
    (selectedProject.members || []).forEach(add);
    return list;
  }, [selectedProject]);

  const validate = () => {
    const nextErrors = {};
    if (!form.title.trim() || form.title.trim().length < 2) {
      nextErrors.title = 'Task title must be at least 2 characters.';
    }
    if (!isEditing && !form.project) {
      nextErrors.project = 'Please select a project.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate() || submitting) return;

    setSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        priority: form.priority,
        status: form.status,
        dueDate: form.dueDate || null,
      };
      if (isAdmin) {
        payload.assignedTo = form.assignedTo || null;
      }
      if (!isEditing) {
        payload.project = form.project;
      }

      const saved = isEditing
        ? await taskService.update(task._id, payload)
        : await taskService.create(payload);

      toast.success(isEditing ? 'Task updated successfully.' : 'Task created successfully.');
      onSaved?.(saved);
      onClose?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Task' : 'Create Task'}
      subtitle={
        isEditing
          ? 'Update task priority, assignee, due date, or status.'
          : 'Add a deliverable task to a project sprint board.'
      }
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="task-form" loading={submitting}>
            {isEditing ? 'Save Task' : 'Create Task'}
          </Button>
        </>
      }
    >
      <form id="task-form" onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Task Title" htmlFor="task-title" required error={errors.title}>
          <input
            id="task-title"
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g., Implement JWT refresh rotation"
            className={inputBaseClasses}
          />
        </FormField>

        <FormField label="Description" htmlFor="task-desc">
          <textarea
            id="task-desc"
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Acceptance criteria, technical notes, or edge cases..."
            className={inputBaseClasses}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Project" htmlFor="task-project" required error={errors.project}>
            <select
              id="task-project"
              disabled={isEditing || Boolean(defaultProjectId)}
              value={form.project}
              onChange={(e) => setForm({ ...form, project: e.target.value, assignedTo: '' })}
              className={inputBaseClasses}
            >
              <option value="">Select project...</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            label="Assigned Developer"
            htmlFor="task-assignee"
            hint={!isAdmin ? 'Only Admins can assign or reassign tasks.' : undefined}
          >
            <select
              id="task-assignee"
              disabled={!isAdmin}
              value={form.assignedTo}
              onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
              className={inputBaseClasses}
            >
              <option value="">Unassigned</option>
              {projectMembers.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.name} ({m.role})
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormField label="Priority" htmlFor="task-priority">
            <select
              id="task-priority"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
              className={inputBaseClasses}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>
          </FormField>

          <FormField label="Status" htmlFor="task-status">
            <select
              id="task-status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className={inputBaseClasses}
            >
              <option value="To Do">To Do</option>
              <option value="In Progress">In Progress</option>
              <option value="Done">Done</option>
            </select>
          </FormField>

          <FormField label="Due Date" htmlFor="task-due">
            <input
              id="task-due"
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              className={inputBaseClasses}
            />
          </FormField>
        </div>
      </form>
    </Modal>
  );
}
