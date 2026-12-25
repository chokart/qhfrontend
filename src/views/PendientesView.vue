<template>
  <div class="pendientes-view">
    <AppNavbar />

    <div class="pendientes-container">
      <div class="sub-header">
        <div class="title-section">
          <h1>📌 Pendientes</h1>
          <span class="counter-text">{{ filteredPendientes.length }} de {{ pendientes.length }} pendientes</span>
        </div>
        <div class="stats-bar">
          <button class="btn-primary" @click="openCreate">➕ Nuevo Pendiente</button>
        </div>
      </div>

      <!-- Resumen compacto por estado (clic para filtrar) -->
      <div class="summary-bar">
        <button class="summary-chip" :class="{ active: filterEstado === 'ALL' }" @click="setEstadoFilter('ALL')">
          <b>{{ pendientes.length }}</b> Todos
        </button>
        <button
          v-for="est in ESTADOS"
          :key="est.value"
          class="summary-chip"
          :class="{ active: filterEstado === est.value }"
          :style="{ color: est.color, backgroundColor: est.bg, borderColor: est.color + '55' }"
          @click="setEstadoFilter(est.value)"
        >
          <span class="dot" :style="{ backgroundColor: est.color }"></span>
          <b>{{ countByEstado(est.value) }}</b> {{ est.label }}
        </button>
      </div>

      <!-- Filtros -->
      <div class="filters-card">
        <div class="search-box">
          <span class="search-icon">🔍</span>
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Buscar por detalle, área o usuario..."
            class="search-input"
          />
          <button v-if="searchQuery" class="clear-btn" @click="searchQuery = ''" title="Limpiar búsqueda">✕</button>
        </div>
        <select v-model="filterArea" class="filter-select">
          <option value="ALL">Todas las áreas</option>
          <option v-for="a in areaFilterOptions" :key="a" :value="a">{{ a }}</option>
        </select>
        <select v-model="filterCriticidad" class="filter-select" title="Filtrar por criticidad">
          <option value="ALL">Todas las criticidades</option>
          <option v-for="c in CRITICIDADES" :key="c.value" :value="c.value">{{ c.label }}</option>
        </select>
        <button v-if="hasActiveFilters" class="btn-clear-filters" @click="clearFilters">Limpiar filtros</button>
      </div>

      <div v-if="loading" class="state-msg">Cargando pendientes...</div>

      <div v-else-if="error" class="error-banner">⚠️ {{ error }}</div>

      <div v-else-if="filteredPendientes.length === 0" class="empty-card">
        <span class="empty-icon">🗒️</span>
        <h3>{{ pendientes.length === 0 ? 'Aún no hay pendientes registrados' : 'Sin resultados para los filtros aplicados' }}</h3>
        <p v-if="pendientes.length === 0">Crea el primer pendiente con el botón «Nuevo Pendiente».</p>
        <button v-if="pendientes.length === 0" class="btn-primary" @click="openCreate">➕ Nuevo Pendiente</button>
      </div>

      <!-- Tabla de Pendientes -->
      <div v-else class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th class="th-sortable" :class="sortClass('detalle')" @click="toggleSort('detalle')">Detalle <span class="sort-arrow">{{ sortArrow('detalle') }}</span></th>
              <th class="th-sortable" :class="sortClass('area')" @click="toggleSort('area')">Área <span class="sort-arrow">{{ sortArrow('area') }}</span></th>
              <th class="th-sortable" :class="sortClass('estado')" @click="toggleSort('estado')">Estado <span class="sort-arrow">{{ sortArrow('estado') }}</span></th>
              <th class="th-sortable" :class="sortClass('criticidad')" @click="toggleSort('criticidad')">Criticidad <span class="sort-arrow">{{ sortArrow('criticidad') }}</span></th>
              <th class="th-sortable" :class="sortClass('avance')" @click="toggleSort('avance')">Avance <span class="sort-arrow">{{ sortArrow('avance') }}</span></th>
              <th class="th-sortable" :class="sortClass('fechaCreacion')" @click="toggleSort('fechaCreacion')">Fecha creación <span class="sort-arrow">{{ sortArrow('fechaCreacion') }}</span></th>
              <th class="th-sortable col-optional" :class="sortClass('actualizadoPor')" @click="toggleSort('actualizadoPor')">Últ. actualización <span class="sort-arrow">{{ sortArrow('actualizadoPor') }}</span></th>
              <th class="text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in sortedPendientes" :key="p.id" @click="openDetail(p)">
              <td class="td-detalle" :title="p.detalle">
                <div class="detalle-cell">
                  <span class="detalle-text">{{ p.detalle }}</span>
                  <span v-if="p.updates && p.updates.length" class="updates-count" :title="`${p.updates.length} actualización(es)`">💬 {{ p.updates.length }}</span>
                </div>
              </td>
              <td><span class="area-pill">{{ p.area }}</span></td>
              <td>
                <span class="estado-badge" :style="estadoStyle(p.estado)">{{ estadoLabel(p.estado) }}</span>
              </td>
              <td>
                <span class="estado-badge" :style="criticidadStyle(p.criticidad)">{{ criticidadLabel(p.criticidad) }}</span>
              </td>
              <td>
                <div class="progress-cell" :title="`Avance: ${p.avance ?? 0}%`">
                  <div class="progress-track">
                    <div class="progress-fill" :style="{ width: (p.avance ?? 0) + '%', backgroundColor: progressColor(p.avance) }"></div>
                  </div>
                  <span class="progress-num">{{ p.avance ?? 0 }}%</span>
                </div>
              </td>
              <td class="td-date">{{ formatFecha(p.fechaCreacion) }}</td>
              <td class="col-optional td-user">
                <template v-if="p.actualizadoPor">
                  <span class="user-mini">👤 {{ p.actualizadoPor }}</span>
                  <span class="date-mini">{{ formatFechaCorta(p.fechaActualizacion) }}</span>
                </template>
                <span v-else class="muted">—</span>
              </td>
              <td class="td-actions">
                <button class="icon-btn edit" @click.stop="openEdit(p)" title="Editar">✏️</button>
                <button v-if="canDelete(p)" class="icon-btn delete" @click.stop="deletePendiente(p)" title="Eliminar">🗑️</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- MODAL: Crear / Editar Pendiente -->
    <div v-if="showFormModal" class="modal-backdrop top" @click.self="closeForm('cancel')">
      <div class="modal-card">
        <div class="modal-header">
          <h3>{{ editingId ? `Editar Pendiente #${editingId}` : 'Nuevo Pendiente' }}</h3>
          <button class="btn-close" @click="closeForm('cancel')">✕</button>
        </div>
        <div class="modal-body">
          <div v-if="formError" class="error-banner">⚠️ {{ formError }}</div>

          <div class="form-group">
            <label>Detalle *</label>
            <textarea
              v-model="form.detalle"
              rows="3"
              class="form-control"
              placeholder="Describe el pendiente o tarea a realizar..."
              maxlength="2000"
            ></textarea>
          </div>

          <div class="form-row">
            <div class="form-group flex-1">
              <label>Área *</label>
              <input
                v-model="form.area"
                type="text"
                class="form-control"
                list="areas-datalist"
                placeholder="Ej. Geotecnia, Laboratorio, Operaciones..."
                maxlength="120"
              />
              <datalist id="areas-datalist">
                <option v-for="a in areaSuggestions" :key="a" :value="a"></option>
              </datalist>
            </div>
            <div class="form-group flex-1">
              <label>Estado</label>
              <select v-model="form.estado" class="form-control">
                <option v-for="est in ESTADOS" :key="est.value" :value="est.value">{{ est.label }}</option>
              </select>
            </div>
            <div class="form-group flex-1">
              <label>Criticidad</label>
              <select v-model="form.criticidad" class="form-control">
                <option v-for="c in CRITICIDADES" :key="c.value" :value="c.value">{{ c.label }}</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label>Avance ({{ form.avance }}%)</label>
            <div class="range-row">
              <input type="range" min="0" max="100" step="5" v-model.number="form.avance" class="range-input" />
              <input type="number" min="0" max="100" v-model.number="form.avance" class="form-control range-number" />
              <span class="range-symbol">%</span>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn-secondary" @click="closeForm('cancel')" :disabled="saving">Cancelar</button>
          <button class="btn-primary" @click="submitForm" :disabled="saving">
            {{ saving ? 'Guardando...' : (editingId ? 'Guardar cambios' : 'Crear pendiente') }}
          </button>
        </div>
      </div>
    </div>

    <!-- MODAL: Detalle y Actualizaciones -->
    <div v-if="showDetailModal && selected" class="modal-backdrop" @click.self="showDetailModal = false">
      <div class="modal-card wide">
        <div class="modal-header">
          <div class="detail-title">
            <h3>Pendiente #{{ selected.id }}</h3>
            <span class="estado-badge" :style="estadoStyle(selected.estado)">{{ estadoLabel(selected.estado) }}</span>
            <span class="estado-badge" :style="criticidadStyle(selected.criticidad)" :title="`Criticidad: ${criticidadLabel(selected.criticidad)}`">Criticidad {{ criticidadLabel(selected.criticidad) }}</span>
          </div>
          <button class="btn-close" @click="showDetailModal = false">✕</button>
        </div>

        <div class="modal-body">
          <p class="detail-text">{{ selected.detalle }}</p>

          <div class="meta-grid">
            <div class="meta-item">
              <span class="meta-label">Área</span>
              <span class="meta-value">{{ selected.area }}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Criticidad</span>
              <span class="meta-value">
                <span class="estado-badge" :style="criticidadStyle(selected.criticidad)">{{ criticidadLabel(selected.criticidad) }}</span>
              </span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Fecha de creación</span>
              <span class="meta-value">{{ formatFecha(selected.fechaCreacion) }}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Creado por</span>
              <span class="meta-value">👤 {{ selected.creadoPor || '—' }}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Última actualización</span>
              <span class="meta-value">
                <template v-if="selected.actualizadoPor">
                  👤 {{ selected.actualizadoPor }} · {{ formatFecha(selected.fechaActualizacion) }}
                </template>
                <template v-else>—</template>
              </span>
            </div>
          </div>

          <div class="detail-progress">
            <div class="detail-progress-head">
              <span class="meta-label">Avance actual</span>
              <b :style="{ color: progressColor(selected.avance) }">{{ selected.avance ?? 0 }}%</b>
            </div>
            <div class="progress-track big">
              <div class="progress-fill" :style="{ width: (selected.avance ?? 0) + '%', backgroundColor: progressColor(selected.avance) }"></div>
            </div>
          </div>

          <!-- Formulario para agregar actualización -->
          <div class="update-form-card">
            <h4>➕ Agregar actualización</h4>
            <p v-if="detailError" class="error-inline">⚠️ {{ detailError }}</p>
            <textarea
              v-model="detailForm.comentario"
              rows="3"
              class="form-control"
              placeholder="Escribe el detalle de la actualización..."
              maxlength="2000"
            ></textarea>
            <div class="update-form-row">
              <div class="update-field">
                <label>Estado</label>
                <select v-model="detailForm.estado" class="form-control">
                  <option v-for="est in ESTADOS" :key="est.value" :value="est.value">{{ est.label }}</option>
                </select>
              </div>
              <div class="update-field grow">
                <label>Avance: {{ detailForm.avance }}%</label>
                <div class="range-row">
                  <input type="range" min="0" max="100" step="5" v-model.number="detailForm.avance" class="range-input" />
                  <input type="number" min="0" max="100" v-model.number="detailForm.avance" class="form-control range-number" />
                </div>
              </div>
              <button class="btn-primary update-btn" @click="submitUpdate" :disabled="savingUpdate">
                {{ savingUpdate ? 'Guardando...' : 'Guardar actualización' }}
              </button>
            </div>
            <span class="hint-text">Se registrará automáticamente tu usuario ({{ authStore.username || 'actual' }}) y la fecha/hora.</span>
          </div>

          <!-- Historial de actualizaciones -->
          <div class="history-section">
            <h4>🕒 Historial de actualizaciones ({{ selected.updates ? selected.updates.length : 0 }})</h4>
            <div v-if="!selectedUpdates.length" class="history-empty">
              Sin actualizaciones registradas todavía.
            </div>
            <ul v-else class="history-list">
              <li v-for="u in selectedUpdates" :key="u.id" class="history-item">
                <div class="history-avatar">{{ (u.usuario || '?').charAt(0).toUpperCase() }}</div>
                <div class="history-content">
                  <div class="history-head">
                    <b>{{ u.usuario || 'Sistema' }}</b>
                    <span class="history-date">{{ formatFecha(u.fecha) }}</span>
                    <span v-if="u.avance !== null && u.avance !== undefined" class="history-avance" :style="{ color: progressColor(u.avance), backgroundColor: progressColor(u.avance) + '18' }">
                      Avance {{ u.avance }}%
                    </span>
                  </div>
                  <p class="history-comment">{{ u.comentario }}</p>
                </div>
              </li>
            </ul>
          </div>
        </div>

        <div class="modal-footer space-between">
          <button v-if="canDelete(selected)" class="btn-danger-ghost" @click="deletePendiente(selected)" title="Eliminar pendiente">🗑️ Eliminar</button>
          <div class="footer-right">
            <button class="btn-secondary" @click="openEdit(selected)">✏️ Editar datos</button>
            <button class="btn-secondary" @click="showDetailModal = false">Cerrar</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import api from '../api';
