import api from './api';

export const bugService = {
  async getAll(params = {}) {
    const { data } = await api.get('/bugs', { params });
    return data;
  },
  async getById(id) {
    const { data } = await api.get(`/bugs/${id}`);
    return data.data;
  },
  async create(payload) {
    const { data } = await api.post('/bugs', payload);
    return data.data;
  },
  async update(id, payload) {
    const { data } = await api.put(`/bugs/${id}`, payload);
    return data.data;
  },
  async updateStatus(id, status) {
    const { data } = await api.patch(`/bugs/${id}/status`, { status });
    return data.data;
  },
  async remove(id) {
    const { data } = await api.delete(`/bugs/${id}`);
    return data;
  },
};
