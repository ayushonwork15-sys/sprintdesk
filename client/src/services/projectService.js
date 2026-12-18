import api from './api';

export const projectService = {
  async getAll(params = {}) {
    const { data } = await api.get('/projects', { params });
    return data;
  },
  async getById(id) {
    const { data } = await api.get(`/projects/${id}`);
    return data.data;
  },
  async create(payload) {
    const { data } = await api.post('/projects', payload);
    return data.data;
  },
  async update(id, payload) {
    const { data } = await api.put(`/projects/${id}`, payload);
    return data.data;
  },
  async remove(id) {
    const { data } = await api.delete(`/projects/${id}`);
    return data;
  },
  async addMember(projectId, payload) {
    const { data } = await api.post(`/projects/${projectId}/members`, payload);
    return data.data;
  },
  async removeMember(projectId, userId) {
    const { data } = await api.delete(`/projects/${projectId}/members/${userId}`);
    return data.data;
  },
};