import { useAuthStore } from '../stores/auth';
import AppNavbar from '../components/AppNavbar.vue';

const authStore = useAuthStore();

const ESTADOS = [
  { value: 'PENDIENTE', label: 'Pendiente', color: '#475569', bg: '#f1f5f9' },
  { value: 'EN_PROGRESO', label: 'En progreso', color: '#1d4ed8', bg: '#dbeafe' },
  { value: 'EN_ESPERA', label: 'En espera', color: '#b45309', bg: '#fef3c7' },
  { value: 'COMPLETADO', label: 'Completado', color: '#15803d', bg: '#dcfce7' },
  { value: 'CANCELADO', label: 'Cancelado', color: '#b91c1c', bg: '#fee2e2' }
];

const CRITICIDADES = [
  { value: 'BAJO', label: 'Bajo', color: '#15803d', bg: '#dcfce7' },
  { value: 'MEDIO', label: 'Medio', color: '#b45309', bg: '#fef3c7' },
  { value: 'ALTO', label: 'Alto', color: '#b91c1c', bg: '#fee2e2' }
];

const COMMON_AREAS = [
  'Geotecnia', 'Laboratorio', 'Operaciones', 'Mantenimiento',
  'Dique Principal', 'Dique Lateral', 'Planta', 'Seguridad', 'Administración'
];

