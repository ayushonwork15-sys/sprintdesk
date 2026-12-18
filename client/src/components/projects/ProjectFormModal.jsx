import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import Modal from '../common/Modal';
import Button from '../common/Button';
import FormField, { inputBaseClasses } from '../common/FormField';
import { projectService } from '../../services/projectService';
import { formatInputDate } from '../../utils/formatters';

const getDefaultDates = () => {
  const today = new Date();
  const in30Days = new Date();
  in30Days.setDate(today.getDate() + 30);
  return {
    startDate: today.toISOString().slice(0, 10),
    deadline: in30Days.toISOString().slice(0, 10),
  };
};

export default function ProjectFormModal({
  isOpen,
  onClose,
  project = null,
  teamMembers = [],
  onSaved,
}) {
  const isEditing = Boolean(project);
  const [form, setForm] = useState({
    name: '',
    description: '',
    startDate: '',
    deadline: '',
    status: 'Active',
    members: [],
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    if (project) {
      setForm({
        name: project.name || '',
        description: project.description || '',
        startDate: formatInputDate(project.startDate),
        deadline: formatInputDate(project.deadline),
        status: project.status || 'Active',
        members: (project.members || []).map((m) => m._id || m),
      });
    } else {
      const defaults = getDefaultDates();
      setForm({
        name: '',
        description: '',
        startDate: defaults.startDate,
        deadline: defaults.deadline,
        status: 'Active',
        members: [],
      });
    }
  }, [isOpen, project]);

  const validate = () => {
    const nextErrors = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      nextErrors.name = 'Project name must be at least 2 characters.';
    }
    if (!form.deadline) {
      nextErrors.deadline = 'Project deadline is required.';
    } else if (form.startDate && new Date(form.deadline) < new Date(form.startDate)) {
      nextErrors.deadline = 'Deadline cannot be earlier than the start date.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const toggleMember = (memberId) => {
    setForm((prev) => ({
      ...prev,
      members: prev.members.includes(memberId)
        ? prev.members.filter((id) => id !== memberId)
        : [...prev.members, memberId],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate() || submitting) return;

    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        startDate: form.startDate || undefined,
        deadline: form.deadline,
        status: form.status,
      };
      if (!isEditing && form.members.length > 0) {
        payload.members = form.members;
      }

      const saved = isEditing
        ? await projectService.update(project._id, payload)
        : await projectService.create(payload);

      toast.success(isEditing ? 'Project updated successfully.' : 'Project created successfully.');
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
      title={isEditing ? 'Edit Project' : 'Create New Project'}
      subtitle={
        isEditing
          ? 'Update project details, timeline, or current status.'
          : 'Set up an engineering project and invite collaborators.'
      }
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="project-form" loading={submitting}>
            {isEditing ? 'Save Changes' : 'Create Project'}
          </Button>
        </>
      }
    >
      <form id="project-form" onSubmit={handleSubmit} className="space-y-4">
        <FormField label="Project Name" htmlFor="project-name" required error={errors.name}>
          <input
            id="project-name"
            type="text"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g., Core Billing API v2"
            className={inputBaseClasses}
          />
        </FormField>

        <FormField label="Description" htmlFor="project-desc">
          <textarea
            id="project-desc"
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe goals, scope, and key deliverables..."
            className={inputBaseClasses}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Start Date" htmlFor="project-start">
            <input
              id="project-start"
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className={inputBaseClasses}
            />
          </FormField>
          <FormField label="Deadline" htmlFor="project-deadline" required error={errors.deadline}>
            <input
              id="project-deadline"
              type="date"
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              className={inputBaseClasses}
            />
          </FormField>
        </div>

        <FormField label="Status" htmlFor="project-status">
          <select
            id="project-status"
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            className={inputBaseClasses}
          >
            <option value="Active">Active</option>
            <option value="On Hold">On Hold</option>
            <option value="Completed">Completed</option>
          </select>
        </FormField>

        {!isEditing && teamMembers.length > 0 && (
          <FormField
            label="Initial Team Members"
            hint="You are automatically added as the project owner."
          >
            <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
              {teamMembers.map((member) => {
                const checked = form.members.includes(member._id);
                return (
                  <label
                    key={member._id}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMember(member._id)}
                        className="rounded border-slate-300 text-[#1A73E8] focus:ring-[#1A73E8]"
                      />
                      <span className="font-medium text-slate-800 truncate">{member.name}</span>
                      <span className="text-slate-400 truncate">{member.email}</span>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">{member.role}</span>
                  </label>
                );
              })}
            </div>
          </FormField>
        )}
      </form>
    </Modal>
  );
}
