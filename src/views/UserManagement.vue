<template>
  <div class="user-management-view">
    <AppNavbar />

    <div class="view-container">
      <div class="header-section">
        <div class="header-title">
          <span class="icon">👥</span>
          <div>
            <h1>Gestión de Usuarios</h1>
            <p class="subtitle">Creación de perfiles de acceso y listado de usuarios registrados</p>
          </div>
        </div>
      </div>

      <div class="content-grid">
        <!-- Crear usuario -->
        <div class="form-card">
          <div class="card-header">
            <h2>Crear Nuevo Usuario</h2>
            <p>Define las credenciales y el nivel de acceso del nuevo usuario.</p>
          </div>

          <form @submit.prevent="createUser" class="user-form">
            <div class="form-group">
              <label for="username">Nombre de Usuario</label>
              <div class="input-wrapper">
                <span class="input-icon">👤</span>
                <input 
                  type="text" 
                  id="username" 
                  v-model="newUser.username" 
                  placeholder="ej. luis.perez" 
                  required 
                />
              </div>
            </div>

            <div class="form-group">
              <label for="password">Contraseña</label>
              <div class="input-wrapper">
                <span class="input-icon">🔑</span>
                <input 
                  type="password" 
                  id="password" 
                  v-model="newUser.password" 
                  placeholder="••••••••" 
                  required 
                />
              </div>
            </div>

            <div class="form-group">
              <label for="role">Rol / Nivel de Acceso</label>
              <div class="input-wrapper">
                <span class="input-icon">🛡️</span>
                <select id="role" v-model="newUser.role" required>
                  <option value="USER">Usuario Común</option>
                  <option value="OPERACIONES">Operaciones</option>
                  <option value="GEOTECNIA">Geotecnia</option>
                  <option value="LABORATORIO">Laboratorio</option>
                  <option value="ADMIN">Administrador</option>
                </select>
              </div>
            </div>

            <button class="btn-submit" type="submit" :disabled="isLoading">
              <span v-if="isLoading" class="spinner"></span>
              <span v-else>Crear Usuario</span>
            </button>

            <p v-if="draftRestored" class="draft-hint">
              ℹ️ Recuperamos el usuario y rol que habías ingresado. Vuelve a escribir la contraseña para crearlo.
            </p>
          </form>

          <transition name="fade">
            <div v-if="message" :class="['alert-message', isSuccess ? 'alert-success' : 'alert-error']">
              <span class="alert-icon">{{ isSuccess ? '✅' : '❌' }}</span>
              <span class="alert-text">{{ message }}</span>
            </div>
          </transition>
        </div>

        <!-- Listado de usuarios -->
        <div class="list-card">
          <div class="list-header">
            <div>
              <h2>Usuarios Creados</h2>
              <p>Cuentas registradas en el sistema.</p>
            </div>
            <div class="list-header-right">
              <span class="users-count">{{ filteredUsers.length }} de {{ users.length }}</span>
              <button
                type="button"
                class="btn-refresh"
                :disabled="loadingUsers"
                title="Recargar la lista de usuarios"
                @click="loadUsers"
              >
                {{ loadingUsers ? '⏳' : '🔄' }} Actualizar
              </button>
            </div>
          </div>

          <div class="list-tools">
            <div class="list-search">
              <span class="search-icon">🔍</span>
              <input
                v-model="userSearch"
                type="text"
                class="search-input"
                placeholder="Buscar por usuario o rol..."
              />
              <button
                v-if="userSearch"
                type="button"
                class="btn-clear-search"
                title="Limpiar búsqueda"
                @click="userSearch = ''"
              >✕</button>
            </div>
          </div>

          <div v-if="loadingUsers && users.length === 0" class="list-state">
            ⏳ Cargando usuarios...
          </div>

          <div v-else-if="usersError" class="list-state list-error">
            ⚠️ {{ usersError }}
            <button type="button" class="btn-retry" @click="loadUsers">Reintentar</button>
          </div>

          <div v-else-if="filteredUsers.length === 0" class="list-state">
            <span class="empty-icon">🗂️</span>
            <span v-if="users.length === 0">Aún no hay usuarios registrados.</span>
            <span v-else>No hay usuarios que coincidan con la búsqueda.</span>
          </div>

          <div v-else class="users-table-wrap">
            <table class="users-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Usuario</th>
                  <th>Rol / Nivel de acceso</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="u in filteredUsers" :key="u.id">
                  <td class="td-id">{{ u.id }}</td>
                  <td>
                    <div class="user-cell">
                      <span class="user-avatar">{{ (u.username || '?').charAt(0).toUpperCase() }}</span>
                      <span class="user-cell-name">{{ u.username }}</span>
                      <span v-if="u.username === authStore.username" class="you-tag">Tú</span>
                    </div>
                  </td>
                  <td>
                    <span class="role-badge" :class="roleClass(u.role)">{{ roleLabel(u.role) }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <p class="list-footnote">
            🔑 Cada usuario puede cambiar su contraseña desde el botón «Cambiar contraseña» en el menú lateral.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import api from '../api';
import { useAuthStore } from '../stores/auth';
import AppNavbar from '../components/AppNavbar.vue';

const router = useRouter();
const authStore = useAuthStore();

const DRAFT_KEY = 'user_create_draft';

const newUser = reactive({
  username: '',
  password: '',
  role: 'USER'
});

const isLoading = ref(false);
const message = ref('');
const isSuccess = ref(false);
const draftRestored = ref(false);

// Listado de usuarios
const users = ref([]);
const loadingUsers = ref(false);
const usersError = ref('');
const userSearch = ref('');

const ROLE_LABELS = {
  USER: 'Usuario Común',
  OPERACIONES: 'Operaciones',
  GEOTECNIA: 'Geotecnia',
  LABORATORIO: 'Laboratorio',
  ADMIN: 'Administrador'
};

const roleLabel = (role) => ROLE_LABELS[role] || role || 'Sin rol';
const roleClass = (role) => (role ? String(role).toLowerCase() : 'user');

const filteredUsers = computed(() => {
  const q = userSearch.value.trim().toLowerCase();
  if (!q) return users.value;
  return users.value.filter(u =>
    (u.username || '').toLowerCase().includes(q)
    || (u.role || '').toLowerCase().includes(q)
    || roleLabel(u.role).toLowerCase().includes(q)
  );
});

const loadUsers = async () => {
  loadingUsers.value = true;
  usersError.value = '';
  try {
    const { data } = await api.get('/api/v1/users');
    users.value = Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Error cargando usuarios:', error);
    const status = error.response?.status;
    if (status === 401) {
      // El interceptor de api.js ya cierra sesión y redirige al login.
      return;
    }
    usersError.value = error.response?.data?.message
      || 'No se pudo cargar la lista de usuarios.';
  } finally {
    loadingUsers.value = false;
  }
};

const saveDraft = () => {
  try {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify({
      username: newUser.username,
      role: newUser.role
    }));
  } catch (e) { /* sin almacenamiento */ }
};