const pendientes = ref([]);
const loading = ref(true);
const error = ref('');

const searchQuery = ref('');
const filterEstado = ref('ALL');
const filterArea = ref('ALL');
const filterCriticidad = ref('ALL');

const fetchPendientes = async () => {
  loading.value = true;
  error.value = '';
  try {
    const { data } = await api.get('/api/v1/pendientes');
    pendientes.value = Array.isArray(data) ? data : [];
  } catch (e) {
    console.error('Error cargando pendientes:', e);
    error.value = 'No se pudieron cargar los pendientes. Intenta recargar la página.';
  } finally {
    loading.value = false;
  }
};

const estadoInfo = (value) => ESTADOS.find(e => e.value === value) || { value, label: value || 'Sin estado', color: '#64748b', bg: '#f1f5f9' };
const estadoLabel = (value) => estadoInfo(value).label;
const estadoStyle = (value) => {
  const info = estadoInfo(value);
  return { color: info.color, backgroundColor: info.bg, borderColor: info.color + '55' };
};

// Criticidad (Bajo / Medio / Alto). Los registros antiguos sin dato se muestran como Medio.
const criticidadInfo = (value) => CRITICIDADES.find(c => c.value === value) || CRITICIDADES[1];
const criticidadLabel = (value) => criticidadInfo(value).label;
const criticidadStyle = (value) => {
  const info = criticidadInfo(value);
  return { color: info.color, backgroundColor: info.bg, borderColor: info.color + '55' };
};

