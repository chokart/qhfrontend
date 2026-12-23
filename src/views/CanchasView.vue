<template>
  <div class="canchas-view">
    <AppNavbar />

    <div class="canchas-container">
      <div class="sub-header">
        <div class="title-section">
          <h1>Modulo de Canchas</h1>
        </div>
        <div class="stats-bar">
          <button class="btn-pdf" @click="downloadReport" :disabled="loading">
            <span>📄</span> Exportar PDF
          </button>
          <label class="btn-upload-report btn-upload-perfil" :class="{ disabled: uploadingReport || loading }" title="Subir perfil.pdf para actualizar alturas msnm">
            <span>📐</span> {{ uploadingReportType === 'perfil' ? 'Procesando...' : 'Subir Perfil (Niveles)' }}
            <input type="file" accept=".pdf" @change="onPerfilSelected" hidden :disabled="uploadingReport || loading" />
          </label>
          <label class="btn-upload-report btn-upload-canchas" :class="{ disabled: uploadingReport || loading }" title="Subir canchas.pdf para actualizar estados y comentarios">
            <span>📋</span> {{ uploadingReportType === 'canchas' ? 'Procesando...' : 'Subir Canchas (Estados)' }}
            <input type="file" accept=".pdf" @change="onCanchasSelected" hidden :disabled="uploadingReport || loading" />
          </label>
        </div>
      </div>

      <!-- TARJETAS DE INDICADORES CLAVE (KPIs) -->
      <div class="kpi-summary-grid">
        <div class="kpi-card">
          <div class="kpi-icon-badge bg-blue">🏗️</div>
          <div class="kpi-content">
            <span class="kpi-value">{{ totalCanchasCount }}</span>
            <span class="kpi-label">Total Canchas</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon-badge bg-green">⚡</div>
          <div class="kpi-content">
            <span class="kpi-value green">{{ cicloneandoCount }}</span>
            <span class="kpi-label">En Cicloneo</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-icon-badge bg-indigo">🚜</div>
          <div class="kpi-content">
            <span class="kpi-value indigo">{{ compactadoCount }}</span>
            <span class="kpi-label">Compactadas</span>
          </div>
        </div>

        <div class="kpi-card" :class="{ alert: observedCount > 0 }">
          <div class="kpi-icon-badge bg-red">⚠️</div>
          <div class="kpi-content">
            <span class="kpi-value red">{{ observedCount }}</span>
            <span class="kpi-label">Observadas</span>
          </div>
        </div>
      </div>

      <!-- Barra de Herramientas y Visibilidad de Canchas -->
      <div class="visibility-toolbar-card">
        <div class="toolbar-top">
          <div class="toolbar-title" @click="showVisibilityPanel = !showVisibilityPanel">
            <span class="icon">👁️</span>
            <div>
              <h3>Visibilidad y Filtros de Canchas</h3>
              <span class="subtitle-text">
                <template v-if="totalHiddenCount > 0">
                  ⚠️ <b>{{ totalHiddenCount }}</b> {{ totalHiddenCount === 1 ? 'cancha ocultada' : 'canchas ocultadas' }}
                </template>
                <template v-else>
                  Todas las canchas están visibles
                </template>
              </span>
            </div>
            <span class="toggle-arrow">{{ showVisibilityPanel ? '🔼' : '🔽' }}</span>
          </div>

          <div class="toolbar-quick-actions">
            <div class="view-mode-toggle" role="group" aria-label="Modo de vista">
              <button
                class="btn-view-mode"
                :class="{ active: viewMode === 'table' }"
                @click="viewMode = 'table'"
                title="Vista de tabla"
              >☰ Tabla</button>
              <button
                class="btn-view-mode"
                :class="{ active: viewMode === 'cards' }"
                @click="viewMode = 'cards'"
                title="Vista de tarjetas"
              >▦ Tarjetas</button>
            </div>
            <button 
              class="btn-toggle-section" 
              :class="{ active: showSectionPrincipal }"
              @click="showSectionPrincipal = !showSectionPrincipal"
            >
              {{ showSectionPrincipal ? '👁️ Dique Principal' : '🙈 Dique Principal' }}
            </button>
            <button 
              class="btn-toggle-section" 
              :class="{ active: showSectionLateral }"
              @click="showSectionLateral = !showSectionLateral"
            >
              {{ showSectionLateral ? '👁️ Dique Lateral' : '🙈 Dique Lateral' }}
            </button>

            <button v-if="totalHiddenCount > 0" class="btn-reset-visibility" @click="showAllCanchas">
              🔄 Mostrar Todas
            </button>
          </div>
        </div>

        <!-- Leyenda Visual Interactiva de Estados Operativos -->
        <div class="color-legend-card">
          <span class="legend-title">Leyenda de Estados (Clic para filtrar):</span>
          <div class="legend-chips-wrap">
            <button 
              v-for="st in statusOptions.filter(o => o.value !== 'ALL')" 
              :key="'leg_'+st.value"
              :class="['legend-chip', { active: isStatusSelected(st.value) }]"
              @click="toggleStatusFilter(st.value)"
              :title="'Filtrar por ' + st.label"
            >
              <span class="dot" :style="{ backgroundColor: getStatusColor(st.value) }"></span>
              <span class="legend-name">{{ st.label }}</span>
            </button>
          </div>
        </div>

        <!-- Panel Desplegable de Control de Visibilidad -->
        <transition name="expand">
          <div v-if="showVisibilityPanel" class="visibility-panel-body">
            <!-- Filtro por Estado Operativo -->
            <div class="panel-row">
              <label class="row-label">Filtrar por Estado (Selección múltiple):</label>
              <div class="status-filters-list">
                <button 
                  v-for="st in statusOptions" 
                  :key="st.value"
                  :class="['status-chip', { active: isStatusSelected(st.value) }]"
                  @click="toggleStatusFilter(st.value)"
                >
                  <span v-if="st.value !== 'ALL'" class="chip-color-dot" :style="{ backgroundColor: getStatusColor(st.value) }"></span>
                  {{ st.label }}
                </button>
              </div>
            </div>

            <!-- Visibilidad Individual - Dique Principal -->
            <div class="panel-row" v-if="canchasNiveles.length > 0">
              <div class="row-header">
                <span class="row-label">Canchas Dique Principal:</span>
                <div class="row-actions">
                  <button @click="selectAllPrincipal(true)" class="btn-mini-link">Mostrar todas</button>
                  <button @click="selectAllPrincipal(false)" class="btn-mini-link">Ocultar todas</button>
                </div>
              </div>
              <div class="canchas-chips-grid">
                <button 
                  v-for="cancha in canchasNiveles" 
                  :key="'chip_p_'+cancha.id"
                  :class="['cancha-toggle-chip', { hidden: hiddenPrincipalIds.has(cancha.id) }]"
                  @click="toggleCanchaPrincipal(cancha.id)"
                  :title="hiddenPrincipalIds.has(cancha.id) ? 'Clic para mostrar' : 'Clic para ocultar'"
                >
                  <span class="chip-eye">{{ hiddenPrincipalIds.has(cancha.id) ? '🙈' : '👁️' }}</span>
                  <span class="chip-num">#{{ cancha.number }}</span>
                </button>
              </div>
            </div>

            <!-- Visibilidad Individual - Dique Lateral -->
            <div class="panel-row" v-if="canchasCapas.length > 0">
              <div class="row-header">
                <span class="row-label">Canchas Dique Lateral:</span>
                <div class="row-actions">
                  <button @click="selectAllLateral(true)" class="btn-mini-link">Mostrar todas</button>
                  <button @click="selectAllLateral(false)" class="btn-mini-link">Ocultar todas</button>
                </div>
              </div>
              <div class="canchas-chips-grid">
                <button 
                  v-for="cancha in canchasCapas" 
                  :key="'chip_l_'+cancha.id"
                  :class="['cancha-toggle-chip', { hidden: hiddenLateralIds.has(cancha.id) }]"
                  @click="toggleCanchaLateral(cancha.id)"
                  :title="hiddenLateralIds.has(cancha.id) ? 'Clic para mostrar' : 'Clic para ocultar'"
                >
                  <span class="chip-eye">{{ hiddenLateralIds.has(cancha.id) ? '🙈' : '👁️' }}</span>
                  <span class="chip-num">#{{ cancha.number }}</span>
                </button>
              </div>
            </div>
          </div>
        </transition>
      </div>

      <div v-if="loading" class="loading-state">
        Cargando información de canchas...
      </div>

      <div v-else class="content-wrapper">
        <!-- Sección de Niveles (Dique Principal) -->
        <transition name="fade">
          <div v-if="showSectionPrincipal" class="canchas-section-block">
            <div class="section-header-wrap">
              <div class="section-title">
                <h2>Canchas Dique Principal</h2>
                <span class="stat-badge">Promedio Altura: {{ avgHeight.toFixed(2) }}m</span>
                <span class="counter-text">({{ filteredNiveles.length }} de {{ canchasNiveles.length }} visibles)</span>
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
            <div v-if="filteredNiveles.length > 0 && viewMode === 'table'" class="dark-table-wrap">
              <table class="dark-table">
                <thead>
                  <tr>
                    <th>Cancha</th>
                    <th>Estado</th>
                    <th>Nivel</th>
                    <th>Operador</th>
                    <th class="col-optional">Tractores</th>
                    <th class="col-optional">Comentario</th>
                    <th class="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="cancha in filteredNiveles" :key="'tn_'+cancha.id" @click="openModalNivel(cancha)">
                    <td class="dt-cancha">#{{ cancha.number }}</td>
                    <td class="dt-status" :style="{ color: getStatusColor(cancha.status) }">{{ formatStatusText(cancha.status) }}</td>
                    <td class="dt-level">{{ formatHeight(cancha.currentHeight) }}</td>
                    <td :class="{ 'dt-muted': !cancha.operatorName }">{{ cancha.operatorName || 'Sin asignar' }}</td>
                    <td class="col-optional" :class="{ 'dt-muted': !cancha.assignedEquipment }">{{ cancha.assignedEquipment || '—' }}</td>
                    <td class="col-optional dt-comment" :title="cancha.comment || ''" :class="{ 'dt-muted': !cancha.comment }">{{ cancha.comment || '—' }}</td>
                    <td class="dt-actions">
                      <button class="dt-btn-edit" @click.stop="openModalNivel(cancha)" title="Editar">✏️</button>
                      <button class="dt-btn-hide" @click.stop="toggleCanchaPrincipal(cancha.id)" title="Ocultar">🙈</button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- GRILLA VERTICAL DE CANCHAS -->
            <div v-else-if="filteredNiveles.length > 0" class="canchas-grid">
              <CanchaCard 
                v-for="cancha in filteredNiveles" 
                :key="'n_'+cancha.id" 
                :cancha="cancha" 
                @edit="openModalNivel(cancha)"
                @hide="toggleCanchaPrincipal(cancha.id)"
              />
            </div>
            <div v-else class="empty-section-msg">
              No hay canchas visibles en esta sección (ocultadas o filtradas).
            </div>
          </div>
        </transition>

        <!-- Sección de Capas (Dique Lateral) -->
        <transition name="fade">
          <div v-if="showSectionLateral" class="canchas-section-block" style="margin-top: 1.5rem;">
            <div class="section-header-wrap">
              <div class="section-title">
                <h2>Canchas Dique Lateral</h2>
                <span class="stat-badge">Promedio Capa: {{ avgCapa.toFixed(2) }}</span>
                <span class="counter-text">({{ filteredCapas.length }} de {{ canchasCapas.length }} visibles)</span>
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
            <div v-if="filteredCapas.length > 0 && viewMode === 'table'" class="dark-table-wrap">
              <table class="dark-table">
                <thead>
                  <tr>
                    <th>Cancha</th>
                    <th>Estado</th>
                    <th>Nivel</th>
                    <th>Operador</th>
                    <th class="col-optional">Tractores</th>
                    <th class="col-optional">Comentario</th>
                    <th class="text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="cancha in filteredCapas" :key="'tc_'+cancha.id" @click="openModalCapa(cancha)">
                    <td class="dt-cancha">#{{ cancha.number }}</td>
                    <td class="dt-status" :style="{ color: getStatusColor(cancha.status) }">{{ formatStatusText(cancha.status) }}</td>
                    <td class="dt-level">Capa {{ cancha.currentCapa }}</td>
                    <td :class="{ 'dt-muted': !cancha.operatorName }">{{ cancha.operatorName || 'Sin asignar' }}</td>
                    <td class="col-optional" :class="{ 'dt-muted': !cancha.assignedEquipment }">{{ cancha.assignedEquipment || '—' }}</td>
                    <td class="col-optional dt-comment" :title="cancha.comment || ''" :class="{ 'dt-muted': !cancha.comment }">{{ cancha.comment || '—' }}</td>
                    <td class="dt-actions">
                      <button class="dt-btn-edit" @click.stop="openModalCapa(cancha)" title="Editar">✏️</button>
                      <button class="dt-btn-hide" @click.stop="toggleCanchaLateral(cancha.id)" title="Ocultar">🙈</button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- GRILLA VERTICAL DE CANCHAS -->
            <div v-else-if="filteredCapas.length > 0" class="canchas-grid">
              <CanchaCapaCard 
                v-for="cancha in filteredCapas" 
                :key="'c_'+cancha.id" 
                :cancha="cancha" 
                @edit="openModalCapa(cancha)"
                @hide="toggleCanchaLateral(cancha.id)"
              />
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
import api from '../api';
import AppNavbar from '../components/AppNavbar.vue';
import CanchaCard from '../components/CanchaCard.vue';
import CanchaCapaCard from '../components/CanchaCapaCard.vue';
import CanchaModal from '../components/CanchaModal.vue';
import CanchaCapaModal from '../components/CanchaCapaModal.vue';
import { generateCanchasPDF } from '../utils/reportGenerator';
import { getStatusColor, formatStatusText } from '../utils/canchaColors';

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
const viewMode = ref('table'); // 'table' | 'cards'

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
      if (parsed.viewMode === 'table' || parsed.viewMode === 'cards') viewMode.value = parsed.viewMode;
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
      statusFilters: selectedStatusFilters.value,
      viewMode: viewMode.value
    };
    localStorage.setItem('canchas_visibility_prefs', JSON.stringify(data));
  } catch (e) {
    console.error("Error saving visibility preferences:", e);
  }
};

