<template>
  <button
    v-if="!mobileOpen"
    class="sidebar-toggle"
    @click="mobileOpen = true"
    aria-label="Abrir menú de navegación"
    title="Menú"
  >
    ☰
  </button>

  <div v-if="mobileOpen" class="sidebar-overlay" @click="mobileOpen = false"></div>

  <aside class="app-sidebar" :class="{ open: mobileOpen }">
    <button
      v-if="mobileOpen"
      class="sidebar-close"
      @click="mobileOpen = false"
      aria-label="Cerrar menú"
      title="Cerrar"
    >✕</button>

    <div class="sidebar-brand" @click="navigateToHome">
      <div class="brand-icon">🚜</div>
      <div class="brand-text">
        <span class="brand-title">QH RELAVERA</span>
        <span class="brand-subtitle">Gestión Operacional</span>
      </div>
    </div>

    <nav class="sidebar-links">
      <router-link v-if="!authStore.isCanchasOnly" :to="homePath" class="nav-item" :class="{ active: isHomeActive }">
        <span class="nav-icon">🚜</span>
        <span class="nav-label">Equipos</span>
      </router-link>

      <div class="nav-group">
        <div class="nav-group-label">
          <span class="nav-icon">📊</span>
          <span>Canchas</span>
        </div>
        <router-link to="/canchas/principal" class="nav-item nav-subitem" active-class="active">
          <span class="sub-dot"></span>
          <span class="nav-label">Dique Principal</span>
        </router-link>
        <router-link to="/canchas/lateral" class="nav-item nav-subitem" active-class="active">
          <span class="sub-dot"></span>
          <span class="nav-label">Dique Lateral</span>
        </router-link>
      </div>

      <router-link v-if="!authStore.isCanchasOnly" to="/personal" class="nav-item" active-class="active">
        <span class="nav-icon">👥</span>
        <span class="nav-label">Personal</span>
      </router-link>

      <router-link v-if="!authStore.isCanchasOnly" to="/pendientes" class="nav-item" active-class="active">
        <span class="nav-icon">📌</span>
        <span class="nav-label">Pendientes</span>
      </router-link>

      <router-link v-if="!authStore.isCanchasOnly" to="/reporte" class="nav-item" active-class="active">
        <span class="nav-icon">📈</span>
        <span class="nav-label">Producción</span>
      </router-link>

      <router-link v-if="!authStore.isCanchasOnly" to="/satelite" class="nav-item" active-class="active">
        <span class="nav-icon">🛰️</span>
        <span class="nav-label">Satélite</span>
      </router-link>

      <router-link v-if="authStore.isAdmin" to="/usuarios" class="nav-item" active-class="active">
        <span class="nav-icon">👤</span>
        <span class="nav-label">Usuarios</span>
      </router-link>
    </nav>

    <div class="sidebar-footer">
      <div class="user-badge">
        <span class="user-avatar">👤</span>
        <div class="user-details">
          <span class="user-name">{{ authStore.username || 'Usuario' }}</span>
          <span class="role-chip" :class="authStore.role ? authStore.role.toLowerCase() : 'user'">
            {{ authStore.role || 'USER' }}
          </span>
        </div>
      </div>

      <button @click="openPasswordModal" class="btn-password" title="Cambiar mi contraseña">
        <span class="logout-icon">🔑</span>
        <span class="logout-text">Cambiar contraseña</span>
      </button>

      <button @click="handleLogout" class="btn-logout" title="Cerrar Sesión">
        <span class="logout-icon">🚪</span>
        <span class="logout-text">Cerrar Sesión</span>
      </button>
    </div>
  </aside>

  <ChangePasswordModal v-if="passwordModalOpen" @close="passwordModalOpen = false" />
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { useAuthStore } from '../stores/auth';
import { useRouter, useRoute } from 'vue-router';
import ChangePasswordModal from './ChangePasswordModal.vue';

const authStore = useAuthStore();
const router = useRouter();
const route = useRoute();

const mobileOpen = ref(false);
const passwordModalOpen = ref(false);

const openPasswordModal = () => {
  mobileOpen.value = false;
  passwordModalOpen.value = true;
};

const homePath = computed(() => {
  if (authStore.isCanchasOnly) return '/canchas/principal';
  return authStore.isAdmin ? '/admin' : '/';
});

const isHomeActive = computed(() => {
  return route.path === '/' || route.path === '/admin';
});

const navigateToHome = () => {
  mobileOpen.value = false;
  router.push(homePath.value);
};

const handleLogout = () => {
  mobileOpen.value = false;
  authStore.logout();
  router.push('/login');
};

// Cerrar el menú móvil al cambiar de ruta
watch(() => route.path, () => {
  mobileOpen.value = false;
});
</script>

<style scoped>
.app-sidebar {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  width: 240px;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  background: #ffffff;
  border-right: 1px solid #e2e8f0;
  box-shadow: 2px 0 12px rgba(15, 23, 42, 0.05);
  padding: 1rem 0.85rem;
  z-index: 1100;
  overflow-y: auto;
  box-sizing: border-box;
}