const progressColor = (avance) => {
  const v = Number(avance) || 0;
  if (v >= 100) return '#16a34a';
  if (v >= 75) return '#2563eb';
  if (v >= 50) return '#d97706';
  if (v > 0) return '#ea580c';
  return '#94a3b8';
};

const formatFecha = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString('es-PE', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false
  });
};

const formatFechaCorta = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: '2-digit' });
};

const areaFilterOptions = computed(() => {
  const set = new Set(pendientes.value.map(p => p.area).filter(Boolean));
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
});

const areaSuggestions = computed(() => {
  const set = new Set([...COMMON_AREAS, ...areaFilterOptions.value]);
  return Array.from(set);
});

const hasActiveFilters = computed(() => searchQuery.value.trim() !== '' || filterEstado.value !== 'ALL' || filterArea.value !== 'ALL' || filterCriticidad.value !== 'ALL');

const filteredPendientes = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return pendientes.value.filter(p => {
    const matchQ = !q
      || (p.detalle || '').toLowerCase().includes(q)
      || (p.area || '').toLowerCase().includes(q)
      || (p.creadoPor || '').toLowerCase().includes(q)
      || (p.actualizadoPor || '').toLowerCase().includes(q)
      || criticidadLabel(p.criticidad).toLowerCase().includes(q);
    const matchE = filterEstado.value === 'ALL' || p.estado === filterEstado.value;
    const matchA = filterArea.value === 'ALL' || p.area === filterArea.value;
    const matchC = filterCriticidad.value === 'ALL' || criticidadInfo(p.criticidad).value === filterCriticidad.value;
    return matchQ && matchE && matchA && matchC;
  });
});

// Ordenamiento por columnas
const sortKey = ref('fechaCreacion');
const sortDir = ref('desc');

const toggleSort = (key) => {
  if (sortKey.value === key) {
    sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = key;
    sortDir.value = 'asc';
  }
};

const sortClass = (key) => ({
  sorted: sortKey.value === key,
  'sort-asc': sortKey.value === key && sortDir.value === 'asc',
  'sort-desc': sortKey.value === key && sortDir.value === 'desc'
});

const sortArrow = (key) => {
  if (sortKey.value !== key) return '↕';
  return sortDir.value === 'asc' ? '▲' : '▼';
};

const estadoOrder = (value) => {
  const idx = ESTADOS.findIndex(e => e.value === value);
  return idx < 0 ? 99 : idx;
};

const criticidadOrder = (value) => {
  const idx = CRITICIDADES.findIndex(c => c.value === value);
  return idx < 0 ? CRITICIDADES.findIndex(c => c.value === 'MEDIO') : idx;
};

