import axios from 'axios';

const normalizeApiUrl = (raw) => {
  const trimmed = String(raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
};

const getApiBaseUrl = () => {
  const envUrl = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL;
  if (envUrl) {
    return normalizeApiUrl(envUrl);
  }
  if (import.meta.env.DEV) {
    if (typeof window !== 'undefined' && window.location.port === '5173') {
      return '/api';
    }
    return 'http://localhost:8000/api';
  }
  return '/api';
};

export const API_BASE_URL = getApiBaseUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const datasetApi = {
  upload: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post('/datasets/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  getAll: async () => {
    const response = await api.get('/datasets');
    return response.data;
  },

  getById: async (id) => {
    const response = await api.get(`/datasets/${id}`);
    return response.data;
  },

  getPreview: async (id, limit = 50) => {
    const response = await api.get(`/datasets/${id}/preview?limit=${limit}`);
    return response.data;
  },

  delete: async (id) => {
    const response = await api.delete(`/datasets/${id}`);
    return response.data;
  },
};

export const chatApi = {
  ask: async (datasetId, question, conversationId = null, userId = 'default_user', displayCurrency = 'USD') => {
    const payload = {
      dataset_id: datasetId,
      question,
      user_id: userId,
      display_currency: displayCurrency,
    };
    if (conversationId) {
      payload.conversation_id = conversationId;
    }
    const response = await api.post('/chat/ask', payload);
    return response.data;
  },

  getHistory: async (datasetId, conversationId = null, userId = 'default_user') => {
    let url = `/chat/history/${datasetId}?user_id=${encodeURIComponent(userId)}`;
    if (conversationId) {
      url += `&conversation_id=${encodeURIComponent(conversationId)}`;
    }
    const response = await api.get(url);
    return response.data;
  },

  startNewConversation: async (datasetId, userId = 'default_user') => {
    const response = await api.post(
      `/chat/conversation/new?dataset_id=${datasetId}&user_id=${encodeURIComponent(userId)}`
    );
    return response.data;
  },

  clearHistory: async (datasetId, conversationId = null, userId = 'default_user') => {
    let url = `/chat/history/${datasetId}?user_id=${encodeURIComponent(userId)}`;
    if (conversationId) {
      url += `&conversation_id=${encodeURIComponent(conversationId)}`;
    }
    const response = await api.delete(url);
    return response.data;
  },
};

export const reportApi = {
  getExportUrl: (datasetId, currency = 'USD') =>
    `${API_BASE_URL}/reports/${datasetId}/export?currency=${encodeURIComponent(currency)}`,

  getNotifications: async (datasetId, minRevenueThreshold = 0) => {
    const response = await api.get(`/reports/notifications/${datasetId}`, {
      params: { min_revenue_threshold: minRevenueThreshold },
    });
    return response.data;
  },

  scheduleReport: async (datasetId, frequency = 'weekly') => {
    const response = await api.post(`/reports/schedule/${datasetId}`, null, {
      params: { frequency },
    });
    return response.data;
  },
};

export const analyticsApi = {
  getSummary: async (datasetId, params = {}) => {
    const response = await api.get(`/analytics/summary/${datasetId}`, { params });
    return response.data;
  },

  getProfitOptimizer: async (datasetId) => {
    const response = await api.get(`/analytics/profit-optimizer/${datasetId}`);
    return response.data;
  },

  getInsights: async (datasetId) => {
    const response = await api.get(`/analytics/insights/${datasetId}`);
    return response.data;
  },

  getForecast: async (datasetId, params = {}) => {
    const response = await api.get(`/analytics/forecast/${datasetId}`, { params });
    return response.data;
  },

  getMlInsights: async (datasetId) => {
    const response = await api.get(`/analytics/ml/${datasetId}`);
    return response.data;
  },

  simulateDecision: async (datasetId, params = {}) => {
    const response = await api.get(`/analytics/decision-simulator/${datasetId}`, { params });
    return response.data;
  },

  getInventory: async (datasetId) => {
    const response = await api.get(`/analytics/inventory/${datasetId}`);
    return response.data;
  },
};

export const currencyApi = {
  getSupported: async () => {
    const response = await api.get('/currency/supported');
    return response.data;
  },
  getRates: async (base = 'USD') => {
    const response = await api.get(`/currency/rates?base=${encodeURIComponent(base)}`);
    return response.data;
  },
  getPreference: async (userId = 'default_user') => {
    const response = await api.get(`/currency/preference?user_id=${encodeURIComponent(userId)}`);
    return response.data;
  },
  savePreference: async (userId = 'default_user', currency = 'USD') => {
    const response = await api.put('/currency/preference', { user_id: userId, currency });
    return response.data;
  },
};

export default api;