.sidebar-brand {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  cursor: pointer;
  user-select: none;
  padding: 0.35rem 0.3rem 0.75rem;
  border-bottom: 1px solid #f1f5f9;
}

.brand-icon {
  font-size: 1.5rem;
  background: #f1f5f9;
  padding: 0.3rem 0.45rem;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  flex-shrink: 0;
}

.brand-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.brand-title {
  font-size: 1rem;
  font-weight: 800;
  color: #0f172a;
  letter-spacing: -0.02em;
  line-height: 1.1;
}

.brand-subtitle {
  font-size: 0.64rem;
  font-weight: 600;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin-top: 0.15rem;
}

.sidebar-links {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.6rem 0.75rem;
  border-radius: 9px;
  text-decoration: none;
  font-size: 0.9rem;
  font-weight: 600;
  color: #475569;
  transition: all 0.18s ease;
  white-space: nowrap;
}

.nav-item:hover {
  color: #1e293b;
  background: #f1f5f9;
}

.nav-item.active {
  background: #4f46e5;
  color: #ffffff;
  box-shadow: 0 2px 6px rgba(79, 70, 229, 0.25);
}

.nav-icon {
  font-size: 1.05rem;
  width: 1.4rem;
  text-align: center;
  flex-shrink: 0;
}

.nav-group {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.nav-group-label {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.5rem 0.75rem 0.25rem;
  font-size: 0.9rem;
  font-weight: 700;
  color: #334155;
}

.nav-subitem {
  padding: 0.45rem 0.75rem 0.45rem 1.05rem;
  font-size: 0.84rem;
  font-weight: 600;
  gap: 0.55rem;
}

.sub-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #cbd5e1;
  flex-shrink: 0;
  transition: background 0.18s;
}

.nav-subitem.active .sub-dot,
.nav-subitem:hover .sub-dot {
  background: currentColor;
}

.sidebar-footer {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding-top: 0.75rem;
  border-top: 1px solid #f1f5f9;
}

.user-badge {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  background: #f8fafc;
  padding: 0.5rem 0.65rem;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  min-width: 0;
}

.user-avatar {
  font-size: 0.95rem;
  flex-shrink: 0;
}

.user-details {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
}

.user-name {
  font-size: 0.82rem;
  font-weight: 700;
  color: #1e293b;
  line-height: 1.15;
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.role-chip {
  font-size: 0.6rem;
  font-weight: 800;
  text-transform: uppercase;
  padding: 0.08rem 0.32rem;
  border-radius: 4px;
  letter-spacing: 0.04em;
  margin-top: 0.15rem;
}

.role-chip.admin {
  background: #e0e7ff;
  color: #4338ca;
}

.role-chip.user {
  background: #e2e8f0;
  color: #475569;
}

.role-chip.operaciones {
  background: #ffedd5;
  color: #c2410c;
}

.role-chip.geotecnia {
  background: #ccfbf1;
  color: #0f766e;
}

.role-chip.laboratorio {
  background: #ede9fe;
  color: #6d28d9;
}

.btn-logout {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  background: #fef2f2;
  color: #dc2626;
  border: 1px solid #fecaca;
  padding: 0.55rem 0.75rem;
  border-radius: 9px;
  font-weight: 700;
  font-size: 0.82rem;
  cursor: pointer;
  transition: all 0.2s ease;
  width: 100%;
}

.btn-logout:hover {
  background: #dc2626;
  color: #ffffff;
  border-color: #dc2626;
}

.btn-password {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  background: #eef2ff;
  color: #4338ca;
  border: 1px solid #c7d2fe;
  padding: 0.55rem 0.75rem;
  border-radius: 9px;
  font-weight: 700;
  font-size: 0.82rem;
  cursor: pointer;
  transition: all 0.2s ease;
  width: 100%;
}

.btn-password:hover {
  background: #4f46e5;
  color: #ffffff;
  border-color: #4f46e5;
}

/* Botón hamburguesa, cierre y overlay solo en móvil/tablet */
.sidebar-toggle,
.sidebar-close,
.sidebar-overlay {
  display: none;
}

@media (max-width: 900px) {
  .app-sidebar {
    transform: translateX(-105%);
    transition: transform 0.25s ease;
    width: 250px;
  }

  .app-sidebar.open {
    transform: translateX(0);
  }

  .sidebar-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    position: fixed;
    top: 0.65rem;
    left: 0.65rem;
    z-index: 1200;
    width: 40px;
    height: 40px;
    border-radius: 10px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #0f172a;
    font-size: 1.15rem;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.12);
  }

  .sidebar-close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    position: absolute;
    top: 0.8rem;
    right: 0.6rem;
    width: 30px;
    height: 30px;
    border-radius: 8px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    color: #475569;
    font-size: 0.85rem;
    cursor: pointer;
    z-index: 2;
  }

  .sidebar-brand {
    padding-right: 2rem;
  }

  .sidebar-overlay {
    display: block;
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.45);
    z-index: 1050;
  }
}
</style>
