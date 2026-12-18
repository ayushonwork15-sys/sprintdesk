import { useState, useEffect, useMemo } from 'react';
import toast from 'react-hot-toast';
import Modal from '../common/Modal';
import Button from '../common/Button';
import FormField, { inputBaseClasses } from '../common/FormField';
import { bugService } from '../../services/bugService';

export default function BugFormModal({
  isOpen,
  onClose,
  bug = null,
  projects = [],
  defaultProjectId = '',
  onSaved,
}) {
  const isEditing = Boolean(bug);
  const [form, setForm] = useState({
    title: '',
    description: '',
    project: '',
    assignedTo: '',
    severity: 'Medium',
    status: 'Open',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    if (bug) {
      setForm({
        title: bug.title || '',
        description: bug.description || '',
        project: bug.project?._id || bug.project || defaultProjectId || '',
        assignedTo: bug.assignedTo?._id || bug.assignedTo || '',
        severity: bug.severity || 'Medium',
        status: bug.status || 'Open',
      });
    } else {
      setForm({
        title: '',
        description: '',
        project: defaultProjectId || projects[0]?._id || '',
        assignedTo: '',
        severity: 'Medium',
        status: 'Open',
      });
    }
  }, [isOpen, bug, defaultProjectId, projects]);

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
      nextErrors.title = 'Bug title must be at least 2 characters.';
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
        assignedTo: form.assignedTo || null,
        severity: form.severity,
        status: form.status,
      };
      if (!isEditing) {
        payload.project = form.project;
      }

      const saved = isEditing
        ? await bugService.update(bug._id, payload)
        : await bugService.create(payload);

      toast.success(isEditing ? 'Bug updated successfully.' : 'Bug reported successfully.');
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
      title={isEditing ? 'Edit Bug Report' : 'Report a Bug'}
      subtitle={
        isEditing
          ? 'Update defect severity, status, or assigned engineer.'
          : 'Log a defect with reproduction context and severity level.'
      }
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="bug-form" loading={submitting}>
            {isEditing ? 'Save Changes' : 'Submit Bug Report'}
          </Button>
        </>
      }
    >
      <form id="bug-form" onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Bug Title" htmlFor="bug-title" required error={errors.title}>
          <input
            id="bug-title"
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g., Checkout webhook retries fail on 504 timeout"
            className={inputBaseClasses}
          />
        </FormField>

        <FormField label="Description & Reproduction Steps" htmlFor="bug-desc">
          <textarea
            id="bug-desc"
            rows={4}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Steps to reproduce, expected vs. actual behavior, and environment details..."
            className={inputBaseClasses}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Project" htmlFor="bug-project" required error={errors.project}>
            <select
              id="bug-project"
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

          <FormField label="Assigned Developer" htmlFor="bug-assignee">
            <select
              id="bug-assignee"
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Severity" htmlFor="bug-severity">
            <select
              id="bug-severity"
              value={form.severity}
              onChange={(e) => setForm({ ...form, severity: e.target.value })}
              className={inputBaseClasses}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>
          </FormField>

          <FormField label="Status" htmlFor="bug-status">
            <select
              id="bug-status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className={inputBaseClasses}
            >
              <option value="Open">Open</option>
              <option value="In Progress">In Progress</option>
              <option value="Resolved">Resolved</option>
            </select>
          </FormField>
        </div>
      </form>
    </Modal>
  );
}
