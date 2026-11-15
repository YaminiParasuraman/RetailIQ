import axios from 'axios';

const getApiBaseUrl = () => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  if (typeof window !== 'undefined') {
    // When served via Vite dev server, use the relative '/api' proxy to eliminate CORS
    if (window.location.port === '5173') {
      return '/api';
    }
    return `http://${window.location.hostname}:8000/api`;
  }
  return 'http://localhost:8000/api';
};

const API_BASE_URL = getApiBaseUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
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
  ask: async (datasetId, question, conversationId = null, userId = 'default_user') => {
    const payload = {
      dataset_id: datasetId,
      question,
      user_id: userId,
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
  getExportUrl: (datasetId) => `${API_BASE_URL}/reports/${datasetId}/export`,
};

export default api;

