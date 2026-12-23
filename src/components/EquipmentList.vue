<template>
  <div class="equipment-section-block">
    <div class="section-header-wrap">
      <div class="section-title-row">
        <div class="section-title">
          <h2>Directorio y Estado de Equipos</h2>
          <span class="stat-badge">{{ equipment.length }} {{ equipment.length === 1 ? 'equipo' : 'equipos' }}</span>
        </div>
        <button class="btn-create-equipment" @click="$emit('open-create-modal')">
          <span>➕</span> Crear Nuevo Equipo
        </button>
      </div>

      <!-- Resumen por Estado -->
      <div class="status-summary-bar" v-if="equipment.length > 0">
        <span
          v-for="item in statusCounts"
          :key="'st_eq_' + item.status"
          class="status-count-chip"
          :style="{ backgroundColor: item.color + '18', color: item.color, borderColor: item.color + '50' }"
        >
          <span class="dot" :style="{ backgroundColor: item.color }"></span>
          <b>{{ item.count }}</b> {{ item.label }}
        </span>
      </div>
    </div>

    <div class="dark-table-wrap">
      <table class="dark-table">
        <thead>
          <tr>
            <th @click="sortBy('id')" class="th-sortable" :class="{ sorted: sortKey === 'id' }" style="width: 48px;" title="Ordenar por número">
              # <span class="sort-arrow">{{ getSortIcon('id') }}</span>
            </th>
            <th @click="sortBy('name')" class="th-sortable" :class="{ sorted: sortKey === 'name' }" title="Ordenar por nombre">
              Equipo <span class="sort-arrow">{{ getSortIcon('name') }}</span>
            </th>
            <th @click="sortBy('shortCode')" class="th-sortable" :class="{ sorted: sortKey === 'shortCode' }" title="Ordenar por resumen">
              Código <span class="sort-arrow">{{ getSortIcon('shortCode') }}</span>
            </th>
            <th @click="sortBy('equipmentType')" class="th-sortable" :class="{ sorted: sortKey === 'equipmentType' }" title="Ordenar por tipo de equipo">
              Tipo <span class="sort-arrow">{{ getSortIcon('equipmentType') }}</span>
            </th>
            <th @click="sortBy('plate')" class="th-sortable col-optional" :class="{ sorted: sortKey === 'plate' }" title="Ordenar por placa">
              Placa <span class="sort-arrow">{{ getSortIcon('plate') }}</span>
            </th>
            <th @click="sortBy('spccCode')" class="th-sortable col-optional" :class="{ sorted: sortKey === 'spccCode' }" title="Ordenar por código SPCC">
              SPCC <span class="sort-arrow">{{ getSortIcon('spccCode') }}</span>
            </th>
            <th @click="sortBy('description')" class="th-sortable col-optional" :class="{ sorted: sortKey === 'description' }" title="Ordenar por descripción">
              Descripción <span class="sort-arrow">{{ getSortIcon('description') }}</span>
            </th>
            <th @click="sortBy('status')" class="th-sortable" :class="{ sorted: sortKey === 'status' }" title="Ordenar por estado">
              Estado <span class="sort-arrow">{{ getSortIcon('status') }}</span>
            </th>
            <th @click="sortBy('currentArea')" class="th-sortable" :class="{ sorted: sortKey === 'currentArea' }" title="Ordenar por ubicación">
              Ubicación <span class="sort-arrow">{{ getSortIcon('currentArea') }}</span>
            </th>
            <th class="text-right">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(eq, idx) in sortedEquipment" :key="eq.id" @click="openEditModal(eq)">
            <td class="dt-idx">{{ idx + 1 }}</td>

            <td class="dt-cancha">
              <div class="name-wrapper">
                <span class="type-dot" :style="{ backgroundColor: getCategoryColor(eq) }"></span>
                <span>{{ eq.name }}</span>
              </div>
            </td>

            <td>
              <span class="short-badge">{{ eq.shortCode || getFallbackShortCode(eq.name) }}</span>
            </td>

            <td>
              <span class="type-badge" :style="{ backgroundColor: getCategoryColor(eq) + '18', color: getCategoryColor(eq), borderColor: getCategoryColor(eq) + '50' }">
                {{ formatTypeLabel(eq.equipmentType || getCategoryType(eq.name)) }}
              </span>
            </td>

            <td class="col-optional">
              <span v-if="eq.plate" class="plate-pill">{{ eq.plate }}</span>
              <span v-else class="dt-muted">—</span>
            </td>

            <td class="col-optional">
              <span v-if="eq.spccCode" class="spcc-pill">{{ eq.spccCode }}</span>
              <span v-else class="dt-muted">—</span>
            </td>

            <td class="col-optional dt-comment" :title="eq.description || ''">
              <span v-if="eq.description">{{ eq.description }}</span>
              <span v-else class="dt-muted">—</span>
            </td>

            <td class="dt-status" :style="{ color: getStatusColor(eq.status) }">
              {{ formatEqStatus(eq.status) }}
            </td>

            <td>
              <span :class="['area-tag', eq.currentArea ? 'in-area' : 'dt-muted']">
                {{ eq.currentArea || 'Fuera de zona' }}
              </span>
            </td>

            <td class="dt-actions">
              <button @click.stop="openEditModal(eq)" class="dt-btn-edit" title="Editar información del equipo">✏️</button>
              <button v-if="authStore.isAdmin" @click.stop="deleteEquipment(eq)" class="dt-btn-hide" title="Eliminar equipo">🗑️</button>
            </td>
          </tr>
          <tr v-if="sortedEquipment.length === 0">
            <td colspan="10" class="empty-row">No hay equipos que coincidan con los filtros actuales.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Modal Editar Equipo -->
    <div v-if="showEditModal" class="modal-backdrop" @click.self="closeEditModal">
      <div class="modal-dialog">
        <div class="modal-header">
          <h3>✏️ Editar Equipo: {{ editForm.name }}</h3>
          <button class="btn-close" @click="closeEditModal">✕</button>
        </div>
        <div class="modal-body">
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label">Nombre / Código Equipo *:</label>
              <input type="text" v-model="editForm.name" class="form-input-text" placeholder="Ej. Cisterna #01, D85-1" />
            </div>

            <div class="form-group">
              <label class="form-label">Resumen / Iniciales:</label>
              <input type="text" v-model="editForm.shortCode" class="form-input-text" placeholder="Ej. CIS-01, D8-01" />
            </div>

            <div class="form-group">
              <label class="form-label">Tipo de Equipo:</label>
              <select v-model="editForm.equipmentType" class="form-select">
                <option value="TRACTOR">Tractor de Oruga</option>
                <option value="EXCAVADORA">Excavadora</option>
                <option value="CISTERNA">Camión Cisterna</option>
                <option value="TRACTO">Tractocamión / Tracto</option>
                <option value="CAMION_GRUA">Camión Grúa / Pluma</option>
                <option value="CAMABAJA">Camabaja / Lowboy</option>
                <option value="MOTONIVELADORA">Motoniveladora</option>
                <option value="VOLQUETE">Volquete</option>
                <option value="RODILLO">Rodillo Compactador</option>
                <option value="CARGADOR">Cargador Frontal</option>
                <option value="HIDROCICLON">Hidrociclón / Nido</option>
                <option value="OTROS">Otros Equipos</option>
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Placa:</label>
              <input type="text" v-model="editForm.plate" class="form-input-text" placeholder="Ej. ABC-123" />
            </div>

            <div class="form-group">
              <label class="form-label">Código SPCC:</label>
              <input type="text" v-model="editForm.spccCode" class="form-input-text" placeholder="Ej. SPCC-9012" />
            </div>

            <div class="form-group">
              <label class="form-label">Estado Operativo:</label>
              <select v-model="editForm.status" class="form-select">
                <option value="OPERATIVO">🟢 OPERATIVO</option>
                <option value="STAND_BY">🟡 STAND_BY</option>
                <option value="INOPERATIVO">🔴 INOPERATIVO</option>
              </select>
            </div>
          </div>

          <div class="form-group full-width" style="margin-top: 1rem;">
            <label class="form-label">Descripción Detallada:</label>
            <input type="text" v-model="editForm.description" class="form-input-text" placeholder="Ej. Camión Cisterna 5000 GAL para regado de acceso en dique" />
          </div>

          <div class="form-group full-width" style="margin-top: 0.75rem;">
            <label class="form-label">Observaciones / Comentarios:</label>
            <input type="text" v-model="editForm.comment" class="form-input-text" placeholder="Comentarios operacionales o mto..." />
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn-cancel-modal" @click="closeEditModal">Cancelar</button>
          <button class="btn-save-modal" :disabled="saving" @click="saveEdit">
            <span v-if="saving">Guardando...</span>
            <span v-else>💾 Guardar Cambios</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed } from 'vue';
