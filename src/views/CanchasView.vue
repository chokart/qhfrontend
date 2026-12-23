<template>
  <div class="canchas-view">
    <AppNavbar />

    <div class="canchas-container">
      <div class="sub-header">
        <div class="title-section">
          <h1>{{ esPrincipal ? 'Canchas · Dique Principal' : 'Canchas · Dique Lateral' }}</h1>
        </div>
        <div class="stats-bar">
          <button class="btn-pdf" @click="downloadReport" :disabled="loading">
            <span>📄</span> Exportar PDF
          </button>
          <label v-if="esPrincipal" class="btn-upload-report btn-upload-perfil" :class="{ disabled: uploadingReport || loading }" title="Subir perfil.pdf para actualizar alturas msnm">
            <span>📐</span> {{ uploadingReportType === 'perfil' ? 'Procesando...' : 'Subir Perfil (Niveles)' }}
            <input type="file" accept=".pdf" @change="onPerfilSelected" hidden :disabled="uploadingReport || loading" />
          </label>
          <label class="btn-upload-report btn-upload-canchas" :class="{ disabled: uploadingReport || loading }" title="Subir canchas.pdf para actualizar estados y comentarios">
            <span>📋</span> {{ uploadingReportType === 'canchas' ? 'Procesando...' : 'Subir Canchas (Estados)' }}
            <input type="file" accept=".pdf" @change="onCanchasSelected" hidden :disabled="uploadingReport || loading" />
          </label>
        </div>
      </div>

      <div v-if="loading" class="loading-state">
        Cargando información de canchas...
      </div>

      <div v-else class="content-wrapper">
        <!-- Sección de Niveles (Dique Principal) -->
        <transition name="fade">
          <div v-if="esPrincipal" class="canchas-section-block">
            <div class="section-header-wrap">
              <div class="section-title">
                <h2>Canchas Dique Principal</h2>
                <span class="stat-badge">Promedio Altura: {{ avgHeight.toFixed(2) }}m</span>
                <span v-if="heightRange" class="height-legend" title="Rojo = cancha con nivel más bajo · Verde = cancha con nivel más alto">
                  <span class="height-legend-label">Nivel</span>
                  <span class="height-legend-min">{{ formatHeight(heightRange.min) }}</span>
                  <span class="height-legend-bar"></span>
                  <span class="height-legend-max">{{ formatHeight(heightRange.max) }}</span>
                </span>
                <span class="counter-text">({{ filteredNiveles.length }} de {{ canchasNiveles.length }} visibles)</span>
                <button v-if="totalHiddenCount > 0" class="btn-reset-visibility" @click="showAllCanchas">
                  🔄 Mostrar todas ({{ totalHiddenCount }})
                </button>
              </div>

              <!-- Resumen por Estado (Dique Principal) -->
              <div class="status-summary-bar" v-if="filteredNiveles.length > 0">
                <span 
                  v-for="item in statusCountsPrincipal" 
                  :key="'st_p_'+item.status"
                  class="status-count-chip"
                  :style="{ backgroundColor: getStatusColor(item.status) + '18', color: getStatusColor(item.status), borderColor: getStatusColor(item.status) + '50' }"
                >
                  <span class="dot" :style="{ backgroundColor: getStatusColor(item.status) }"></span>
                  <b>{{ item.count }}</b> {{ formatStatusText(item.status) }}
                </span>
              </div>
            </div>

            <!-- VISTA TABLA (Dique Principal) -->
            <div v-if="filteredNiveles.length > 0" class="dark-table-wrap">
              <table class="dark-table">
                <thead>
                  <tr>
                    <th class="th-sortable" :class="sortClass('number')" @click="toggleSort('number')">Cancha <span class="sort-arrow">{{ sortArrow('number') }}</span></th>
                    <th class="th-sortable" :class="sortClass('status')" @click="toggleSort('status')">Estado <span class="sort-arrow">{{ sortArrow('status') }}</span></th>
                    <th class="th-sortable" :class="sortClass('level')" @click="toggleSort('level')">Nivel <span class="sort-arrow">{{ sortArrow('level') }}</span></th>
                    <th class="th-sortable" :class="sortClass('operatorName')" @click="toggleSort('operatorName')">Operador <span class="sort-arrow">{{ sortArrow('operatorName') }}</span></th>
                    <th class="th-sortable col-optional" :class="sortClass('comment')" @click="toggleSort('comment')">Comentario <span class="sort-arrow">{{ sortArrow('comment') }}</span></th>
                    <th class="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="cancha in sortedNiveles" :key="'tn_'+cancha.id" @click="openModalNivel(cancha)">
                    <td class="dt-cancha">#{{ cancha.number }}</td>
                    <td class="dt-status" :style="{ color: getStatusColor(cancha.status) }">
                      <span>{{ formatStatusText(cancha.status) }}</span>
                      <span v-if="cancha.status === 'COMPACTADO'" class="approval-mini-badges" title="Aprobaciones requeridas para volver a POR CICLONEAR">
                        <span :class="['mini-badge', cancha.labApproved ? 'ok' : 'wait']">Lab {{ cancha.labApproved ? '✓' : '⏳' }}</span>
                        <span :class="['mini-badge', cancha.geoApproved ? 'ok' : 'wait']">Geo {{ cancha.geoApproved ? '✓' : '⏳' }}</span>
                      </span>
                    </td>
                    <td class="dt-level" :title="heightTitle(cancha.currentHeight)">
                      <div class="level-cell">
                        <span class="level-value" :style="{ color: heightColor(cancha.currentHeight) }">{{ formatHeight(cancha.currentHeight) }}</span>
                        <span class="level-bar-track">
                          <span class="level-bar-fill" :style="{ width: heightBarWidth(cancha.currentHeight), backgroundColor: heightColor(cancha.currentHeight) }"></span>
                        </span>
                      </div>
                    </td>
                    <td :class="{ 'dt-muted': !cancha.operatorName }">{{ cancha.operatorName || 'Sin asignar' }}</td>
                    <td class="col-optional dt-comment" :title="cancha.comment || ''" :class="{ 'dt-muted': !cancha.comment }">{{ cancha.comment || '—' }}</td>
                    <td class="dt-actions">
                      <button class="dt-btn-edit" @click.stop="openModalNivel(cancha)" title="Editar">✏️</button>
                      <button class="dt-btn-hide" @click.stop="toggleCanchaPrincipal(cancha.id)" title="Ocultar">🙈</button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div v-else class="empty-section-msg">
              No hay canchas visibles en esta sección (ocultadas o filtradas).
            </div>
          </div>
        </transition>

        <!-- Sección de Capas (Dique Lateral) -->
        <transition name="fade">
          <div v-if="!esPrincipal" class="canchas-section-block">
            <div class="section-header-wrap">
              <div class="section-title">
                <h2>Canchas Dique Lateral</h2>
                <span class="stat-badge">Promedio Capa: {{ avgCapa.toFixed(2) }}</span>
                <span v-if="capaRange" class="height-legend" title="Rojo = capa más baja · Verde = capa más alta">
                  <span class="height-legend-label">Capa</span>
                  <span class="height-legend-min">{{ capaRange.min }}</span>
                  <span class="height-legend-bar"></span>
                  <span class="height-legend-max">{{ capaRange.max }}</span>
                </span>
                <span class="counter-text">({{ filteredCapas.length }} de {{ canchasCapas.length }} visibles)</span>
                <button v-if="totalHiddenCount > 0" class="btn-reset-visibility" @click="showAllCanchas">
                  🔄 Mostrar todas ({{ totalHiddenCount }})
                </button>
              </div>

              <!-- Resumen por Estado (Dique Lateral) -->
              <div class="status-summary-bar" v-if="filteredCapas.length > 0">
                <span 
                  v-for="item in statusCountsLateral" 
                  :key="'st_l_'+item.status"
                  class="status-count-chip"
                  :style="{ backgroundColor: getStatusColor(item.status) + '18', color: getStatusColor(item.status), borderColor: getStatusColor(item.status) + '50' }"
                >
                  <span class="dot" :style="{ backgroundColor: getStatusColor(item.status) }"></span>
                  <b>{{ item.count }}</b> {{ formatStatusText(item.status) }}
                </span>
              </div>
            </div>

            <!-- VISTA TABLA (Dique Lateral) -->
            <div v-if="filteredCapas.length > 0" class="dark-table-wrap">
              <table class="dark-table">
                <thead>
                  <tr>
                    <th class="th-sortable" :class="sortClass('number')" @click="toggleSort('number')">Cancha <span class="sort-arrow">{{ sortArrow('number') }}</span></th>
                    <th class="th-sortable" :class="sortClass('status')" @click="toggleSort('status')">Estado <span class="sort-arrow">{{ sortArrow('status') }}</span></th>
                    <th class="th-sortable" :class="sortClass('level')" @click="toggleSort('level')">Nivel <span class="sort-arrow">{{ sortArrow('level') }}</span></th>
                    <th class="th-sortable" :class="sortClass('operatorName')" @click="toggleSort('operatorName')">Operador <span class="sort-arrow">{{ sortArrow('operatorName') }}</span></th>
                    <th class="th-sortable col-optional" :class="sortClass('comment')" @click="toggleSort('comment')">Comentario <span class="sort-arrow">{{ sortArrow('comment') }}</span></th>
                    <th class="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="cancha in sortedCapas" :key="'tc_'+cancha.id" @click="openModalCapa(cancha)">
                    <td class="dt-cancha">#{{ cancha.number }}</td>
                    <td class="dt-status" :style="{ color: getStatusColor(cancha.status) }">
                      <span>{{ formatStatusText(cancha.status) }}</span>
                      <span v-if="cancha.status === 'COMPACTADO'" class="approval-mini-badges" title="Aprobaciones requeridas para volver a POR CICLONEAR">
                        <span :class="['mini-badge', cancha.labApproved ? 'ok' : 'wait']">Lab {{ cancha.labApproved ? '✓' : '⏳' }}</span>
                        <span :class="['mini-badge', cancha.geoApproved ? 'ok' : 'wait']">Geo {{ cancha.geoApproved ? '✓' : '⏳' }}</span>
                      </span>
                    </td>
                    <td class="dt-level" :title="capaTitle(cancha.currentCapa)">
                      <div class="level-cell">
                        <span class="level-value" :class="{ 'dt-muted': !cancha.currentCapa }" :style="{ color: capaColor(cancha.currentCapa) }">Capa {{ cancha.currentCapa ?? '—' }}</span>
                        <span v-if="cancha.currentCapa" class="level-bar-track">
                          <span class="level-bar-fill" :style="{ width: capaBarWidth(cancha.currentCapa), backgroundColor: capaColor(cancha.currentCapa) }"></span>
                        </span>
                      </div>
                    </td>
                    <td :class="{ 'dt-muted': !cancha.operatorName }">{{ cancha.operatorName || 'Sin asignar' }}</td>
                    <td class="col-optional dt-comment" :title="cancha.comment || ''" :class="{ 'dt-muted': !cancha.comment }">{{ cancha.comment || '—' }}</td>
                    <td class="dt-actions">
                      <button class="dt-btn-edit" @click.stop="openModalCapa(cancha)" title="Editar">✏️</button>
                      <button class="dt-btn-hide" @click.stop="toggleCanchaLateral(cancha.id)" title="Ocultar">🙈</button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div v-else class="empty-section-msg">
              No hay canchas visibles en esta sección (ocultadas o filtradas).
            </div>
          </div>
        </transition>
      </div>
    </div>

    <!-- Modales de Edición -->
    <CanchaModal 
      :show="showModalNivel" 
      :cancha="selectedCanchaNivel" 
      @close="showModalNivel = false" 
      @updated="fetchData"
    />
    <CanchaCapaModal 
      :show="showModalCapa" 
      :cancha="selectedCanchaCapa" 
      @close="showModalCapa = false" 
      @updated="fetchData"
    />

    <!-- Modal de Resultado de Carga del Reporte Geotecnia -->
    <div v-if="showUploadModal" class="modal-backdrop" @click.self="showUploadModal = false">
      <div class="modal-card import-modal">
        <div class="modal-header">
          <h3>{{ uploadModalTitle || 'Procesamiento de Reporte Geotecnia (.pdf)' }}</h3>
          <button class="btn-close" @click="showUploadModal = false">✕</button>
        </div>
        <div class="modal-body">
          <div v-if="uploadingReport" class="loading-state-modal">
            <span class="spinner-icon">🔄</span>
            <p>Procesando archivo PDF y actualizando estados de canchas...</p>
          </div>
          <div v-else-if="uploadError" class="error-msg-banner">
            ⚠️ <b>Error al procesar archivo:</b> {{ uploadError }}
          </div>
          <div v-else-if="uploadResult" class="upload-success">
            <div class="success-banner">
              <span class="banner-icon">✅</span>
              <div>
                <h4>¡Actualización Automática Exitosa!</h4>
                <p>El reporte diario de Geotecnia ha sido analizado y aplicado.</p>
              </div>
            </div>
            <div class="summary-cards-grid">
              <div class="summary-card">
                <span class="summary-num">{{ uploadResult.principalUpdated }}</span>
                <span class="summary-label">Canchas Dique Principal</span>
              </div>
              <div class="summary-card">
                <span class="summary-num">{{ uploadResult.lateralUpdated }}</span>
                <span class="summary-label">Canchas Dique Lateral</span>
              </div>
            </div>
            <div class="logs-section" v-if="uploadResult.logMessages && uploadResult.logMessages.length">
              <h5>Detalle de actualizaciones ({{ uploadResult.logMessages.length }}):</h5>
              <div class="logs-container">
                <ul class="logs-list">
                  <li v-for="(log, idx) in uploadResult.logMessages" :key="idx">{{ log }}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn-modal-close" @click="showUploadModal = false" :disabled="uploadingReport">Cerrar</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import api from '../api';
