import api from './api';

export const dashboardService = {
  async getStats() {
    const { data } = await api.get('/dashboard/stats');
    return data.data;
  },
  async getAnalytics() {
    const { data } = await api.get('/dashboard/analytics');
    return data.data;
  },
  async getTeam(params = {}) {
    const { data } = await api.get('/team', { params });
    return data;
  },
  async updateUserRole(userId, role) {
    const { data } = await api.patch(`/team/${userId}/role`, { role });
    return data.data;
  },
  async getActivities(params = {}) {
    const { data } = await api.get('/activity', { params });
    return data;
  },
  async getHealth() {
    const { data } = await api.get('/health');
    return data.data;
  },
};
