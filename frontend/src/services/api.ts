import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json'
  }
});

// Add a request interceptor to inject the JWT token
api.interceptors.request.use(
  (config) => {
    const isEcommerce = config.url?.includes('/ecommerce');
    const isAdminEcommerce = config.url?.includes('/ecommerce/admin');
    
    const token = (isEcommerce && !isAdminEcommerce) 
      ? localStorage.getItem('customerToken') 
      : localStorage.getItem('token');
      
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export const getAssetUrl = (imagePath: string | null): string => {
  if (!imagePath) return '';
  const apiBase = api.defaults.baseURL || 'http://localhost:5000/api';
  const serverBase = apiBase.endsWith('/api') ? apiBase.slice(0, -4) : apiBase;
  // Ensure we don't double slash
  const cleanBase = serverBase.endsWith('/') ? serverBase.slice(0, -1) : serverBase;
  const cleanPath = imagePath.startsWith('/') ? imagePath.slice(1) : imagePath;
  return `${cleanBase}/${cleanPath}`;
};

export default api;