import AppNavbar from '../components/AppNavbar.vue';
import CanchaModal from '../components/CanchaModal.vue';
import CanchaCapaModal from '../components/CanchaCapaModal.vue';
import { generateCanchasPDF } from '../utils/reportGenerator';
import { getStatusColor, formatStatusText } from '../utils/canchaColors';

const route = useRoute();
// Submódulo activo según la ruta: /canchas/principal o /canchas/lateral
const esPrincipal = computed(() => route.meta.dique !== 'lateral');

const canchasNiveles = ref([]);
const canchasCapas = ref([]);
const loading = ref(true);

const showModalNivel = ref(false);
const selectedCanchaNivel = ref(null);

const showModalCapa = ref(false);
const selectedCanchaCapa = ref(null);

// Estado de Visibilidad
const showVisibilityPanel = ref(false);
const showSectionPrincipal = ref(true);
const showSectionLateral = ref(true);
const selectedStatusFilters = ref([]); // Lista de estados seleccionados (vacío = TODOS)

const formatHeight = (value) => {
  const n = Number(value);
  return value === null || value === undefined || isNaN(n) ? '-- m' : `${n.toFixed(2)} m`;
};

const hiddenPrincipalIds = ref(new Set());
const hiddenLateralIds = ref(new Set());

const statusOptions = [
  { value: 'ALL', label: 'Todos los Estados' },
  { value: 'CICLONEANDO', label: 'Cicloneando' },
  { value: 'POR_CICLONEAR', label: 'Por Ciclonear' },
  { value: 'COMPACTADO', label: 'Compactado' },
  { value: 'POR_COMPACTAR', label: 'Por Compactar' },
  { value: 'POR_PREPARAR_BERMA', label: 'Por Preparar Berma' },
  { value: 'DRENANDO', label: 'Drenando' },
  { value: 'STAND_BY', label: 'Stand By' },
  { value: 'OBSERVADA', label: 'Observadas' }
];

