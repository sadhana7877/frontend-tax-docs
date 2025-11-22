// src/lib/api.ts
import axios from 'axios';

const api = axios.create({
  baseURL: 'http://127.0.0.1:8000',
  timeout: 10000,
  withCredentials: true,
});

// ✅ Attach Bearer Token before every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ✅ SMART 401 Handling: Don't logout on workflow permission errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url;

    if (status === 401) {
      console.warn('🔐 401 detected for:', url);
      
      // ✅ ONLY logout for AUTH endpoints, not workflow permission issues
      const isCriticalAuthEndpoint = 
        url?.includes('/auth/') || 
        url?.includes('/login') ||
        url === '/api/auth/me' ||
        url?.includes('/cases') && !url?.includes('/workflow');
      
      if (isCriticalAuthEndpoint) {
        console.log('🔐 Critical auth failure - redirecting to login');
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setTimeout(() => {
          window.location.href = '/';
        }, 100);
      } else {
        console.log('⚠️  Workflow/permission issue - NOT redirecting');
        // Let the component handle workflow permission errors
      }
    }

    return Promise.reject(error);
  }
);

export default api;