watch([showSectionPrincipal, showSectionLateral, selectedStatusFilters, viewMode], saveVisibilityPreferences, { deep: true });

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
  hiddenPrincipalIds.value = new Set();
  hiddenLateralIds.value = new Set();
  showSectionPrincipal.value = true;
  showSectionLateral.value = true;
  selectedStatusFilters.value = [];
  saveVisibilityPreferences();
};

const totalHiddenCount = computed(() => {
  let count = hiddenPrincipalIds.value.size + hiddenLateralIds.value.size;
  if (!showSectionPrincipal.value) count += (canchasNiveles.value.length - hiddenPrincipalIds.value.size);
  if (!showSectionLateral.value) count += (canchasCapas.value.length - hiddenLateralIds.value.size);
  return count;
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

const downloadReport = () => {
  generateCanchasPDF(filteredNiveles.value, filteredCapas.value);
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

const totalCanchasCount = computed(() => canchasNiveles.value.length + canchasCapas.value.length);

const cicloneandoCount = computed(() => {
  const p = canchasNiveles.value.filter(c => c.status === 'CICLONEANDO').length;
  const l = canchasCapas.value.filter(c => c.status === 'CICLONEANDO').length;
  return p + l;
});

const compactadoCount = computed(() => {
  const p = canchasNiveles.value.filter(c => c.status === 'COMPACTADO').length;
  const l = canchasCapas.value.filter(c => c.status === 'COMPACTADO').length;
  return p + l;
});

const avgCapa = computed(() => {
  if (filteredCapas.value.length === 0) return 0;
  const sum = filteredCapas.value.reduce((acc, c) => acc + (c.currentCapa || 0), 0);
  return sum / filteredCapas.value.length;
});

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

const observedCount = computed(() => {
  const countNiveles = filteredNiveles.value.filter(c => c.status === 'OBSERVADA').length;
  const countCapas = filteredCapas.value.filter(c => c.status === 'OBSERVADA').length;
  return countNiveles + countCapas;
});

onMounted(() => {
  loadVisibilityPreferences();
  fetchData();
});
</script>

<style scoped>
.canchas-view { min-height: 100vh; background: #f8fafc; padding-bottom: 2rem; }
.canchas-container { padding: 0 1.5rem; max-width: 1400px; margin: 0 auto; }

.sub-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.25rem 1.5rem;
  background: white;
  border-radius: 16px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.06);
  border: 1px solid #e2e8f0;
  flex-wrap: wrap;
  gap: 1rem;
  margin-bottom: 1.25rem;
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

/* Selector de modo de vista (Tabla / Tarjetas) */
.view-mode-toggle {
  display: inline-flex;
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  padding: 2px;
  gap: 2px;
}

.btn-view-mode {
  border: none;
  background: transparent;
  color: #64748b;
  padding: 0.32rem 0.7rem;
  border-radius: 8px;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.18s;
  white-space: nowrap;
}

.btn-view-mode:hover {
  color: #334155;
}

.btn-view-mode.active {
  background: #1e293b;
  color: #f8fafc;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.25);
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
.content-wrapper { display: flex; flex-direction: column; gap: 1.5rem; }

.canchas-section-block {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.section-header-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}
.section-title h2 { margin: 0; font-size: 1.1rem; font-weight: 700; color: #334155; }
.stat-badge { background: #e0e7ff; color: #4338ca; padding: 0.25rem 0.75rem; border-radius: 50px; font-size: 0.7rem; font-weight: 800; }
.counter-text { font-size: 0.78rem; color: #64748b; font-weight: 600; }

.status-summary-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  align-items: center;
}

.status-count-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.2rem 0.55rem;
  border-radius: 20px;
  font-size: 0.75rem;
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

/* Tabla oscura estilo historial */
.dark-table-wrap {
  background: #171a24;
  border: 1px solid #252a3a;
  border-radius: 14px;
  overflow-x: auto;
  box-shadow: 0 6px 20px -10px rgba(2, 6, 23, 0.55);
}

.dark-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.88rem;
  color: #cbd5e1;
}

.dark-table thead th {
  text-align: left;
  padding: 0.7rem 1rem;
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #7c8aa3;
  background: #131620;
  border-bottom: 1px solid #252a3a;
  white-space: nowrap;
}

.dark-table tbody td {
  padding: 0.72rem 1rem;
  border-bottom: 1px solid rgba(148, 163, 184, 0.08);
  vertical-align: middle;
  white-space: nowrap;
}

.dark-table tbody tr {
  cursor: pointer;
  transition: background-color 0.15s;
}

.dark-table tbody tr:nth-child(even) {
  background: rgba(255, 255, 255, 0.018);
}

.dark-table tbody tr:hover {
  background: rgba(99, 102, 241, 0.12);
}

.dark-table tbody tr:last-child td {
  border-bottom: none;
}

.dt-cancha {
  font-weight: 800;
  color: #f1f5f9;
  font-size: 0.95rem;
}

.dt-status {
  font-weight: 800;
  letter-spacing: 0.01em;
}

.dt-level {
  font-weight: 700;
  color: #e2e8f0;
  font-variant-numeric: tabular-nums;
}

.dt-muted {
  color: #64748b;
  font-style: italic;
}

.dt-comment {
  max-width: 240px;
  overflow: hidden;
  text-overflow: ellipsis;
  color: #fbbf24;
}

.dt-actions {
  text-align: right;
}

.dt-actions button {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  cursor: pointer;
  font-size: 0.82rem;
  transition: background-color 0.15s, border-color 0.15s;
}

.dt-btn-edit:hover {
  background: rgba(99, 102, 241, 0.2);
  border-color: rgba(99, 102, 241, 0.4);
}

.dt-btn-hide:hover {
  background: rgba(239, 68, 68, 0.18);
  border-color: rgba(239, 68, 68, 0.35);
}

@media (max-width: 860px) {
  .dark-table .col-optional { display: none; }
  .dark-table thead th,
  .dark-table tbody td { padding: 0.65rem 0.7rem; }
}

/* Grilla vertical de canchas: 1 columna en móvil, 2 en tablet, 3 en escritorio */
.canchas-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1rem;
  align-items: stretch;
}

@media (min-width: 700px) {
  .canchas-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (min-width: 1100px) {
  .canchas-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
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