const STATUS_ORDER = [
  'CICLONEANDO',
  'POR_CICLONEAR',
  'COMPACTADO',
  'POR_COMPACTAR',
  'POR_PREPARAR_BERMA',
  'DRENANDO',
  'STAND_BY',
  'OBSERVADA'
];

const isStatusSelected = (val) => {
  if (val === 'ALL') return selectedStatusFilters.value.length === 0;
  return selectedStatusFilters.value.includes(val);
};

const toggleStatusFilter = (val) => {
  if (val === 'ALL') {
    selectedStatusFilters.value = [];
  } else {
    const index = selectedStatusFilters.value.indexOf(val);
    if (index > -1) {
      selectedStatusFilters.value.splice(index, 1);
    } else {
      selectedStatusFilters.value.push(val);
    }
  }
  saveVisibilityPreferences();
};

// Cargar preferencias guardadas en localStorage
const loadVisibilityPreferences = () => {
  try {
    const saved = localStorage.getItem('canchas_visibility_prefs');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed.hiddenPrincipal)) hiddenPrincipalIds.value = new Set(parsed.hiddenPrincipal);
      if (Array.isArray(parsed.hiddenLateral)) hiddenLateralIds.value = new Set(parsed.hiddenLateral);
      if (typeof parsed.showPrincipal === 'boolean') showSectionPrincipal.value = parsed.showPrincipal;
      if (typeof parsed.showLateral === 'boolean') showSectionLateral.value = parsed.showLateral;
      if (Array.isArray(parsed.statusFilters)) {
        selectedStatusFilters.value = parsed.statusFilters;
      } else if (typeof parsed.statusFilter === 'string' && parsed.statusFilter !== 'ALL') {
        selectedStatusFilters.value = [parsed.statusFilter];
      }
    }
  } catch (e) {
    console.error("Error loading visibility preferences:", e);
  }
};

