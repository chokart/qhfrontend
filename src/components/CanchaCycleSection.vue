<template>
  <div class="cycle-section">
    <!-- Barra de progreso del ciclo -->
    <div class="cycle-steps">
      <div
        v-for="(step, idx) in CANCHA_CYCLE"
        :key="step"
        :class="['cycle-step', stepStateClass(idx, step)]"
        :title="formatStatusText(step)"
      >
        <span class="step-dot">{{ idx + 1 }}</span>
        <span class="step-name">{{ shortStepLabel(step) }}</span>
      </div>
    </div>

    <div class="cycle-hint" v-if="cycleHint">
      {{ cycleHint }}
    </div>

    <!-- Panel de Pase / Aprobación cuando está COMPACTADO -->
    <div v-if="cancha?.status === 'COMPACTADO'" class="approval-box">
      <div class="approval-header">
        <span class="approval-title">🔐 Pase para volver a POR CICLONEAR</span>
        <span class="approval-count">{{ approvalCount }}/2 aprobaciones</span>
      </div>

      <div class="approval-grid">
        <div :class="['approval-card', { approved: localLabApproved }]">
          <div class="area-info">
            <span class="area-icon">🧪</span>
            <div>
              <div class="area-name">Laboratorio</div>
              <div class="area-status">
                <template v-if="localLabApproved">
                  ✅ Aprobado{{ localLabBy ? ` por ${localLabBy}` : '' }}
                </template>
                <template v-else>⏳ Pendiente</template>
              </div>
            </div>
          </div>
          <button
            v-if="!localLabApproved && (authStore.isLaboratorio || authStore.isAdmin)"
            type="button"
            class="btn-approve"
            :disabled="approving"
            @click="$emit('approve', 'LABORATORIO')"
          >
            {{ approving ? '...' : 'Dar pase Lab' }}
          </button>
        </div>

        <div :class="['approval-card', { approved: localGeoApproved }]">
          <div class="area-info">
            <span class="area-icon">🪨</span>
            <div>
              <div class="area-name">Geotecnia</div>
              <div class="area-status">
                <template v-if="localGeoApproved">
                  ✅ Aprobado{{ localGeoBy ? ` por ${localGeoBy}` : '' }}
                </template>
                <template v-else>⏳ Pendiente</template>
              </div>
            </div>
          </div>
          <button
            v-if="!localGeoApproved && (authStore.isGeotecnia || authStore.isAdmin)"
            type="button"
            class="btn-approve"
            :disabled="approving"
            @click="$emit('approve', 'GEOTECNIA')"
          >
            {{ approving ? '...' : 'Dar pase Geo' }}
          </button>
        </div>
      </div>

      <div v-if="authStore.isAdmin" class="admin-full-pass">
        <button
          type="button"
          class="btn-approve-full"
          :disabled="approving"
          @click="$emit('approve', 'ADMIN')"
        >
          {{ approving ? 'Procesando...' : '🚀 Pase Completo Admin (Pasar a POR CICLONEAR)' }}
        </button>
      </div>

      <div v-else-if="!authStore.canApproveCancha" class="no-perm-hint">
        Solo usuarios de <b>Laboratorio</b>, <b>Geotecnia</b> o <b>Admin</b> pueden dar el pase a Por Ciclonear.
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useAuthStore } from '../stores/auth';
import { CANCHA_CYCLE, CANCHA_EXCEPTIONS, formatStatusText, getNextCycleStatus } from '../utils/canchaColors';

const props = defineProps({
  cancha: Object,
  approving: Boolean
});

defineEmits(['approve']);

const authStore = useAuthStore();

const localLabApproved = computed(() => Boolean(props.cancha?.labApproved));
const localLabBy = computed(() => props.cancha?.labApprovedBy || '');
const localGeoApproved = computed(() => Boolean(props.cancha?.geoApproved));
const localGeoBy = computed(() => props.cancha?.geoApprovedBy || '');
const approvalCount = computed(() => (localLabApproved.value ? 1 : 0) + (localGeoApproved.value ? 1 : 0));

const currentIdx = computed(() => CANCHA_CYCLE.indexOf(props.cancha?.status));

