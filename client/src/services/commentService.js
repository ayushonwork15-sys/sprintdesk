import api from './api';

export const commentService = {
  async getByEntity(entityType, entityId) {
    const { data } = await api.get(`/comments/${entityType}/${entityId}`);
    return data.data || [];
  },
  async create(payload) {
    const { data } = await api.post('/comments', payload);
    return data.data;
  },
  async remove(id) {
    const { data } = await api.delete(`/comments/${id}`);
    return data;
  },
};
