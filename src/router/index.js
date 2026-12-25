import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import Login from '../views/Login.vue';
import AdminPanel from '../views/AdminPanel.vue';
import UserDashboard from '../views/UserDashboard.vue';
import CanchasView from '../views/CanchasView.vue';
import PersonalView from '../views/PersonalView.vue';
import PendientesView from '../views/PendientesView.vue';
import UserManagement from '../views/UserManagement.vue';
import ReporteView from '../views/ReporteView.vue';
import SatelliteView from '../views/SatelliteView.vue';

const routes = [
  { 
    path: '/login', 
    component: Login, 
    name: 'Login',
    meta: { requiresAuth: false }
  },
  { 
    path: '/admin', 
    component: AdminPanel,
    name: 'Admin',
    meta: { requiresAuth: true, role: 'ADMIN' }
  },
  {
    path: '/canchas',
    redirect: { name: 'CanchasPrincipal' }
  },
  {
    path: '/canchas/principal',
    component: CanchasView,
    name: 'CanchasPrincipal',
    meta: { requiresAuth: true, dique: 'principal' }
  },
  {
    path: '/canchas/lateral',
    component: CanchasView,
    name: 'CanchasLateral',
    meta: { requiresAuth: true, dique: 'lateral' }
  },
  {
    path: '/personal',
    component: PersonalView,
    name: 'Personal',
    meta: { requiresAuth: true }
  },
  {
    path: '/pendientes',
    component: PendientesView,
    name: 'Pendientes',
    meta: { requiresAuth: true }
  },
  {
    path: '/reporte',
    component: ReporteView,
    name: 'Reporte',
    meta: { requiresAuth: true }
  },
  {
    path: '/satelite',
    component: SatelliteView,
    name: 'Satelite',
    meta: { requiresAuth: true }
  },
  {
    path: '/usuarios',
    component: UserManagement,
    name: 'UserManagement',
    meta: { requiresAuth: true, role: 'ADMIN' }
  },
  { 
    path: '/', 
    component: UserDashboard,
    name: 'User',
    meta: { requiresAuth: true, role: 'USER' }
  },
  // Redirección para rutas no encontradas
  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

// GUARD GLOBAL: Revisa la sesión antes de cada navegación
router.beforeEach((to, from, next) => {
  const authStore = useAuthStore();
  const userRole = authStore.role;

  // Token presente pero expirado o ilegible: limpiar sesión y avisar en el login
  if (authStore.token && !authStore.isAuthenticated) {
    authStore.logout();
    if (to.name !== 'Login') {
      try {
        sessionStorage.setItem('session_flash', 'Tu sesión expiró. Inicia sesión nuevamente.');
      } catch (e) { /* sin almacenamiento */ }
      return next({ name: 'Login', query: { expired: '1', redirect: to.fullPath } });
    }
  }

  const isAuthenticated = authStore.isAuthenticated;

  // 1. Si la ruta requiere autenticación y no está logueado -> Al Login (recordando destino)
  if (to.meta.requiresAuth && !isAuthenticated) {
    const query = {};
    if (to.fullPath && to.fullPath !== '/' && to.name !== 'Login') query.redirect = to.fullPath;
    return next({ name: 'Login', query });
  }

  // 2. Si ya está logueado e intenta ir al Login -> Redirigir según su rol
  if (to.name === 'Login' && isAuthenticated) {
    if (userRole === 'ADMIN') return next({ name: 'Admin' });
    if (authStore.isCanchasOnly) return next({ name: 'CanchasPrincipal' });
    return next({ name: 'User' });
  }

  // 2.5. Laboratorio y Geotecnia solo pueden acceder al módulo de Canchas
  const CANCHAS_ONLY_ROUTES = ['CanchasPrincipal', 'CanchasLateral'];
  if (isAuthenticated && authStore.isCanchasOnly && !CANCHAS_ONLY_ROUTES.includes(to.name)) {
    return next({ name: 'CanchasPrincipal' });
  }

  // 3. Protección de rutas por Rol (Admin solo a Admin, User no a Admin)
  if (to.meta.role === 'ADMIN' && userRole !== 'ADMIN') {
    return next(authStore.isCanchasOnly ? { name: 'CanchasPrincipal' } : { name: 'User' });
  }

  // 4. Si un ADMIN intenta entrar a la vista de USER (Dashboard simple),
  // decidimos si dejarlo pasar o mandarlo a su panel pro.
  if (to.name === 'User' && userRole === 'ADMIN') {
    return next({ name: 'Admin' });
  }

  next();
});

export default router;