const stepStateClass = (idx, step) => {
  if (props.cancha?.status === step) return 'current';
  if (currentIdx.value > idx) return 'done';
  return 'upcoming';
};

const shortStepLabel = (step) => {
  switch (step) {
    case 'POR_CICLONEAR': return 'Por Cicl.';
    case 'CICLONEANDO': return 'Cicloneando';
    case 'DRENANDO': return 'Drenando';
    case 'POR_PREPARAR_BERMA': return 'Prep. Berma';
    case 'POR_COMPACTAR': return 'Por Comp.';
    case 'COMPACTADO': return 'Compactado';
    default: return step;
  }
};

const cycleHint = computed(() => {
  const st = props.cancha?.status;
  if (!st) return '';
  if (authStore.isAdmin) {
    return 'Modo ADMIN: puedes cambiar a cualquier estado o dar pase directo.';
  }
  if (CANCHA_EXCEPTIONS.includes(st)) {
    return `Estado en ${formatStatusText(st)}: puedes reanudar el ciclo (excepto Por Ciclonear sin pase Lab/Geo).`;
  }
  if (st === 'COMPACTADO') {
    return 'Ciclo completo: requiere aprobación de Laboratorio y Geotecnia para volver a POR CICLONEAR.';
  }
  const next = getNextCycleStatus(st);
  return next
    ? `Siguiente paso del ciclo: ${formatStatusText(next)} (o marcar Stand By / Observada).`
    : '';
});
</script>

<style scoped>
.cycle-section {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.cycle-steps {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 0.35rem;
}

.cycle-step {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  padding: 0.4rem 0.2rem;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  text-align: center;
  opacity: 0.65;
}

.cycle-step.done {
  background: #ecfdf5;
  border-color: #a7f3d0;
  color: #065f46;
  opacity: 0.9;
}

.cycle-step.current {
  background: #eef2ff;
  border-color: #6366f1;
  color: #3730a3;
  opacity: 1;
  font-weight: 800;
  box-shadow: 0 2px 6px rgba(99, 102, 241, 0.15);
}

.step-dot {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #cbd5e1;
  color: #1e293b;
  font-size: 0.68rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}

.cycle-step.done .step-dot {
  background: #10b981;
  color: #fff;
}

.cycle-step.current .step-dot {
  background: #4f46e5;
  color: #fff;
}

.step-name {
  font-size: 0.66rem;
  line-height: 1.1;
}

.cycle-hint {
  font-size: 0.78rem;
  color: #475569;
  background: #f1f5f9;
  padding: 0.45rem 0.7rem;
  border-radius: 8px;
}

.approval-box {
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: 12px;
  padding: 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.approval-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}

.approval-title {
  font-size: 0.82rem;
  font-weight: 800;
  color: #92400e;
}

.approval-count {
  font-size: 0.74rem;
  font-weight: 700;
  background: #fef3c7;
  color: #92400e;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  border: 1px solid #fcd34d;
}

.approval-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.6rem;
}

.approval-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 0.6rem 0.7rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.5rem;
}

.approval-card.approved {
  background: #f0fdf4;
  border-color: #86efac;
}

.area-info {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.area-icon { font-size: 1.15rem; }
.area-name { font-size: 0.8rem; font-weight: 800; color: #1e293b; }
.area-status { font-size: 0.72rem; color: #475569; }

.btn-approve {
  background: #10b981;
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 0.4rem 0.6rem;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}
.btn-approve:hover:not(:disabled) { background: #059669; }
.btn-approve:disabled { opacity: 0.6; cursor: not-allowed; }

.admin-full-pass {
  display: flex;
}

.btn-approve-full {
  width: 100%;
  background: #2563eb;
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 0.5rem 0.75rem;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}
.btn-approve-full:hover:not(:disabled) { background: #1d4ed8; }
.btn-approve-full:disabled { opacity: 0.6; cursor: not-allowed; }

.no-perm-hint {
  font-size: 0.75rem;
  color: #92400e;
}

@media (max-width: 576px) {
  .cycle-steps {
    grid-template-columns: repeat(3, 1fr);
  }
  .approval-grid {
    grid-template-columns: 1fr;
  }
}
</style>