const sortedPendientes = computed(() => {
  const key = sortKey.value;
  const dir = sortDir.value === 'asc' ? 1 : -1;
  return [...filteredPendientes.value].sort((a, b) => {
    if (key === 'avance') {
      return ((Number(a.avance) || 0) - (Number(b.avance) || 0)) * dir;
    }
    if (key === 'estado') {
      return (estadoOrder(a.estado) - estadoOrder(b.estado)) * dir;
    }
    if (key === 'criticidad') {
      return (criticidadOrder(a.criticidad) - criticidadOrder(b.criticidad)) * dir;
    }
    if (key === 'fechaCreacion' || key === 'fechaActualizacion') {
      const ta = a[key] ? new Date(a[key]).getTime() : 0;
      const tb = b[key] ? new Date(b[key]).getTime() : 0;
      return (ta - tb) * dir;
    }
    const va = (a[key] ?? '').toString().toLowerCase();
    const vb = (b[key] ?? '').toString().toLowerCase();
    if (!va && vb) return 1;
    if (va && !vb) return -1;
    return va.localeCompare(vb, 'es') * dir;
  });
});

const countByEstado = (value) => pendientes.value.filter(p => p.estado === value).length;

const setEstadoFilter = (value) => {
  filterEstado.value = filterEstado.value === value && value !== 'ALL' ? 'ALL' : value;
};

const clearFilters = () => {
  searchQuery.value = '';
  filterEstado.value = 'ALL';
  filterArea.value = 'ALL';
  filterCriticidad.value = 'ALL';
};

// Crear / Editar
const showFormModal = ref(false);
const editingId = ref(null);
const saving = ref(false);
const formError = ref('');
const form = reactive({ detalle: '', area: '', estado: 'PENDIENTE', criticidad: 'MEDIO', avance: 0 });

const resetForm = () => {
  form.detalle = '';
  form.area = '';
  form.estado = 'PENDIENTE';
  form.criticidad = 'MEDIO';
  form.avance = 0;
  formError.value = '';
};

const openCreate = () => {
  resetForm();
  editingId.value = null;
  showFormModal.value = true;
};

const openEdit = (p) => {
  form.detalle = p.detalle || '';
  form.area = p.area || '';
  form.estado = p.estado || 'PENDIENTE';
  form.criticidad = CRITICIDADES.some(c => c.value === p.criticidad) ? p.criticidad : 'MEDIO';
  form.avance = Number.isFinite(Number(p.avance)) ? Number(p.avance) : 0;
  editingId.value = p.id;
  formError.value = '';
  showFormModal.value = true;
};

const closeForm = () => {
  showFormModal.value = false;
  editingId.value = null;
  formError.value = '';
};

const upsertPendiente = (item) => {
  const idx = pendientes.value.findIndex(p => p.id === item.id);
  if (idx >= 0) {
    pendientes.value.splice(idx, 1, item);
  } else {
    pendientes.value.unshift(item);
  }
  if (selected.value && selected.value.id === item.id) {
    selected.value = item;
  }
};

const submitForm = async () => {
  const payload = {
    detalle: (form.detalle || '').trim(),
    area: (form.area || '').trim(),
    estado: form.estado,
    criticidad: form.criticidad,
    avance: Math.min(100, Math.max(0, Number(form.avance) || 0))
  };
  if (!payload.detalle) {
    formError.value = 'El detalle es obligatorio.';
    return;
  }
  if (!payload.area) {
    formError.value = 'El área es obligatoria.';
    return;
  }
  saving.value = true;
  formError.value = '';
  try {
    let saved;
    if (editingId.value) {
      const { data } = await api.put(`/api/v1/pendientes/${editingId.value}`, payload);
      saved = data;
    } else {
      const { data } = await api.post('/api/v1/pendientes', payload);
      saved = data;
    }
    upsertPendiente(saved);
    closeForm();
  } catch (e) {
    console.error('Error guardando pendiente:', e);
    formError.value = e.response?.data?.message || 'No se pudo guardar el pendiente.';
  } finally {
    saving.value = false;
  }
};

// Detalle y actualizaciones
const showDetailModal = ref(false);
const selected = ref(null);
const savingUpdate = ref(false);
const detailError = ref('');
const detailForm = reactive({ comentario: '', avance: 0, estado: 'PENDIENTE' });

const openDetail = (p) => {
  selected.value = p;
  detailForm.comentario = '';
  detailForm.avance = Number.isFinite(Number(p.avance)) ? Number(p.avance) : 0;
  detailForm.estado = p.estado || 'PENDIENTE';
  detailError.value = '';
  showDetailModal.value = true;
};

const selectedUpdates = computed(() => {
  const list = selected.value?.updates || [];
  return [...list].sort((a, b) => {
    const ta = a.fecha ? new Date(a.fecha).getTime() : 0;
    const tb = b.fecha ? new Date(b.fecha).getTime() : 0;
    return tb - ta;
  });
});