const clearDraft = () => {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch (e) { /* sin almacenamiento */ }
};

const VALID_ROLES = ['USER', 'OPERACIONES', 'GEOTECNIA', 'LABORATORIO', 'ADMIN'];

onMounted(() => {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (raw) {
      const draft = JSON.parse(raw);
      if (draft && typeof draft.username === 'string') newUser.username = draft.username;
      if (draft && typeof draft.role === 'string') {
        // Borradores antiguos podían guardar el rol OPERADOR (hoy OPERACIONES)
        const role = draft.role === 'OPERADOR' ? 'OPERACIONES' : draft.role;
        if (VALID_ROLES.includes(role)) newUser.role = role;
      }
      draftRestored.value = true;
    }
  } catch (e) {
    // borrador inválido: se ignora
  }
  clearDraft();
  loadUsers();
});

const createUser = async () => {
  errorReset();
  const username = (newUser.username || '').trim();

  // Si la sesión expiró mientras se llenaba el formulario, no perder los datos:
  // guardar borrador y pedir re-login para volver a /usuarios.
  if (!authStore.isAuthenticated || authStore.isTokenExpired) {
    saveDraft();
    try {
      sessionStorage.setItem('session_flash', 'Tu sesión expiró. Inicia sesión nuevamente para crear el usuario.');
    } catch (e) { /* sin almacenamiento */ }
    router.push({ name: 'Login', query: { expired: '1', redirect: '/usuarios' } });
    return;
  }

  isLoading.value = true;
  message.value = '';
  saveDraft();
  try {
    await api.post('/api/v1/auth/register', {
      username,
      password: newUser.password,
      role: newUser.role
    });
    clearDraft();
    draftRestored.value = false;
    message.value = `El usuario "${username}" ha sido creado exitosamente.`;
    isSuccess.value = true;

    // Reiniciar formulario
    Object.assign(newUser, {
      username: '',
      password: '',
      role: 'USER'
    });

    // Refrescar el listado de usuarios creados
    loadUsers();
  } catch (error) {
    console.error('Error creating user:', error);
    const status = error.response?.status;
    if (status === 401) {
      // El interceptor de api.js ya guardó el mensaje y redirige al login.
      // Se conserva el borrador para restaurar usuario y rol tras iniciar sesión.
      return;
    }
    clearDraft();
    const data = error.response?.data;
    message.value = (typeof data === 'string' ? data : (data?.message || data?.error))
      || 'Error al intentar registrar al usuario. Inténtalo de nuevo.';
    isSuccess.value = false;
  } finally {
    isLoading.value = false;
  }
};