// Guardar preferencias en localStorage
const saveVisibilityPreferences = () => {
  try {
    const data = {
      hiddenPrincipal: Array.from(hiddenPrincipalIds.value),
      hiddenLateral: Array.from(hiddenLateralIds.value),
      showPrincipal: showSectionPrincipal.value,
      showLateral: showSectionLateral.value,
      statusFilters: selectedStatusFilters.value
    };
    localStorage.setItem('canchas_visibility_prefs', JSON.stringify(data));
  } catch (e) {
    console.error("Error saving visibility preferences:", e);
  }
};

watch([showSectionPrincipal, showSectionLateral, selectedStatusFilters], saveVisibilityPreferences, { deep: true });

const toggleCanchaPrincipal = (id) => {
  const newSet = new Set(hiddenPrincipalIds.value);
  if (newSet.has(id)) newSet.delete(id);
  else newSet.add(id);
  hiddenPrincipalIds.value = newSet;
  saveVisibilityPreferences();
};

const toggleCanchaLateral = (id) => {
  const newSet = new Set(hiddenLateralIds.value);
  if (newSet.has(id)) newSet.delete(id);
  else newSet.add(id);
  hiddenLateralIds.value = newSet;
  saveVisibilityPreferences();
};

const selectAllPrincipal = (showAll) => {
  if (showAll) {
    hiddenPrincipalIds.value = new Set();
  } else {
    hiddenPrincipalIds.value = new Set(canchasNiveles.value.map(c => c.id));
  }
  saveVisibilityPreferences();
};

const selectAllLateral = (showAll) => {
  if (showAll) {
    hiddenLateralIds.value = new Set();
  } else {
    hiddenLateralIds.value = new Set(canchasCapas.value.map(c => c.id));
  }
  saveVisibilityPreferences();
};

const showAllCanchas = () => {
  if (esPrincipal.value) hiddenPrincipalIds.value = new Set();
  else hiddenLateralIds.value = new Set();
  selectedStatusFilters.value = [];
  saveVisibilityPreferences();
};

const totalHiddenCount = computed(() => {
  return esPrincipal.value ? hiddenPrincipalIds.value.size : hiddenLateralIds.value.size;
});

// Canchas Filtradas Visibles
const filteredNiveles = computed(() => {
  return canchasNiveles.value.filter(c => {
    const notHidden = !hiddenPrincipalIds.value.has(c.id);
    const matchesStatus = selectedStatusFilters.value.length === 0 || selectedStatusFilters.value.includes(c.status);
    return notHidden && matchesStatus;
  });
});

const filteredCapas = computed(() => {
  return canchasCapas.value.filter(c => {
    const notHidden = !hiddenLateralIds.value.has(c.id);
    const matchesStatus = selectedStatusFilters.value.length === 0 || selectedStatusFilters.value.includes(c.status);
    return notHidden && matchesStatus;
  });
});

// Ordenamiento por columnas (clic en la cabecera)
const sortKey = ref('number');
const sortDir = ref('asc');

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

const sortList = (list, isNiveles) => {
  const key = sortKey.value;
  const dir = sortDir.value === 'asc' ? 1 : -1;
  return [...list].sort((a, b) => {
    if (key === 'level') {
      const va = Number(isNiveles ? a.currentHeight : a.currentCapa) || 0;
      const vb = Number(isNiveles ? b.currentHeight : b.currentCapa) || 0;
      return (va - vb) * dir;
    }
    if (key === 'number') {
      return ((Number(a.number) || 0) - (Number(b.number) || 0)) * dir;
    }
    const va = (a[key] ?? '').toString().toLowerCase();
    const vb = (b[key] ?? '').toString().toLowerCase();
    // Los vacíos siempre al final, sin importar la dirección
    if (!va && vb) return 1;
    if (va && !vb) return -1;
    return va.localeCompare(vb, 'es') * dir;
  });
};

const sortedNiveles = computed(() => sortList(filteredNiveles.value, true));
const sortedCapas = computed(() => sortList(filteredCapas.value, false));

