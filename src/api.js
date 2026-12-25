import axios from 'axios';
import { useAuthStore } from './stores/auth';
import router from './router';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080'
});

// Interceptor para añadir el token automáticamente a todas las peticiones
api.interceptors.request.use(
  (config) => {
    const authStore = useAuthStore();
    if (authStore.token) {
      if (config.headers && typeof config.headers.set === 'function') {
        config.headers.set('Authorization', `Bearer ${authStore.token}`);
      } else {
        config.headers = config.headers || {};
        config.headers['Authorization'] = `Bearer ${authStore.token}`;
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Interceptor para manejar errores globales, especialmente el 401 (Unauthorized)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = (error.config?.url || '').toLowerCase();
    const isAuthRequest = url.includes('/api/v1/auth/authenticate');

    if (status === 401 && !isAuthRequest) {
      const authStore = useAuthStore();
      const data = error.response?.data || {};
      const code = data.code || data.error;
      const expired = code === 'TOKEN_EXPIRED' || authStore.isTokenExpired;
      const message = data.message
        || (expired
          ? 'Tu sesión expiró. Inicia sesión nuevamente.'
          : 'Tu sesión ya no es válida. Inicia sesión nuevamente.');

      // Guardar mensaje para mostrarlo en el login
      try {
        sessionStorage.setItem('session_flash', message);
      } catch (e) { /* almacenamiento no disponible */ }

      authStore.logout();

      const current = router.currentRoute.value;
      if (current.name !== 'Login') {
        router.push({
          name: 'Login',
          query: { expired: '1', redirect: current.fullPath }
        });
      }
    }
    return Promise.reject(error);
  }
);

export default api;