const errorReset = () => {
  message.value = '';
  isSuccess.value = false;
};
</script>

<style scoped>
.user-management-view {
  min-height: 100vh;
  background: var(--bg-light);
  padding-bottom: 3rem;
}

.view-container {
  padding: 0 1.5rem;
  max-width: 1180px;
  margin: 0 auto;
}

.header-section {
  border-bottom: 1px solid var(--card-border);
  padding-bottom: 1rem;
  margin-bottom: 2rem;
}

.header-title {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.header-title .icon {
  font-size: 2.25rem;
  background: #fff;
  padding: 0.5rem;
  border-radius: 12px;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
  border: 1px solid var(--card-border);
}

.header-title h1 {
  font-size: 1.5rem;
  font-weight: 800;
  margin: 0;
  color: var(--text-main);
  letter-spacing: -0.025em;
}

.subtitle {
  font-size: 0.875rem;
  color: var(--text-muted);
  margin: 0.25rem 0 0 0;
  font-weight: 500;
}

.content-grid {
  display: grid;
  grid-template-columns: minmax(320px, 400px) minmax(0, 1fr);
  gap: 1.25rem;
  align-items: start;
}

.form-card,
.list-card {
  background: var(--card-light);
  padding: 1.75rem;
  border-radius: 20px;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.05), 0 4px 6px -2px rgba(0, 0, 0, 0.025);
  border: 1px solid var(--card-border);
  width: 100%;
  box-sizing: border-box;
  min-width: 0;
}

.card-header {
  margin-bottom: 1.5rem;
  border-bottom: 1px solid #f1f5f9;
  padding-bottom: 1rem;
}

.card-header h2,
.list-header h2 {
  font-size: 1.2rem;
  font-weight: 700;
  color: var(--primary);
  margin: 0 0 0.4rem 0;
}

.card-header p,
.list-header p {
  font-size: 0.84rem;
  color: var(--text-muted);
  margin: 0;
}

.user-form {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.form-group label {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--text-main);
}

.input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.input-icon {
  position: absolute;
  left: 0.85rem;
  font-size: 1.1rem;
  pointer-events: none;
  color: var(--text-muted);
}

input, select {
  width: 100%;
  padding: 0.85rem 0.85rem 0.85rem 2.5rem;
  background: #ffffff;
  border: 1px solid #d1d5db;
  color: var(--text-main);
  border-radius: 10px;
  font-family: inherit;
  font-size: 0.95rem;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  box-sizing: border-box;
}

input:focus, select:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15);
}

.btn-submit {
  padding: 1rem;
  color: white;
  background-color: var(--primary);
  border: none;
  border-radius: 10px;
  cursor: pointer;
  font-weight: 700;
  font-size: 0.95rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  transition: all 0.2s;
  box-shadow: 0 4px 6px -1px rgba(99, 102, 241, 0.2);
  margin-top: 0.5rem;
}

.btn-submit:hover:not(:disabled) {
  background-color: var(--primary-hover);
  transform: translateY(-1px);
  box-shadow: 0 10px 15px -3px rgba(99, 102, 241, 0.3);
}

.btn-submit:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.draft-hint {
  margin: 0;
  padding: 0.55rem 0.75rem;
  border-radius: 9px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1d4ed8;
  font-size: 0.8rem;
  font-weight: 600;
}

/* Spinner animado */
.spinner {
  width: 20px;
  height: 20px;
  border: 3px solid rgba(255, 255, 255, 0.3);
  border-radius: 50%;
  border-top-color: #fff;
  animation: spin 0.8s ease-in-out infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Alertas */
.alert-message {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0.9rem;
  border-radius: 10px;
  margin-top: 1.25rem;
  font-size: 0.88rem;
  font-weight: 600;
  border: 1px solid transparent;
}

.alert-success {
  background-color: #ecfdf5;
  color: #065f46;
  border-color: #a7f3d0;
}

.alert-error {
  background-color: #fef2f2;
  color: #991b1b;
  border-color: #fecaca;
}

.alert-icon {
  font-size: 1.1rem;
}

.alert-text {
  line-height: 1.35;
  word-break: break-word;
}

/* Transición fade */
.fade-enter-active, .fade-leave-active {
  transition: opacity 0.3s ease;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
}

/* ===== Listado de usuarios ===== */
.list-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  border-bottom: 1px solid #f1f5f9;
  padding-bottom: 1rem;
  margin-bottom: 1rem;
}