const submitUpdate = async () => {
  if (!selected.value) return;
  const comentario = (detailForm.comentario || '').trim();
  if (!comentario) {
    detailError.value = 'Escribe el detalle de la actualización.';
    return;
  }
  savingUpdate.value = true;
  detailError.value = '';
  try {
    const payload = {
      comentario,
      avance: Math.min(100, Math.max(0, Number(detailForm.avance) || 0)),
      estado: detailForm.estado
    };
    const { data } = await api.post(`/api/v1/pendientes/${selected.value.id}/updates`, payload);
    upsertPendiente(data);
    selected.value = data;
    detailForm.comentario = '';
    detailForm.avance = data.avance ?? detailForm.avance;
    detailForm.estado = data.estado || detailForm.estado;
  } catch (e) {
    console.error('Error agregando actualización:', e);
    detailError.value = e.response?.data?.message || 'No se pudo guardar la actualización.';
  } finally {
    savingUpdate.value = false;
  }
};

// Eliminar
const canDelete = (p) => {
  if (!p) return false;
  return authStore.role === 'ADMIN' || (authStore.username && authStore.username === p.creadoPor);
};

const deletePendiente = async (p) => {
  if (!p) return;
  const resumen = (p.detalle || '').length > 60 ? (p.detalle || '').slice(0, 60) + '...' : (p.detalle || '');
  if (!confirm(`¿Eliminar el pendiente "${resumen}" y todo su historial?`)) return;
  try {
    await api.delete(`/api/v1/pendientes/${p.id}`);
    pendientes.value = pendientes.value.filter(x => x.id !== p.id);
    if (selected.value && selected.value.id === p.id) {
      showDetailModal.value = false;
      selected.value = null;
    }
  } catch (e) {
    console.error('Error eliminando pendiente:', e);
    alert(e.response?.data?.message || 'No se pudo eliminar el pendiente.');
  }
};

onMounted(fetchPendientes);
</script>

<style scoped>
.pendientes-view {
  min-height: 100vh;
  background: #f8fafc;
  padding-bottom: 1.5rem;
}

.pendientes-container {
  padding: 0 0.85rem;
  max-width: 1400px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.sub-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem 0.85rem;
  background: white;
  border-radius: 10px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  border: 1px solid #e2e8f0;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

.title-section {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.sub-header h1 {
  font-size: 1.05rem;
  font-weight: 800;
  margin: 0;
  color: #0f172a;
}

.counter-text {
  font-size: 0.72rem;
  color: #64748b;
  font-weight: 600;
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  background: #4f46e5;
  color: #fff;
  border: 1px solid #4f46e5;
  padding: 0.42rem 0.85rem;
  border-radius: 9px;
  font-weight: 700;
  font-size: 0.78rem;
  cursor: pointer;
  transition: all 0.18s ease;
}

.btn-primary:hover:not(:disabled) {
  background: #4338ca;
  border-color: #4338ca;
  box-shadow: 0 2px 8px rgba(79, 70, 229, 0.3);
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  background: #f8fafc;
  color: #334155;
  border: 1px solid #cbd5e1;
  padding: 0.42rem 0.85rem;
  border-radius: 9px;
  font-weight: 700;
  font-size: 0.78rem;
  cursor: pointer;
  transition: all 0.18s ease;
}

.btn-secondary:hover:not(:disabled) {
  background: #e2e8f0;
}

.btn-danger-ghost {
  background: #fef2f2;
  color: #dc2626;
  border: 1px solid #fecaca;
  padding: 0.42rem 0.85rem;
  border-radius: 9px;
  font-weight: 700;
  font-size: 0.78rem;
  cursor: pointer;
  transition: all 0.18s ease;
}

.btn-danger-ghost:hover {
  background: #dc2626;
  color: #fff;
  border-color: #dc2626;
}

/* Resumen por estado */
.summary-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.summary-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.22rem 0.6rem;
  border-radius: 50px;
  border: 1px solid #e2e8f0;
  background: #fff;
  font-size: 0.7rem;
  font-weight: 600;
  color: #475569;
  cursor: pointer;
  transition: all 0.15s ease;
}

.summary-chip:hover {
  filter: brightness(0.97);
  transform: translateY(-1px);
}

.summary-chip.active {
  outline: 2px solid currentColor;
  outline-offset: 1px;
  font-weight: 800;
}

.summary-chip .dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

/* Filtros */
.filters-card {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 0.45rem 0.6rem;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
}

.search-box {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 220px;
}

.search-icon {
  position: absolute;
  left: 0.55rem;
  font-size: 0.78rem;
  opacity: 0.7;
}

.search-input {
  width: 100%;
  padding: 0.36rem 1.7rem 0.36rem 1.8rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.78rem;
  color: #0f172a;
  background: #f8fafc;
  outline: none;
  transition: border-color 0.15s, background 0.15s;
}

.search-input:focus {
  border-color: #818cf8;
  background: #fff;
}

.clear-btn {
  position: absolute;
  right: 0.4rem;
  border: none;
  background: transparent;
  color: #64748b;
  cursor: pointer;
  font-size: 0.72rem;
  padding: 0.1rem 0.2rem;
}

.filter-select {
  padding: 0.36rem 0.5rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.78rem;
  color: #334155;
  background: #f8fafc;
  outline: none;
  cursor: pointer;
}

.filter-select:focus {
  border-color: #818cf8;
  background: #fff;
}

.btn-clear-filters {
  background: none;
  border: none;
  color: #6366f1;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
  padding: 0.2rem 0.35rem;
}

.btn-clear-filters:hover {
  text-decoration: underline;
}

/* Tabla */
.table-wrap {
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  overflow-x: auto;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.05);
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 0.79rem;
  line-height: 1.25;
  color: #334155;
}