import api from '../api';
import { useAuthStore } from '../stores/auth';

const authStore = useAuthStore();

const props = defineProps({
  equipment: { type: Array, required: true }
});

const emit = defineEmits(['update-required', 'open-create-modal']);

// Estado de Ordenamiento
const sortKey = ref('name');
const sortOrder = ref('asc');

const sortBy = (key) => {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortOrder.value = 'asc';
  }
};

const getSortIcon = (key) => {
  if (sortKey.value !== key) return '↕';
  return sortOrder.value === 'asc' ? '▲' : '▼';
};

const STATUS_META = [
  { status: 'OPERATIVO', label: 'OPERATIVO', color: '#10b981' },
  { status: 'STAND_BY', label: 'STAND BY', color: '#f59e0b' },
  { status: 'INOPERATIVO', label: 'INOPERATIVO', color: '#ef4444' }
];

const statusCounts = computed(() => {
  const counts = {};
  for (const eq of props.equipment) {
    const st = eq.status || 'OPERATIVO';
    counts[st] = (counts[st] || 0) + 1;
  }
  return STATUS_META
    .filter(m => counts[m.status] > 0)
    .map(m => ({ ...m, count: counts[m.status] }));
});

const getStatusColor = (status) => {
  if (status === 'OPERATIVO') return '#10b981';
  if (status === 'STAND_BY') return '#f59e0b';
  if (status === 'INOPERATIVO') return '#ef4444';
  return '#64748b';
};