.list-header-right {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.users-count {
  font-size: 0.72rem;
  font-weight: 700;
  color: #475569;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  border-radius: 50px;
  padding: 0.22rem 0.6rem;
  white-space: nowrap;
}

.btn-refresh {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  background: #eef2ff;
  color: #4338ca;
  border: 1px solid #c7d2fe;
  border-radius: 8px;
  padding: 0.32rem 0.65rem;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
}

.btn-refresh:hover:not(:disabled) {
  background: #4f46e5;
  border-color: #4f46e5;
  color: #fff;
}

.btn-refresh:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.list-tools {
  margin-bottom: 0.85rem;
}

.list-search {
  position: relative;
  display: flex;
  align-items: center;
}

.search-icon {
  position: absolute;
  left: 0.65rem;
  font-size: 0.8rem;
  opacity: 0.7;
  pointer-events: none;
}

.search-input {
  width: 100%;
  padding: 0.5rem 2rem 0.5rem 2rem;
  border: 1px solid #cbd5e1;
  border-radius: 9px;
  font-size: 0.82rem;
  color: #0f172a;
  background: #f8fafc;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.15s, background 0.15s;
}

.search-input:focus {
  border-color: #818cf8;
  background: #fff;
  box-shadow: 0 0 0 3px rgba(129, 140, 248, 0.15);
}

.btn-clear-search {
  position: absolute;
  right: 0.5rem;
  border: none;
  background: transparent;
  color: #64748b;
  cursor: pointer;
  font-size: 0.75rem;
  padding: 0.15rem 0.25rem;
}

.list-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  text-align: center;
  padding: 1.75rem 1rem;
  color: #64748b;
  font-size: 0.85rem;
  font-weight: 600;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 12px;
}

.list-state.list-error {
  color: #991b1b;
  background: #fef2f2;
  border-color: #fecaca;
}

.empty-icon {
  font-size: 1.6rem;
}

.btn-retry {
  background: #fff;
  border: 1px solid #fca5a5;
  color: #b91c1c;
  border-radius: 8px;
  padding: 0.3rem 0.7rem;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
}

.users-table-wrap {
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  overflow-x: auto;
  background: #fff;
}

.users-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.84rem;
  color: #334155;
}

.users-table thead th {
  text-align: left;
  padding: 0.55rem 0.75rem;
  font-size: 0.64rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #94a3b8;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  white-space: nowrap;
}

.users-table tbody td {
  padding: 0.55rem 0.75rem;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
}

.users-table tbody tr:last-child td {
  border-bottom: none;
}

.users-table tbody tr:nth-child(even) {
  background: #fafbfd;
}

.users-table tbody tr:hover {
  background: #eef2ff;
}

.td-id {
  width: 48px;
  color: #94a3b8;
  font-size: 0.76rem;
  font-variant-numeric: tabular-nums;
}

.user-cell {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}

.user-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #e0e7ff;
  color: #4338ca;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.78rem;
  font-weight: 800;
  flex-shrink: 0;
}

.user-cell-name {
  font-weight: 700;
  color: #0f172a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.you-tag {
  font-size: 0.6rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #15803d;
  background: #dcfce7;
  border: 1px solid #86efac;
  border-radius: 50px;
  padding: 0.06rem 0.4rem;
  flex-shrink: 0;
}

.role-badge {
  display: inline-block;
  max-width: 100%;
  padding: 0.14rem 0.55rem;
  border-radius: 50px;
  font-size: 0.7rem;
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  border: 1px solid transparent;
}

.role-badge.user {
  background: #e2e8f0;
  color: #475569;
  border-color: #cbd5e1;
}

.role-badge.operaciones {
  background: #ffedd5;
  color: #c2410c;
  border-color: #fed7aa;
}

.role-badge.geotecnia {
  background: #ccfbf1;
  color: #0f766e;
  border-color: #99f6e4;
}

.role-badge.laboratorio {
  background: #ede9fe;
  color: #6d28d9;
  border-color: #ddd6fe;
}

.role-badge.admin {
  background: #e0e7ff;
  color: #4338ca;
  border-color: #c7d2fe;
}

.list-footnote {
  margin: 0.85rem 0 0 0;
  font-size: 0.74rem;
  line-height: 1.4;
  color: #64748b;
}

@media (max-width: 900px) {
  .content-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 768px) {
  .view-container { padding: 0 1rem; }
  .form-card, .list-card { padding: 1.35rem 1.15rem; border-radius: 16px; }
  .header-title .icon { font-size: 1.75rem; padding: 0.35rem; }
  .header-title h1 { font-size: 1.25rem; }
}
</style>