/* Anchos fijos por columna para que un texto largo no ensanche ni desborde la tabla */
.data-table thead th:nth-child(1) { width: auto; }
.data-table thead th:nth-child(2) { width: 112px; }
.data-table thead th:nth-child(3) { width: 105px; }
.data-table thead th:nth-child(4) { width: 100px; }
.data-table thead th:nth-child(5) { width: 150px; }
.data-table thead th:nth-child(6) { width: 140px; }
.data-table thead th:nth-child(7) { width: 150px; }
.data-table thead th:nth-child(8) { width: 70px; }

.data-table thead th {
  text-align: left;
  padding: 0.34rem 0.6rem;
  font-size: 0.6rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #94a3b8;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  white-space: nowrap;
}

.data-table thead th.th-sortable {
  cursor: pointer;
  user-select: none;
  transition: color 0.15s, background-color 0.15s;
}

.data-table thead th.th-sortable:hover {
  color: #475569;
  background: #eef2ff;
}

.data-table thead th.sorted {
  color: #4338ca;
}

.sort-arrow {
  display: inline-block;
  margin-left: 0.15rem;
  font-size: 0.6rem;
  opacity: 0.5;
}

.data-table thead th.sorted .sort-arrow {
  opacity: 1;
}

.data-table tbody tr {
  cursor: pointer;
  transition: background-color 0.12s;
}

.data-table tbody tr:nth-child(even) {
  background: #fafbfd;
}

.data-table tbody tr:hover {
  background: #eef2ff;
}

