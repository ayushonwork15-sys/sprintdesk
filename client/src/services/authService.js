import api from './api';

export const authService = {
  async register(payload) {
    const { data } = await api.post('/auth/register', payload);
    if (!data?.success || !data?.data?.token || !data?.data?.user) {
      throw new Error(data?.message || 'Unexpected registration response from server.');
    }
    return data.data;
  },
  async login(payload) {
    const { data } = await api.post('/auth/login', payload);
    if (!data?.success || !data?.data?.token || !data?.data?.user) {
      throw new Error(data?.message || 'Unexpected login response from server.');
    }
    return data.data;
  },
  async getMe() {
    const { data } = await api.get('/auth/me');
    return data.data.user;
  },
  async updateProfile(payload) {
    const { data } = await api.put('/auth/profile', payload);
    return data.data.user;
  },
  async changePassword(payload) {
    const { data } = await api.put('/auth/password', payload);
    return data;
  },
};