const formatEqStatus = (status) => (status || '').replace(/_/g, ' ');

const sortedEquipment = computed(() => {
  const list = [...props.equipment];
  if (!sortKey.value) return list;

  return list.sort((a, b) => {
    if (sortKey.value === 'id') {
      const valA = a.id || 0;
      const valB = b.id || 0;
      return sortOrder.value === 'asc' ? valA - valB : valB - valA;
    }

    let valA = '';
    let valB = '';

    if (sortKey.value === 'name') {
      valA = (a.name || '').toLowerCase();
      valB = (b.name || '').toLowerCase();
    } else if (sortKey.value === 'shortCode') {
      valA = (a.shortCode || getFallbackShortCode(a.name) || '').toLowerCase();
      valB = (b.shortCode || getFallbackShortCode(b.name) || '').toLowerCase();
    } else if (sortKey.value === 'equipmentType') {
      valA = (formatTypeLabel(a.equipmentType || getCategoryType(a.name)) || '').toLowerCase();
      valB = (formatTypeLabel(b.equipmentType || getCategoryType(b.name)) || '').toLowerCase();
    } else if (sortKey.value === 'plate') {
      valA = (a.plate || '').toLowerCase();
      valB = (b.plate || '').toLowerCase();
    } else if (sortKey.value === 'spccCode') {
      valA = (a.spccCode || '').toLowerCase();
      valB = (b.spccCode || '').toLowerCase();
    } else if (sortKey.value === 'description') {
      valA = (a.description || '').toLowerCase();
      valB = (b.description || '').toLowerCase();
    } else if (sortKey.value === 'status') {
      valA = (a.status || '').toLowerCase();
      valB = (b.status || '').toLowerCase();
    } else if (sortKey.value === 'currentArea') {
      valA = (a.currentArea || 'ZZZ').toLowerCase();
      valB = (b.currentArea || 'ZZZ').toLowerCase();
    }

    if (valA < valB) return sortOrder.value === 'asc' ? -1 : 1;
    if (valA > valB) return sortOrder.value === 'asc' ? 1 : -1;
    return 0;
  });
});

