<template>
  <div v-if="show" class="modal-overlay" @click.self="close">
    <div class="modal-content">
      <div class="modal-header">
        <h2>Editar Cancha {{ cancha.number }}</h2>
        <button class="close-btn" @click="close">×</button>
      </div>
      
      <div class="modal-body" @keyup.enter="save">
        <CanchaCycleSection
          :cancha="localCancha"
          :approving="approving"
          @approve="handleApprove"
        />

        <div v-if="feedback.message" :class="['feedback-banner', feedback.isError ? 'error' : 'success']">
          {{ feedback.message }}
        </div>

        <div class="form-row">
          <div class="form-group flex-1">
            <label>Estado</label>
            <select v-model="formData.status" class="form-control">
              <option
                v-for="status in statusOptions"
                :key="status"
                :value="status"
                :disabled="!canSelectStatus(status)"
              >
                {{ formatStatus(status) }}{{ !canSelectStatus(status) ? ' (Bloqueado)' : '' }}
              </option>
            </select>
          </div>
          <div class="form-group flex-1">
            <label>Altura Actual (m)</label>
            <input type="number" v-model.number="formData.currentHeight" step="0.1" min="1050" max="1220" class="form-control" />
          </div>
        </div>

        <!-- Operador Asignado (solo 1) -->
        <div class="form-group">
          <label>Operador Asignado</label>
          <select v-model="formData.operator" class="form-control">
            <option value="">Sin operador</option>
            <option v-for="op in operatorOptions" :key="op.id" :value="op.name">
              {{ op.code ? op.code + ' - ' + op.name : op.name }}
            </option>
            <option v-if="unlistedOperator" :value="unlistedOperator">
              {{ unlistedOperator }} (no está en la lista)
            </option>
          </select>
        </div>

        <div class="form-group">
          <label>Comentarios</label>
          <textarea v-model="formData.comment" placeholder="..." class="form-control textarea" rows="2"></textarea>
        </div>
      </div>

      <div class="modal-footer">
        <button class="btn-cancel" @click="close" :disabled="loading">Cancelar</button>
        <button class="btn-save" @click="save" :disabled="loading">
          {{ loading ? '...' : 'Guardar Cambios' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue';
import api from '../api';
import { useAuthStore } from '../stores/auth';
import { isStatusTransitionAllowed } from '../utils/canchaColors';
import CanchaCycleSection from './CanchaCycleSection.vue';

const props = defineProps({
  show: Boolean,
  cancha: Object
});

const emit = defineEmits(['close', 'updated']);
const authStore = useAuthStore();

const loading = ref(false);
const approving = ref(false);
const operatorOptions = ref([]);
const localCancha = ref(null);
const feedback = reactive({ message: '', isError: false });

const formData = reactive({
  status: '',
  currentHeight: 0,
  comment: '',
  operator: ''
});

// Valor de operador guardado que no coincide exactamente con la lista actual
// (datos antiguos, nombre editado o varios operadores en un mismo texto).
const unlistedOperator = computed(() => {
  const value = (formData.operator || '').trim();
  if (!value) return '';
  const exists = operatorOptions.value.some(
    op => (op.name || '').trim().toLowerCase() === value.toLowerCase()
  );
  return exists ? '' : value;
});

const resolveOperatorName = (rawName) => {
  const raw = (rawName || '').trim();
  if (!raw) return '';
  const match = operatorOptions.value.find(
    op => (op.name || '').trim().toLowerCase() === raw.toLowerCase()
  );
  return match ? match.name : raw;
};

const statusOptions = [
  'POR_CICLONEAR', 'CICLONEANDO', 'DRENANDO', 'POR_PREPARAR_BERMA',
  'POR_COMPACTAR', 'COMPACTADO', 'STAND_BY', 'OBSERVADA'
];

const canSelectStatus = (candidate) => {
  return isStatusTransitionAllowed(localCancha.value?.status, candidate, localCancha.value, authStore.role);
};

const fetchOptions = async () => {
  try {
    const ops = await api.get('/api/v1/operators');
    operatorOptions.value = ops.data;
    // Si el operador ya cargado coincide con la lista, usar el nombre canónico
    if (formData.operator) {
      formData.operator = resolveOperatorName(formData.operator);
    }
  } catch (e) { console.error(e); }
};

onMounted(fetchOptions);

watch(() => props.cancha, (newVal) => {
  feedback.message = '';
  feedback.isError = false;
  if (newVal) {
    localCancha.value = { ...newVal };
    formData.status = newVal.status;
    formData.currentHeight = newVal.currentHeight;
    formData.comment = newVal.comment || '';
    
    // Un solo operador por cancha: se conserva el texto completo
    // (los nombres pueden incluir coma, p. ej. "APELLIDO, NOMBRE").
    formData.operator = resolveOperatorName(newVal.operatorName);
  }
}, { immediate: true });

const formatStatus = (status) => status.replace(/_/g, ' ');
const close = () => { if (!loading.value && !approving.value) emit('close'); };

const handleApprove = async (area) => {
  if (!localCancha.value) return;
  approving.value = true;
  feedback.message = '';
  try {
    const res = await api.post(`/api/v1/canchas/${localCancha.value.id}/approve`, { area });
    const updated = res.data.cancha;
    localCancha.value = { ...updated };
    formData.status = updated.status;
    emit('updated');
    if (res.data.promoted) {
      emit('close');
    } else {
      feedback.isError = false;
      feedback.message = res.data.message || 'Aprobación registrada.';
    }
  } catch (error) {
    feedback.isError = true;
    feedback.message = error.response?.data?.message || 'Error al registrar la aprobación.';
  } finally {
    approving.value = false;
  }
};

const save = async () => {
  loading.value = true;
  feedback.message = '';
  try {
    const payload = {
      status: formData.status,
      currentHeight: formData.currentHeight,
      comment: formData.comment,
      operatorName: formData.operator || ''
    };

    await api.put(`/api/v1/canchas/${props.cancha.id}`, payload);
    emit('updated');
    emit('close');
  } catch (error) {
    feedback.isError = true;
    feedback.message = error.response?.data?.message || 'Error al guardar';
  } finally {
    loading.value = false;
  }
};
</script>

<style scoped>
.modal-overlay { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(15, 23, 42, 0.7); display: flex; align-items: center; justify-content: center; z-index: 2000; backdrop-filter: blur(4px); }
.modal-content { background: white; width: 92%; max-width: 520px; max-height: 90vh; display: flex; flex-direction: column; border-radius: 20px; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25); overflow: hidden; }
.modal-header { padding: 1.25rem 1.5rem; background: #f8fafc; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; }
.modal-header h2 { margin: 0; font-size: 1.15rem; font-weight: 800; color: #1e293b; }
.close-btn { background: none; border: none; font-size: 1.5rem; cursor: pointer; color: #64748b; }
.modal-body { padding: 1.5rem; display: flex; flex-direction: column; gap: 1rem; overflow-y: auto; flex: 1; }
.form-row { display: flex; gap: 0.75rem; }
.flex-1 { flex: 1; }
.form-group { display: flex; flex-direction: column; gap: 0.4rem; }
.form-group label { font-size: 0.75rem; font-weight: 700; color: #64748b; text-transform: uppercase; }
.form-control { padding: 0.65rem; border: 1px solid #d1d5db; border-radius: 10px; font-size: 0.88rem; font-family: inherit; outline: none; }
.form-control:focus { border-color: #6366f1; box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1); }
.textarea { resize: vertical; }
.modal-footer { padding: 1rem 1.5rem; background: #f8fafc; border-top: 1px solid #e2e8f0; display: flex; justify-content: flex-end; gap: 1rem; }
.btn-cancel { background: white; color: #64748b; border: 1px solid #e2e8f0; padding: 0.65rem 1.25rem; border-radius: 10px; font-weight: 700; cursor: pointer; }
.btn-save { background: #6366f1; color: white; border: none; padding: 0.65rem 1.25rem; border-radius: 10px; font-weight: 700; cursor: pointer; }
.feedback-banner { padding: 0.6rem 0.85rem; border-radius: 10px; font-size: 0.82rem; font-weight: 600; }
.feedback-banner.success { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
.feedback-banner.error { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }

@media (max-width: 576px) {
  .modal-content { width: 95%; border-radius: 16px; }
  .modal-body { padding: 1.25rem 1rem; }
  .form-row { flex-direction: column; gap: 0.75rem; }
}
</style>