const downloadReport = () => {
  if (esPrincipal.value) generateCanchasPDF(filteredNiveles.value, []);
  else generateCanchasPDF([], filteredCapas.value);
};

// Carga de Reportes Geotecnia (.pdf) - Perfil (Niveles) y Canchas (Estados)
const uploadingReport = ref(false);
const uploadingReportType = ref('');
const showUploadModal = ref(false);
const uploadResult = ref(null);
const uploadError = ref('');
const uploadModalTitle = ref('');

const onPerfilSelected = async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  await processPdfUpload('/api/v1/canchas/upload-perfil', file, 'perfil', 'Procesamiento de Perfil (Niveles msnm)');
  event.target.value = '';
};

const onCanchasSelected = async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  await processPdfUpload('/api/v1/canchas/upload-canchas', file, 'canchas', 'Procesamiento de Canchas (Estados y Comentarios)');
  event.target.value = '';
};

const processPdfUpload = async (endpoint, file, typeKey, title) => {
  uploadingReport.value = true;
  uploadingReportType.value = typeKey;
  uploadError.value = '';
  uploadResult.value = null;
  uploadModalTitle.value = title;
  showUploadModal.value = true;

  try {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post(endpoint, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    uploadResult.value = response.data;
    await fetchData();
  } catch (err) {
    console.error('Error al procesar reporte PDF:', err);
    uploadError.value = typeof err.response?.data === 'string' 
      ? err.response.data 
      : 'Ocurrió un error al procesar el reporte PDF.';
  } finally {
    uploadingReport.value = false;
    uploadingReportType.value = '';
  }
};

const fetchData = async () => {
  try {
    const [resNiveles, resCapas] = await Promise.all([
      api.get('/api/v1/canchas'),
      api.get('/api/v1/canchas-capas')
    ]);
    canchasNiveles.value = resNiveles.data;
    canchasCapas.value = resCapas.data;
  } catch (error) {
    console.error("Error fetching canchas:", error);
  } finally {
    loading.value = false;
  }
};

const openModalNivel = (cancha) => {
  selectedCanchaNivel.value = cancha;
  showModalNivel.value = true;
};

const openModalCapa = (cancha) => {
  selectedCanchaCapa.value = cancha;
  showModalCapa.value = true;
};

const avgHeight = computed(() => {
  if (filteredNiveles.value.length === 0) return 0;
  const sum = filteredNiveles.value.reduce((acc, c) => acc + c.currentHeight, 0);
  return sum / filteredNiveles.value.length;
});

// Escala visual de niveles del Dique Principal (rojo = más baja, verde = más alta).
// Se calcula con todas las canchas del dique para que los colores sean estables
// aunque se oculten filas.
const heightRange = computed(() => {
  const values = canchasNiveles.value
    .map(c => Number(c.currentHeight))
    .filter(v => Number.isFinite(v) && v > 0);
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  return { min, max, span: max - min };
});

const heightRatio = (value) => {
  const v = Number(value);
  const range = heightRange.value;
  if (!range || !Number.isFinite(v) || v <= 0) return null;
  if (range.span <= 0) return 0.5;
  return Math.min(1, Math.max(0, (v - range.min) / range.span));
};

const heightColor = (value) => {
  const ratio = heightRatio(value);
  if (ratio === null) return '#94a3b8';
  const hue = Math.round(2 + ratio * 128); // 2 = rojo (bajo) ... 130 = verde (alto)
  return `hsl(${hue}, 72%, 38%)`;
};

const heightBarWidth = (value) => {
  const ratio = heightRatio(value);
  if (ratio === null) return '0%';
  // Mínimo 8% para que la barra de la cancha más baja siga siendo visible
  return `${Math.round(8 + ratio * 92)}%`;
};

const heightTitle = (value) => {
  const ratio = heightRatio(value);
  if (ratio === null || !heightRange.value) return 'Sin nivel registrado';
  return `Nivel ${formatHeight(value)} · ${Math.round(ratio * 100)}% del rango (mín ${formatHeight(heightRange.value.min)} / máx ${formatHeight(heightRange.value.max)})`;
};

// Lista del submódulo activo (Dique Principal o Dique Lateral)
const currentCanchas = computed(() => esPrincipal.value ? canchasNiveles.value : canchasCapas.value);
const currentFiltered = computed(() => esPrincipal.value ? filteredNiveles.value : filteredCapas.value);

const totalCanchasCount = computed(() => currentCanchas.value.length);

const cicloneandoCount = computed(() => currentCanchas.value.filter(c => c.status === 'CICLONEANDO').length);

const compactadoCount = computed(() => currentCanchas.value.filter(c => c.status === 'COMPACTADO').length);

const avgCapa = computed(() => {
  if (filteredCapas.value.length === 0) return 0;
  const sum = filteredCapas.value.reduce((acc, c) => acc + (c.currentCapa || 0), 0);
  return sum / filteredCapas.value.length;
});

// Escala visual de capas del Dique Lateral (rojo = capa más baja, verde = capa más alta).
// Se calcula con todas las canchas del dique para que los colores sean estables
// aunque se oculten filas.
const capaRange = computed(() => {
  const values = canchasCapas.value
    .map(c => Number(c.currentCapa))
    .filter(v => Number.isFinite(v) && v > 0);
  if (values.length === 0) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  return { min, max, span: max - min };
});

const capaRatio = (value) => {
  const v = Number(value);
  const range = capaRange.value;
  if (!range || !Number.isFinite(v) || v <= 0) return null;
  if (range.span <= 0) return 0.5;
  return Math.min(1, Math.max(0, (v - range.min) / range.span));
};

const capaColor = (value) => {
  const ratio = capaRatio(value);
  if (ratio === null) return '#94a3b8';
  const hue = Math.round(2 + ratio * 128); // 2 = rojo (capa baja) ... 130 = verde (capa alta)
  return `hsl(${hue}, 72%, 38%)`;
};

const capaBarWidth = (value) => {
  const ratio = capaRatio(value);
  if (ratio === null) return '0%';
  // Mínimo 8% para que la barra de la capa más baja siga siendo visible
  return `${Math.round(8 + ratio * 92)}%`;
};

const capaTitle = (value) => {
  const ratio = capaRatio(value);
  if (ratio === null || !capaRange.value) return 'Sin capa registrada';
  return `Capa ${Number(value)} · ${Math.round(ratio * 100)}% del rango (mín capa ${capaRange.value.min} / máx capa ${capaRange.value.max})`;
};

const statusCountsPrincipal = computed(() => {
  const countsMap = {};
  filteredNiveles.value.forEach(c => {
    if (c.status) countsMap[c.status] = (countsMap[c.status] || 0) + 1;
  });

  return STATUS_ORDER
    .filter(st => countsMap[st] > 0)
    .map(st => ({
      status: st,
      count: countsMap[st]
    }));
});

const statusCountsLateral = computed(() => {
  const countsMap = {};
  filteredCapas.value.forEach(c => {
    if (c.status) countsMap[c.status] = (countsMap[c.status] || 0) + 1;
  });

  return STATUS_ORDER
    .filter(st => countsMap[st] > 0)
    .map(st => ({
      status: st,
      count: countsMap[st]
    }));
});

const observedCount = computed(() => currentFiltered.value.filter(c => c.status === 'OBSERVADA').length);

onMounted(() => {
  loadVisibilityPreferences();
  fetchData();
});
</script>

<style scoped>
.canchas-view { min-height: 100vh; background: #f8fafc; padding-bottom: 0.75rem; }
.canchas-container { padding: 0 0.85rem; max-width: 100%; margin: 0 auto; }

.sub-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem 0.85rem;
  background: white;
  border-radius: 10px;
  box-shadow: 0 1px 2px rgba(0,0,0,0.05);
  border: 1px solid #e2e8f0;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
}

.sub-header .title-section {
  gap: 0.75rem;
}

.sub-header h1 {
  font-size: 1.05rem;
  margin: 0;
}

.sub-header .stats-bar {
  gap: 0.5rem;
}

.sub-header .btn-pdf,
.sub-header .btn-upload-report {
  padding: 0.35rem 0.7rem;
  font-size: 0.76rem;
}

/* TARJETAS DE INDICADORES CLAVE (KPIs) */
.kpi-summary-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.kpi-card {
  background: white;
  border-radius: 16px;
  padding: 1.1rem 1.25rem;
  display: flex;
  align-items: center;
  gap: 1rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  border: 1px solid #e2e8f0;
  transition: all 0.2s ease;
}

.kpi-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 16px rgba(0, 0, 0, 0.08);
}