const showEditModal = ref(false);
const editingId = ref(null);
const saving = ref(false);

const editForm = reactive({
  name: '',
  shortCode: '',
  description: '',
  plate: '',
  spccCode: '',
  equipmentType: 'TRACTOR',
  status: 'OPERATIVO',
  comment: ''
});

const formatTypeLabel = (typeKey) => {
  const map = {
    'TRACTOR': 'Tractor',
    'EXCAVADORA': 'Excavadora',
    'CISTERNA': 'Cisterna',
    'TRACTO': 'Tracto',
    'CAMION_GRUA': 'Camión Grúa',
    'CAMABAJA': 'Camabaja',
    'MOTONIVELADORA': 'Motoniveladora',
    'VOLQUETE': 'Volquete',
    'RODILLO': 'Rodillo',
    'CARGADOR': 'Cargador',
    'HIDROCICLON': 'Hidrociclón',
    'OTROS': 'Otros'
  };
  return map[typeKey] || typeKey || 'Otros';
};

const getCategoryType = (name) => {
  if (!name) return 'OTROS';
  const lower = name.toLowerCase();
  if (name.startsWith('BATERIA') || name.startsWith('NIDO')) return 'HIDROCICLON';
  if (name.startsWith('D8') || name.startsWith('D9') || name.startsWith('D10') || lower.includes('tractor')) return 'TRACTOR';
  if (name.includes('Exc.') || lower.includes('excavadora')) return 'EXCAVADORA';
  if (lower.includes('cisterna') || lower.includes('agua')) return 'CISTERNA';
  if (lower.includes('tracto')) return 'TRACTO';
  if (lower.includes('grúa') || lower.includes('grua')) return 'CAMION_GRUA';
  if (lower.includes('camabaja')) return 'CAMABAJA';
  if (lower.includes('cargador')) return 'CARGADOR';
  if (lower.includes('volquete')) return 'VOLQUETE';
  if (lower.includes('rodillo')) return 'RODILLO';
  if (lower.includes('motoniveladora')) return 'MOTONIVELADORA';
  return 'OTROS';
};

const getCategoryColor = (eq) => {
  const type = eq.equipmentType || getCategoryType(eq.name);
  const colors = {
    'TRACTOR': '#ff4757',
    'EXCAVADORA': '#ffa502',
    'CISTERNA': '#0984e3',
    'TRACTO': '#d63031',
    'CAMION_GRUA': '#e17055',
    'CAMABAJA': '#27ae60',
    'MOTONIVELADORA': '#fdcb6e',
    'VOLQUETE': '#1e272e',
    'RODILLO': '#747d8c',
    'CARGADOR': '#e17055',
    'HIDROCICLON': '#00cec9',
    'OTROS': '#6c5ce7'
  };
  return colors[type] || '#6c5ce7';
};

const getFallbackShortCode = (name) => {
  if (!name) return '-';
  const n = name.trim();
  if (n.startsWith('BATERIA')) return 'B' + n.replace('BATERIA', '').trim();
  if (n.startsWith('NIDO')) return 'N' + n.replace('NIDO', '').trim();
  if (n.startsWith('Rodillo #')) return 'R' + n.replace('Rodillo #', '').trim();
  if (n.startsWith('Volquete #')) return 'V' + n.replace('Volquete #', '').trim();
  if (n.toLowerCase().startsWith('cisterna')) return 'CIS' + n.replace(/cisterna/gi, '').replace('#', '').trim();
  if (n.toLowerCase().startsWith('tracto')) return 'TR' + n.replace(/tracto/gi, '').replace('#', '').trim();
  if (n.toLowerCase().startsWith('retroexcavadora')) return 'RT' + n.replace(/retroexcavadora/gi, '').trim();
  if (n.toLowerCase().startsWith('motoniveladora')) return 'MN' + n.replace(/motoniveladora/gi, '').trim();
  if (n.toLowerCase().startsWith('cargador')) return 'CF' + n.replace(/cargador/gi, '').trim();
  if (n.toLowerCase().startsWith('exc.')) return 'EXC-' + n.replace('Exc.', '').trim();
  return n;
};

