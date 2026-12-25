<template>
  <div class="modal-backdrop" @click.self="close">
    <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="change-password-title">
      <div class="modal-header">
        <h3 id="change-password-title">🔑 Cambiar mi contraseña</h3>
        <button class="btn-close" type="button" @click="close" aria-label="Cerrar">✕</button>
      </div>

      <form class="modal-body" @submit.prevent="submit">
        <p class="current-user">
          Cuenta: <b>{{ authStore.username || '—' }}</b>
        </p>

        <div v-if="successMessage" class="alert success">
          ✅ {{ successMessage }}
        </div>
        <div v-else-if="errorMessage" class="alert error">
          ⚠️ {{ errorMessage }}
        </div>

        <template v-if="!successMessage">
          <div class="form-group">
            <label for="cp-current">Contraseña actual</label>
            <input
              id="cp-current"
              v-model="form.currentPassword"
              type="password"
              class="form-control"
              autocomplete="current-password"
              placeholder="Ingresa tu contraseña actual"
              :disabled="saving"
            />
          </div>

          <div class="form-group">
            <label for="cp-new">Nueva contraseña</label>
            <input
              id="cp-new"
              v-model="form.newPassword"
              type="password"
              class="form-control"
              autocomplete="new-password"
              placeholder="Mínimo 6 caracteres"
              :disabled="saving"
            />
          </div>

          <div class="form-group">
            <label for="cp-confirm">Confirmar nueva contraseña</label>
            <input
              id="cp-confirm"
              v-model="form.confirmPassword"
              type="password"
              class="form-control"
              autocomplete="new-password"
              placeholder="Repite la nueva contraseña"
              :disabled="saving"
            />
          </div>

          <p class="hint">
            La nueva contraseña debe tener al menos 6 caracteres y ser diferente a la actual.
            Tu sesión actual seguirá activa.
          </p>
        </template>

        <div class="modal-actions">
          <template v-if="successMessage">
            <button type="button" class="btn-primary" @click="close">Listo</button>
          </template>
          <template v-else>
            <button type="button" class="btn-secondary" @click="close" :disabled="saving">Cancelar</button>
            <button type="submit" class="btn-primary" :disabled="saving">
              {{ saving ? 'Guardando...' : 'Guardar contraseña' }}
            </button>
          </template>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onBeforeUnmount } from 'vue';
import api from '../api';
import { useAuthStore } from '../stores/auth';

const emit = defineEmits(['close']);
const authStore = useAuthStore();

const form = reactive({
  currentPassword: '',
  newPassword: '',
  confirmPassword: ''
});
const saving = ref(false);
const errorMessage = ref('');
const successMessage = ref('');

const close = () => {
  emit('close');
};

const validate = () => {
  if (!form.currentPassword) return 'Ingresa tu contraseña actual.';
  if (!form.newPassword) return 'Ingresa la nueva contraseña.';
  if (form.newPassword.length < 6) return 'La nueva contraseña debe tener al menos 6 caracteres.';
  if (form.newPassword === form.currentPassword) return 'La nueva contraseña debe ser diferente a la actual.';
  if (form.newPassword !== form.confirmPassword) return 'La confirmación no coincide con la nueva contraseña.';
  return '';
};

const submit = async () => {
  if (saving.value) return;
  errorMessage.value = validate();
  if (errorMessage.value) return;

  saving.value = true;
  try {
    await api.post('/api/v1/auth/change-password', {
      currentPassword: form.currentPassword,
      newPassword: form.newPassword
    });
    form.currentPassword = '';
    form.newPassword = '';
    form.confirmPassword = '';
    successMessage.value = 'Tu contraseña se actualizó correctamente.';
  } catch (error) {
    console.error('Error cambiando contraseña:', error);
    const status = error.response?.status;
    if (status === 401) {
      // El interceptor de api.js ya cierra sesión y redirige al login.
      return;
    }
    errorMessage.value = error.response?.data?.message
      || 'No se pudo cambiar la contraseña. Inténtalo de nuevo.';
  } finally {
    saving.value = false;
  }
};

const onKeydown = (e) => {
  if (e.key === 'Escape') close();
};

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(3px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1300;
  padding: 1rem;
}

.modal-card {
  background: #fff;
  border-radius: 14px;
  width: 100%;
  max-width: 440px;
  max-height: 92vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 20px 35px -8px rgba(15, 23, 42, 0.35);
}

.modal-header {
  padding: 0.85rem 1.1rem;
  border-bottom: 1px solid #e2e8f0;
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.modal-header h3 {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 800;
  color: #0f172a;
}

.btn-close {
  background: transparent;
  border: none;
  font-size: 1.05rem;
  cursor: pointer;
  color: #64748b;
  padding: 0.15rem 0.45rem;
  border-radius: 6px;
}

.btn-close:hover {
  background: #e2e8f0;
  color: #0f172a;
}

.modal-body {
  padding: 1rem 1.1rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.current-user {
  margin: 0;
  font-size: 0.78rem;
  color: #475569;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0.45rem 0.65rem;
  word-break: break-word;
}

.alert {
  padding: 0.55rem 0.7rem;
  border-radius: 9px;
  font-size: 0.8rem;
  font-weight: 600;
  border: 1px solid transparent;
}

.alert.error {
  background: #fef2f2;
  border-color: #fecaca;
  color: #991b1b;
}

.alert.success {
  background: #ecfdf5;
  border-color: #a7f3d0;
  color: #065f46;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.form-group label {
  font-size: 0.72rem;
  font-weight: 800;
  color: #475569;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.form-control {
  width: 100%;
  box-sizing: border-box;
  padding: 0.5rem 0.65rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.85rem;
  color: #0f172a;
  background: #fff;
  font-family: inherit;
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}

.form-control:focus {
  border-color: #818cf8;
  box-shadow: 0 0 0 3px rgba(129, 140, 248, 0.15);
}

.form-control:disabled {
  background: #f8fafc;
  opacity: 0.7;
}

.hint {
  margin: 0;
  font-size: 0.7rem;
  line-height: 1.4;
  color: #64748b;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 0.25rem;
}

.btn-primary {
  background: #4f46e5;
  color: #fff;
  border: 1px solid #4f46e5;
  padding: 0.5rem 0.95rem;
  border-radius: 9px;
  font-weight: 700;
  font-size: 0.8rem;
  cursor: pointer;
}

.btn-primary:hover:not(:disabled) {
  background: #4338ca;
  border-color: #4338ca;
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  background: #f8fafc;
  color: #334155;
  border: 1px solid #cbd5e1;
  padding: 0.5rem 0.95rem;
  border-radius: 9px;
  font-weight: 700;
  font-size: 0.8rem;
  cursor: pointer;
}

.btn-secondary:hover:not(:disabled) {
  background: #e2e8f0;
}
</style>