.data-table tbody td {
  padding: 0.36rem 0.6rem;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.data-table tbody tr:last-child td {
  border-bottom: none;
}

/* Detalle: permite saltos de línea y corta a 2 líneas; el texto completo se ve en el tooltip y en el modal */
.data-table td.td-detalle {
  white-space: normal;
  overflow-wrap: anywhere;
  word-break: break-word;
  text-overflow: clip;
}

.detalle-cell {
  display: flex;
  align-items: flex-start;
  gap: 0.35rem;
  min-width: 0;
}

.detalle-text {
  flex: 1;
  min-width: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-weight: 600;
  color: #0f172a;
  line-height: 1.3;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.updates-count {
  flex-shrink: 0;
  font-size: 0.65rem;
  font-weight: 700;
  color: #6366f1;
  background: #eef2ff;
  border-radius: 20px;
  padding: 0.04rem 0.4rem;
  white-space: nowrap;
}

.area-pill {
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
  box-sizing: border-box;
  background: #f1f5f9;
  color: #334155;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 0.1rem 0.45rem;
  font-size: 0.7rem;
  font-weight: 700;
}

.estado-badge {
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: middle;
  padding: 0.12rem 0.5rem;
  border-radius: 50px;
  border: 1px solid transparent;
  font-size: 0.68rem;
  font-weight: 800;
}

.progress-cell {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  min-width: 130px;
}

.progress-track {
  flex: 1;
  height: 7px;
  border-radius: 50px;
  background: #eef2f7;
  overflow: hidden;
  min-width: 70px;
}

.progress-track.big {
  height: 10px;
  flex: none;
  width: 100%;
}

.progress-fill {
  height: 100%;
  border-radius: 50px;
  transition: width 0.25s ease, background-color 0.25s ease;
}

.progress-num {
  font-size: 0.72rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: #334155;
  min-width: 2.4rem;
  text-align: right;
}

.td-date {
  font-size: 0.74rem;
  color: #475569;
  font-variant-numeric: tabular-nums;
}

.td-user {
  font-size: 0.72rem;
  line-height: 1.25;
}

.user-mini {
  display: block;
  font-weight: 700;
  color: #334155;
}

.date-mini {
  display: block;
  color: #94a3b8;
  font-size: 0.66rem;
}

.muted {
  color: #94a3b8;
  font-style: italic;
}

.td-actions {
  text-align: right;
}

.icon-btn {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  cursor: pointer;
  font-size: 0.72rem;
  transition: background-color 0.12s, border-color 0.12s;
}

.icon-btn.edit:hover {
  background: #e0e7ff;
  border-color: #c7d2fe;
}

.icon-btn.delete:hover {
  background: #fee2e2;
  border-color: #fecaca;
}

.state-msg {
  text-align: center;
  padding: 3rem 1rem;
  color: #64748b;
  font-weight: 600;
  font-size: 0.9rem;
}

.error-banner {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
  padding: 0.6rem 0.8rem;
  border-radius: 9px;
  font-size: 0.8rem;
  font-weight: 600;
}

.empty-card {
  background: #fff;
  border: 1px dashed #cbd5e1;
  border-radius: 14px;
  padding: 2.5rem 1rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}

.empty-icon {
  font-size: 2rem;
}

.empty-card h3 {
  margin: 0;
  font-size: 0.95rem;
  color: #334155;
}

.empty-card p {
  margin: 0 0 0.4rem 0;
  font-size: 0.8rem;
  color: #64748b;
}

/* Modales */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(3px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.modal-backdrop.top {
  z-index: 1010;
}

.modal-card {
  background: #fff;
  border-radius: 14px;
  width: 100%;
  max-width: 560px;
  max-height: 92vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 35px -8px rgba(15, 23, 42, 0.3);
  overflow: hidden;
}

.modal-card.wide {
  max-width: 720px;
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

.detail-title {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  flex-wrap: wrap;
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
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.form-group label {
  font-size: 0.72rem;
  font-weight: 800;
  color: #475569;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.form-row {
  display: flex;
  gap: 0.7rem;
  flex-wrap: wrap;
}

.flex-1 {
  flex: 1;
  min-width: 180px;
}

.form-control {
  width: 100%;
  box-sizing: border-box;
  padding: 0.45rem 0.6rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.82rem;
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

textarea.form-control {
  resize: vertical;
  min-height: 70px;
}

.range-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.range-input {
  flex: 1;
  accent-color: #4f46e5;
  cursor: pointer;
}

.range-number {
  width: 74px;
  flex: none;
  text-align: center;
  font-weight: 700;
}

.range-symbol {
  font-size: 0.8rem;
  font-weight: 700;
  color: #64748b;
}

.modal-footer {
  padding: 0.7rem 1.1rem;
  border-top: 1px solid #e2e8f0;
  background: #f8fafc;
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  align-items: center;
}

.modal-footer.space-between {
  justify-content: space-between;
}

.footer-right {
  display: flex;
  gap: 0.5rem;
  margin-left: auto;
}

/* Detalle */
.detail-text {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.45;
  color: #0f172a;
  font-weight: 600;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: break-word;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 0.65rem 0.8rem;
}

.meta-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem 0.9rem;
}

.meta-item {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
}

.meta-label {
  font-size: 0.62rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #94a3b8;
}

.meta-value {
  font-size: 0.79rem;
  font-weight: 600;
  color: #334155;
  word-break: break-word;
}

.detail-progress {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.detail-progress-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.78rem;
}

.detail-progress-head b {
  font-size: 0.92rem;
  font-variant-numeric: tabular-nums;
}

.update-form-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 0.75rem 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.update-form-card h4,
.history-section h4 {
  margin: 0;
  font-size: 0.82rem;
  font-weight: 800;
  color: #334155;
}

.update-form-row {
  display: flex;
  align-items: flex-end;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.update-field {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 130px;
}

.update-field.grow {
  flex: 1;
  min-width: 170px;
}

.update-field label {
  font-size: 0.66rem;
  font-weight: 800;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.update-btn {
  white-space: nowrap;
}

.error-inline {
  margin: 0;
  color: #b91c1c;
  font-size: 0.76rem;
  font-weight: 700;
}

.hint-text {
  font-size: 0.66rem;
  color: #94a3b8;
}

.history-section {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.history-empty {
  font-size: 0.78rem;
  color: #94a3b8;
  font-style: italic;
  padding: 0.5rem 0;
}

.history-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.history-item {
  display: flex;
  gap: 0.55rem;
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 0.55rem 0.65rem;
}

.history-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #e0e7ff;
  color: #4338ca;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 0.78rem;
  flex-shrink: 0;
}

.history-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.history-head {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
  font-size: 0.74rem;
}

.history-head b {
  color: #0f172a;
}

.history-date {
  color: #94a3b8;
  font-size: 0.68rem;
  font-variant-numeric: tabular-nums;
}

.history-avance {
  margin-left: auto;
  font-size: 0.66rem;
  font-weight: 800;
  border-radius: 20px;
  padding: 0.06rem 0.42rem;
  white-space: nowrap;
}

.history-comment {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.4;
  color: #334155;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: break-word;
}

@media (max-width: 760px) {
  .data-table {
    min-width: 660px;
  }

  .data-table .col-optional {
    display: none;
  }

  .meta-grid {
    grid-template-columns: 1fr;
  }

  .modal-footer.space-between {
    flex-wrap: wrap;
    gap: 0.4rem;
  }
}
</style>
