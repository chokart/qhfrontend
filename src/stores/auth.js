import { defineStore } from 'pinia';
import api from '../api';

const decodePayload = (token) => {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const bytes = Uint8Array.from(atob(padded), c => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
};

export const getTokenExpiration = (token) => {
  if (!token) return null;
  const payload = decodePayload(token);
  return payload && typeof payload.exp === 'number' ? payload.exp * 1000 : null;
};

export const isTokenExpired = (token) => {
  if (!token) return true;
  const exp = getTokenExpiration(token);
  if (exp === null) return true; // Token ilegible: se considera inválido
  return exp <= Date.now();
};

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: localStorage.getItem('token') || null,
    role: localStorage.getItem('role') || null,
    username: localStorage.getItem('username') || null,
  }),
  getters: {
    isAuthenticated: (state) => !!state.token && !isTokenExpired(state.token),
    isTokenExpired: (state) => isTokenExpired(state.token),
    isAdmin: (state) => state.role === 'ADMIN',
    isLaboratorio: (state) => state.role === 'LABORATORIO',
    isGeotecnia: (state) => state.role === 'GEOTECNIA',
    // Por ahora Laboratorio y Geotecnia solo pueden ver el módulo de Canchas
    isCanchasOnly: (state) => ['LABORATORIO', 'GEOTECNIA'].includes(state.role),
    canApproveCancha: (state) => ['ADMIN', 'LABORATORIO', 'GEOTECNIA'].includes(state.role),
  },
  actions: {
    async login(username, password) {
      try {
        const response = await api.post('/api/v1/auth/authenticate', {
          username,
          password,
        });
        this.token = response.data.token;
        this.role = response.data.role;
        this.username = username;
        localStorage.setItem('token', this.token);
        localStorage.setItem('role', this.role);
        localStorage.setItem('username', this.username);
        return true;
      } catch (error) {
        console.error('Login error:', error);
        return false;
      }
    },
    logout() {
      this.token = null;
      this.role = null;
      this.username = null;
      localStorage.removeItem('token');
      localStorage.removeItem('role');
      localStorage.removeItem('username');
    },
  },
});