const openEditModal = (eq) => {
  editingId.value = eq.id;
  editForm.name = eq.name || '';
  editForm.shortCode = eq.shortCode || getFallbackShortCode(eq.name);
  editForm.description = eq.description || '';
  editForm.plate = eq.plate || '';
  editForm.spccCode = eq.spccCode || '';
  editForm.equipmentType = eq.equipmentType || getCategoryType(eq.name);
  editForm.status = eq.status || 'OPERATIVO';
  editForm.comment = eq.comment || '';
  showEditModal.value = true;
};

const closeEditModal = () => {
  showEditModal.value = false;
  editingId.value = null;
};

const saveEdit = async () => {
  if (!editingId.value || !editForm.name.trim()) return;

  saving.value = true;
  try {
    await api.put(`/api/v1/equipment/${editingId.value}`, editForm);
    closeEditModal();
    emit('update-required');
  } catch (error) {
    console.error("Error al actualizar equipo:", error);
    alert("Error al actualizar información del equipo.");
  } finally {
    saving.value = false;
  }
};

const deleteEquipment = async (eq) => {
  if (!confirm(`¿Estás seguro de eliminar el equipo "${eq.name}" del sistema?`)) {
    return;
  }
  try {
    await api.delete(`/api/v1/equipment/${eq.id}`);
    emit('update-required');
  } catch (error) {
    alert("Error al eliminar el equipo");
  }
};
</script>

<style scoped>
.equipment-section-block {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin-top: 0.85rem;
}

.section-header-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.section-title-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.section-title h2 {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 700;
  color: #334155;
}

.stat-badge {
  background: #e0e7ff;
  color: #4338ca;
  padding: 0.12rem 0.55rem;
  border-radius: 50px;
  font-size: 0.66rem;
  font-weight: 800;
}

.btn-create-equipment {
  background: #4f46e5;
  color: white;
  border: none;
  padding: 0.32rem 0.75rem;
  border-radius: 8px;
  font-weight: 700;
  font-size: 0.76rem;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  transition: all 0.2s ease;
}
.btn-create-equipment:hover {
  background: #4338ca;
  box-shadow: 0 2px 8px rgba(79, 70, 229, 0.25);
}

.status-summary-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  align-items: center;
}

.status-count-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.08rem 0.4rem;
  border-radius: 20px;
  font-size: 0.66rem;
  font-weight: 600;
  border: 1px solid transparent;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
}

.status-count-chip .dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.dark-table-wrap {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  overflow-x: auto;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.05);
}

.dark-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.79rem;
  line-height: 1.2;
  color: #334155;
}

.dark-table thead th {
  text-align: left;
  padding: 0.28rem 0.6rem;
  font-size: 0.58rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #94a3b8;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  white-space: nowrap;
}

.dark-table thead th.text-right {
  text-align: right;
}

.dark-table thead th.th-sortable {
  cursor: pointer;
  user-select: none;
  transition: color 0.15s, background-color 0.15s;
}

.dark-table thead th.th-sortable:hover {
  color: #475569;
  background: #eef2ff;
}

.dark-table thead th.sorted {
  color: #4338ca;
}

.sort-arrow {
  display: inline-block;
  margin-left: 0.15rem;
  font-size: 0.6rem;
  opacity: 0.5;
}

.dark-table thead th.sorted .sort-arrow {
  opacity: 1;
}

