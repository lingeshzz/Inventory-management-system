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

export default api;
