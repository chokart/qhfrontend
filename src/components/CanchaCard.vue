<template>
  <article 
    class="cancha-card" 
    :class="{ 'observed': cancha.status === 'OBSERVADA' }"
    :style="{ '--status-color': statusColor, '--status-bg': statusColor + '18', '--status-border': statusColor + '55' }"
    @click="$emit('edit')"
  >
    <!-- 1. Número de cancha y estado -->
    <div class="card-top">
      <span class="cancha-number">#{{ cancha.number }}</span>
      <div class="card-top-right">
        <span class="status-pill" :title="'Estado: ' + formatStatusText(cancha.status)">
          <span class="status-dot"></span>
          {{ formatStatusText(cancha.status) }}
        </span>
        <button class="btn-hide-card" @click.stop="$emit('hide')" title="Ocultar esta cancha">🙈</button>
      </div>
    </div>

    <!-- 2. Nivel (altura actual) -->
    <div class="field">
      <div class="field-head">
        <span class="field-label">Nivel</span>
        <span class="level-value">{{ heightText }} m</span>
      </div>
      <div class="level-bar" role="progressbar" :aria-valuenow="cancha.currentHeight" aria-valuemin="1110" aria-valuemax="1220">
        <div class="level-fill" :style="{ width: levelPercentage + '%', backgroundColor: statusColor }"></div>
      </div>
    </div>

    <!-- 3. Operador -->
    <div class="field">
      <span class="field-label">Operador</span>
      <span class="field-value" :class="{ empty: !cancha.operatorName }" :title="cancha.operatorName || ''">
        👤 {{ cancha.operatorName || 'Sin asignar' }}
      </span>
    </div>

    <!-- 4. Tractores asignados -->
    <div class="field">
      <span class="field-label">Tractores</span>
      <span class="field-value" :class="{ empty: !cancha.assignedEquipment }" :title="cancha.assignedEquipment || ''">
        🚜 {{ cancha.assignedEquipment || 'Sin asignar' }}
      </span>
    </div>

    <!-- Comentario -->
    <div v-if="cancha.comment" class="comment-box" :title="cancha.comment">💬 {{ cancha.comment }}</div>

    <!-- Acciones -->
    <div class="card-actions">
      <button class="btn-edit" @click.stop="$emit('edit')">✏️ Editar</button>
      <button class="btn-hide-text" @click.stop="$emit('hide')">🙈 Ocultar</button>
    </div>
  </article>
</template>

<script setup>
import { computed } from 'vue';
import { getStatusColor, formatStatusText } from '../utils/canchaColors';

const props = defineProps({
  cancha: { type: Object, required: true }
});

defineEmits(['hide', 'edit']);

const statusColor = computed(() => getStatusColor(props.cancha.status));

const heightText = computed(() => {
  const value = props.cancha.currentHeight;
  return value === null || value === undefined || isNaN(Number(value)) ? '--' : Number(value).toFixed(2);
});

const levelPercentage = computed(() => {
  const min = 1110;
  const max = 1220;
  const current = Number(props.cancha.currentHeight);
  if (isNaN(current)) return 2;
  const pct = ((current - min) / (max - min)) * 100;
  return Math.min(Math.max(pct, 2), 100);
});
</script>

<style scoped>
.cancha-card {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  min-width: 0;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-top: 4px solid var(--status-color, #e2e8f0);
  border-radius: 14px;
  padding: 0.9rem 1rem;
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.cancha-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 20px -8px rgba(15, 23, 42, 0.25);
}

.observed {
  border-color: #ef4444;
  border-top-color: #ef4444;
  animation: pulse-border 2s infinite;
}

@keyframes pulse-border {
  0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4); }
  70% { box-shadow: 0 0 0 6px rgba(239, 68, 68, 0); }
  100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
}

.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.cancha-number {
  font-size: 1.4rem;
  font-weight: 900;
  color: #0f172a;
  line-height: 1;
  letter-spacing: -0.02em;
}

.card-top-right {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.22rem 0.55rem;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.02em;
  color: var(--status-color);
  background: var(--status-bg);
  border: 1px solid var(--status-border);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 190px;
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--status-color);
  flex-shrink: 0;
}

.btn-hide-card {
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 50%;
  font-size: 0.72rem;
  cursor: pointer;
  padding: 0;
  transition: background 0.15s;
}

.btn-hide-card:hover {
  background: #e2e8f0;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.field-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}

.field-label {
  font-size: 0.64rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #94a3b8;
}

.field-value {
  font-size: 0.86rem;
  font-weight: 600;
  color: #1e293b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.field-value.empty {
  color: #94a3b8;
  font-weight: 500;
  font-style: italic;
}

.level-value {
  font-size: 0.95rem;
  font-weight: 900;
  color: #0f172a;
}

.level-bar {
  width: 100%;
  height: 8px;
  border-radius: 999px;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  overflow: hidden;
}

.level-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.6s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.3s ease;
}

.comment-box {
  font-size: 0.78rem;
  font-weight: 600;
  line-height: 1.35;
  color: #b45309;
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: 8px;
  padding: 0.4rem 0.55rem;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-actions {
  display: flex;
  gap: 0.45rem;
  margin-top: auto;
  padding-top: 0.1rem;
}

.btn-edit,
.btn-hide-text {
  flex: 1;
  border-radius: 8px;
  padding: 0.42rem 0.5rem;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s;
  border: 1px solid transparent;
}

.btn-edit {
  background: #e0e7ff;
  color: #4338ca;
  border-color: #c7d2fe;
}

.btn-edit:hover {
  background: #4338ca;
  color: #ffffff;
}

.btn-hide-text {
  background: #f1f5f9;
  color: #64748b;
  border-color: #cbd5e1;
}

.btn-hide-text:hover {
  background: #e2e8f0;
  color: #0f172a;
}
</style>