.kpi-card.alert {
  border-color: #fecaca;
  background: #fff5f5;
}

.kpi-icon-badge {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.25rem;
  flex-shrink: 0;
}

.bg-blue { background: #eff6ff; color: #1d4ed8; }
.bg-green { background: #f0fdf4; color: #15803d; }
.bg-indigo { background: #e0e7ff; color: #4338ca; }
.bg-red { background: #fef2f2; color: #dc2626; }

.kpi-content {
  display: flex;
  flex-direction: column;
}

.kpi-value {
  font-size: 1.5rem;
  font-weight: 900;
  color: #0f172a;
  line-height: 1.1;
}

.kpi-value.green { color: #16a34a; }
.kpi-value.indigo { color: #4f46e5; }
.kpi-value.red { color: #dc2626; }

.kpi-label {
  font-size: 0.78rem;
  font-weight: 700;
  color: #64748b;
  margin-top: 2px;
}

/* LEYENDA VISUAL INTERACTIVA */
.color-legend-card {
  margin-top: 0.85rem;
  padding-top: 0.85rem;
  border-top: 1px solid #f1f5f9;
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.legend-title {
  font-size: 0.75rem;
  font-weight: 800;
  color: #475569;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.legend-chips-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.legend-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem 0.6rem;
  border-radius: 8px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  font-size: 0.75rem;
  font-weight: 700;
  color: #334155;
  cursor: pointer;
  transition: all 0.2s;
}

.legend-chip:hover {
  background: #f1f5f9;
  border-color: #cbd5e1;
}

.legend-chip.active {
  background: #4f46e5;
  border-color: #4f46e5;
  color: white;
}

.legend-chip .dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

@media (max-width: 600px) {
  .sub-header { padding: 1rem; flex-direction: column; align-items: stretch; text-align: center; }
  .title-section { flex-direction: column; gap: 0.75rem; }
  .stats-bar { justify-content: center; }
}

.title-section { display: flex; align-items: center; gap: 1.5rem; }
h1 { font-size: 1.5rem; font-weight: 800; color: #0f172a; margin: 0; }

.stats-bar { display: flex; gap: 2rem; align-items: center; }
.stat-item { display: flex; flex-direction: column; align-items: flex-end; }

@media (max-width: 600px) {
  .stat-item { align-items: center; }
}

.stat-label { font-size: 0.65rem; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em; }
.stat-value { font-size: 1.25rem; font-weight: 900; color: #6366f1; }
.stat-value.error { color: #ef4444; }

.btn-pdf {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: white;
  color: #6366f1;
  border: 2px solid #6366f1;
  padding: 0.5rem 1rem;
  border-radius: 12px;
  font-weight: 700;
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 0.2s;
}
.btn-pdf:hover:not(:disabled) {
  background: #6366f1;
  color: white;
}
.btn-pdf:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-upload-report {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.5rem 0.9rem;
  border-radius: 12px;
  font-weight: 700;
  font-size: 0.82rem;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-upload-perfil {
  background: #0284c7;
  color: white;
  border: 2px solid #0284c7;
}
.btn-upload-perfil:hover:not(.disabled) {
  background: #0369a1;
  border-color: #0369a1;
  box-shadow: 0 2px 8px rgba(2, 132, 199, 0.3);
}

.btn-upload-canchas {
  background: #16a34a;
  color: white;
  border: 2px solid #16a34a;
}
.btn-upload-canchas:hover:not(.disabled) {
  background: #15803d;
  border-color: #15803d;
  box-shadow: 0 2px 8px rgba(22, 163, 74, 0.3);
}

.btn-upload-report.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Tarjeta de Control de Visibilidad */
.visibility-toolbar-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1rem 1.5rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  margin-bottom: 1.5rem;
}

.toolbar-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
}

.toolbar-title {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  cursor: pointer;
  user-select: none;
}

.toolbar-title .icon {
  font-size: 1.35rem;
}

.toolbar-title h3 {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 800;
  color: #0f172a;
}

.subtitle-text {
  font-size: 0.78rem;
  color: #64748b;
  font-weight: 500;
}

.toggle-arrow {
  font-size: 0.8rem;
  color: #94a3b8;
}

.toolbar-quick-actions {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-wrap: wrap;
}

.btn-toggle-section {
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  color: #64748b;
  padding: 0.4rem 0.85rem;
  border-radius: 10px;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-toggle-section.active {
  background: #e0e7ff;
  border-color: #a5b4fc;
  color: #4338ca;
}

.btn-reset-visibility {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #dc2626;
  padding: 0.4rem 0.85rem;
  border-radius: 10px;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
}
.btn-reset-visibility:hover {
  background: #dc2626;
  color: white;
}

/* Panel Desplegable de Visibilidad */
.visibility-panel-body {
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid #f1f5f9;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.panel-row {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.row-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.row-label {
  font-size: 0.78rem;
  font-weight: 800;
  color: #475569;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.btn-mini-link {
  background: none;
  border: none;
  color: #6366f1;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  padding: 0 0.35rem;
}
.btn-mini-link:hover { text-decoration: underline; }

.status-filters-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.status-chip {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  color: #475569;
  padding: 0.35rem 0.75rem;
  border-radius: 8px;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.chip-color-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}

.status-chip.active {
  background: #4f46e5;
  border-color: #4f46e5;
  color: white;
}

.canchas-chips-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.cancha-toggle-chip {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.3rem 0.6rem;
  border-radius: 8px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #0f172a;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s;
}

.cancha-toggle-chip:hover {
  border-color: #6366f1;
  background: #f8fafc;
}

.cancha-toggle-chip.hidden {
  background: #f1f5f9;
  border-color: #e2e8f0;
  color: #94a3b8;
  opacity: 0.7;
}

.chip-eye { font-size: 0.85rem; }

/* Contenido Principal de Canchas */
.content-wrapper { display: flex; flex-direction: column; gap: 0.4rem; }

.canchas-section-block {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.section-header-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}
.section-title h2 { margin: 0; font-size: 0.98rem; font-weight: 700; color: #334155; }
.stat-badge { background: #e0e7ff; color: #4338ca; padding: 0.12rem 0.55rem; border-radius: 50px; font-size: 0.66rem; font-weight: 800; }
.counter-text { font-size: 0.72rem; color: #64748b; font-weight: 600; }
.section-title .btn-reset-visibility { padding: 0.15rem 0.5rem; font-size: 0.7rem; border-radius: 7px; }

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

/* Tabla compacta estilo historial (tema claro, muchas filas visibles) */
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
  padding: 0.26rem 0.6rem;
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

.dt-cancha {
  font-weight: 800;
  color: #0f172a;
  font-size: 0.86rem;
}

.dt-status {
  font-weight: 700;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.approval-mini-badges {
  display: inline-flex;
  gap: 0.25rem;
}

.mini-badge {
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.1rem 0.38rem;
  border-radius: 6px;
}

.mini-badge.ok {
  background: rgba(16, 185, 129, 0.2);
  color: #34d399;
  border: 1px solid rgba(16, 185, 129, 0.45);
}

.mini-badge.wait {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.35);
}

.dt-level {
  font-weight: 600;
  color: #334155;
  font-variant-numeric: tabular-nums;
}

.level-cell {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.level-value {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  min-width: 4.6rem;
}

.level-bar-track {
  display: inline-block;
  width: 64px;
  height: 6px;
  border-radius: 50px;
  background: #eef2f7;
  overflow: hidden;
  flex-shrink: 0;
}

.level-bar-fill {
  display: block;
  height: 100%;
  border-radius: 50px;
  transition: width 0.2s ease, background-color 0.2s ease;
}

.height-legend {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.1rem 0.45rem;
  border-radius: 50px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  font-size: 0.64rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.height-legend-label {
  text-transform: uppercase;
  letter-spacing: 0.04em;
  font-size: 0.58rem;
  color: #94a3b8;
}

.height-legend-bar {
  width: 54px;
  height: 8px;
  border-radius: 50px;
  background: linear-gradient(90deg, hsl(2, 72%, 42%), hsl(45, 85%, 42%), hsl(90, 60%, 36%), hsl(130, 65%, 34%));
  box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.08);
}

.height-legend-min { color: #b91c1c; }
.height-legend-max { color: #15803d; }

.dt-muted {
  color: #94a3b8;
  font-style: italic;
}

.dt-comment {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  color: #b45309;
}

.dt-actions {
  text-align: right;
}

.dt-actions button {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  cursor: pointer;
  font-size: 0.68rem;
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

@media (max-width: 860px) {
  .dark-table .col-optional { display: none; }
  .dark-table thead th,
  .dark-table tbody td { padding: 0.36rem 0.55rem; }
}

@media (max-width: 768px) {
  .color-legend-card { padding: 0.65rem 0.85rem; gap: 0.5rem; }
  .legend-title { font-size: 0.72rem; }
  .legend-chip { padding: 0.25rem 0.5rem; }
  .legend-name { font-size: 0.72rem; }
}

.empty-section-msg {
  text-align: center;
  padding: 2rem;
  color: #94a3b8;
  font-weight: 600;
  font-size: 0.9rem;
}

.loading-state {
  text-align: center;
  padding: 5rem;
  color: #64748b;
  font-weight: 600;
}

/* Transiciones */
.expand-enter-active, .expand-leave-active {
  transition: all 0.3s ease;
}
.expand-enter-from, .expand-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

.fade-enter-active, .fade-leave-active {
  transition: opacity 0.3s ease;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
}

/* Botón Subir Reporte Geotecnia */
.btn-upload-report {
  background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%);
  color: #ffffff;
  padding: 0.6rem 1.1rem;
  border-radius: 10px;
  font-weight: 700;
  font-size: 0.85rem;
  display: flex;
  align-items: center;
  gap: 0.45rem;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 2px 4px rgba(3, 105, 161, 0.2);
  user-select: none;
}

.btn-upload-report:hover:not(.disabled) {
  background: linear-gradient(135deg, #0369a1 0%, #075985 100%);
  transform: translateY(-1px);
  box-shadow: 0 4px 8px rgba(3, 105, 161, 0.3);
}

.btn-upload-report.disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* Modal Estilos Importación */
.modal-backdrop {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(15, 23, 42, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.import-modal {
  background: #ffffff;
  border-radius: 16px;
  width: 100%;
  max-width: 580px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1);
  overflow: hidden;
}

.modal-header {
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #f8fafc;
}

.modal-header h3 {
  font-size: 1.1rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0;
}

.btn-close {
  background: transparent;
  border: none;
  font-size: 1.2rem;
  cursor: pointer;
  color: #64748b;
  padding: 0.2rem 0.5rem;
  border-radius: 6px;
}

.btn-close:hover {
  background: #e2e8f0;
  color: #0f172a;
}

.modal-body {
  padding: 1.5rem;
  overflow-y: auto;
  flex: 1;
}

.loading-state-modal {
  text-align: center;
  padding: 2.5rem 1rem;
  color: #0284c7;
}

.spinner-icon {
  font-size: 2.5rem;
  display: inline-block;
  animation: spin 1s linear infinite;
  margin-bottom: 1rem;
}

@keyframes spin {
  100% { transform: rotate(360deg); }
}

.error-msg-banner {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
  padding: 1rem;
  border-radius: 10px;
  font-size: 0.9rem;
}

.success-banner {
  display: flex;
  align-items: center;
  gap: 1rem;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  padding: 1rem;
  border-radius: 12px;
  margin-bottom: 1.25rem;
}

.banner-icon {
  font-size: 1.8rem;
}

.success-banner h4 {
  margin: 0 0 0.2rem 0;
  color: #166534;
  font-weight: 800;
}

.success-banner p {
  margin: 0;
  font-size: 0.85rem;
  color: #15803d;
}

.summary-cards-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.summary-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.summary-num {
  font-size: 2rem;
  font-weight: 900;
  color: #0284c7;
  line-height: 1.1;
}

.summary-label {
  font-size: 0.8rem;
  font-weight: 700;
  color: #64748b;
  margin-top: 0.3rem;
}

.logs-section h5 {
  margin: 0 0 0.5rem 0;
  font-size: 0.85rem;
  font-weight: 800;
  color: #334155;
}

.logs-container {
  max-height: 160px;
  overflow-y: auto;
  background: #0f172a;
  color: #38bdf8;
  border-radius: 8px;
  padding: 0.75rem;
  font-family: monospace;
  font-size: 0.78rem;
}

.logs-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.logs-list li {
  padding: 0.15rem 0;
  border-bottom: 1px solid #1e293b;
}

.logs-list li:last-child {
  border-bottom: none;
}

.modal-footer {
  padding: 1rem 1.5rem;
  border-top: 1px solid #e2e8f0;
  display: flex;
  justify-content: flex-end;
  background: #f8fafc;
}

.btn-modal-close {
  background: #475569;
  color: #ffffff;
  border: none;
  padding: 0.6rem 1.4rem;
  border-radius: 8px;
  font-weight: 700;
  cursor: pointer;
}

.btn-modal-close:hover {
  background: #334155;
}
</style>