.dark-table tbody td {
  padding: 0.28rem 0.6rem;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
  white-space: nowrap;
}

.dark-table tbody tr {
  cursor: pointer;
  transition: background-color 0.12s;
}

.dark-table tbody tr:nth-child(even) {
  background: #fafbfd;
}

.dark-table tbody tr:hover {
  background: #eef2ff;
}

.dark-table tbody tr:last-child td {
  border-bottom: none;
}

.dt-idx {
  color: #94a3b8;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.dt-cancha {
  font-weight: 800;
  color: #0f172a;
  font-size: 0.82rem;
}

.name-wrapper { display: flex; align-items: center; gap: 0.45rem; }
.type-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }

.short-badge {
  background: #f1f5f9;
  color: #0f172a;
  font-weight: 700;
  font-size: 0.72rem;
  padding: 0.1rem 0.4rem;
  border-radius: 5px;
  border: 1px solid #cbd5e1;
  font-family: monospace;
}

.type-badge {
  font-weight: 700;
  font-size: 0.7rem;
  padding: 0.1rem 0.42rem;
  border-radius: 6px;
  border: 1px solid;
  display: inline-block;
}

.plate-pill, .spcc-pill {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  color: #334155;
  font-weight: 700;
  font-size: 0.72rem;
  padding: 0.08rem 0.4rem;
  border-radius: 5px;
}

.dt-comment {
  max-width: 210px;
  overflow: hidden;
  text-overflow: ellipsis;
  color: #475569;
}

.dt-status {
  font-weight: 700;
}

.area-tag {
  font-size: 0.76rem;
  font-weight: 600;
}
.in-area { color: #4338ca; font-weight: 700; }

.dt-muted {
  color: #94a3b8;
  font-style: italic;
}

.dt-actions {
  text-align: right;
}

.dt-actions button {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  cursor: pointer;
  font-size: 0.72rem;
  transition: background-color 0.12s, border-color 0.12s;
}

.dt-btn-edit:hover {
  background: #e0e7ff;
  border-color: #c7d2fe;
}

.dt-btn-hide:hover {
  background: #fee2e2;
  border-color: #fecaca;
}

.empty-row {
  text-align: center;
  padding: 1.5rem !important;
  color: #94a3b8;
  font-weight: 600;
}

@media (max-width: 860px) {
  .dark-table .col-optional { display: none; }
  .dark-table thead th,
  .dark-table tbody td { padding: 0.36rem 0.55rem; }
}

/* MODAL STYLES */
.modal-backdrop {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(15, 23, 42, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
  padding: 1rem;
}

.modal-dialog {
  background: white;
  border-radius: 16px;
  width: 100%;
  max-width: 650px;
  box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1);
  overflow: hidden;
  animation: modalIn 0.2s ease-out;
}

@keyframes modalIn {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}

.modal-header {
  padding: 1.25rem 1.5rem;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.modal-header h3 { margin: 0; font-size: 1.1rem; color: #0f172a; font-weight: 800; }
.btn-close { background: none; border: none; font-size: 1.2rem; cursor: pointer; color: #64748b; }

.modal-body { padding: 1.5rem; }

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.form-group { display: flex; flex-direction: column; gap: 0.35rem; }
.form-label { font-size: 0.8rem; font-weight: 700; color: #475569; }

.form-input-text, .form-select {
  padding: 0.55rem 0.75rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.88rem;
  outline: none;
  transition: all 0.15s ease;
}
.form-input-text:focus, .form-select:focus {
  border-color: #6366f1;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15);
}

.modal-footer {
  padding: 1rem 1.5rem;
  background: #f8fafc;
  border-top: 1px solid #e2e8f0;
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

.btn-cancel-modal {
  background: #e2e8f0; color: #475569; border: none; padding: 0.55rem 1.1rem; border-radius: 8px; font-weight: 700; cursor: pointer;
}
.btn-save-modal {
  background: #4f46e5; color: white; border: none; padding: 0.55rem 1.25rem; border-radius: 8px; font-weight: 700; cursor: pointer;
}
</style>
