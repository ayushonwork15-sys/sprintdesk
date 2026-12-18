import api from './api';

export const aiService = {
  async getStatus() {
    const { data } = await api.get('/ai/status');
    return data.data;
  },
  async chat({ message, history = [] }) {
    const { data } = await api.post('/ai/chat', { message, history }, { timeout: 45000 });
    return data.data;
  },
};
