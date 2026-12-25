<template>
  <div class="satellite-view">
    <AppNavbar />

    <div class="page-container">
      <!-- Encabezado -->
      <div class="page-header">
        <div class="header-left">
          <div class="header-icon-wrap">🛰️</div>
          <div>
            <h1>Análisis Satelital de Relavera (SWIR / NDWI)</h1>
            <p class="subtitle">
              Sube imágenes de Copernicus Browser (JPG, PNG o TIFF) para detectar y delimitar automáticamente zonas de agua, humedad y relave.
            </p>
          </div>
        </div>

        <div class="header-actions">
          <div v-if="analyses.length > 0" class="analysis-selector-wrap">
            <span class="selector-icon">🗂️</span>
            <select v-model="selectedAnalysisId" @change="loadSelectedAnalysis" class="analysis-select">
              <option v-for="a in analyses" :key="a.id" :value="a.id">
                {{ a.captureDate || 'Sin fecha' }} — {{ a.title }} ({{ a.status }})
              </option>
            </select>
          </div>

          <button class="btn-upload" @click="openUploadModal">
            <span>➕ Subir Imagen</span>
          </button>

          <button
            v-if="currentAnalysis"
            class="btn-analyze"
            :disabled="analyzing"
            @click="runAutomaticAnalysis"
          >
            <span v-if="analyzing">⏳ Analizando...</span>
            <span v-else>🔬 Analizar imagen</span>
          </button>

          <button
            v-if="currentAnalysis"
            class="btn-delete"
            :disabled="analyzing"
            @click="deleteCurrentAnalysis"
            title="Eliminar análisis seleccionado"
          >
            🗑️
          </button>
        </div>
      </div>

      <!-- Banner de estado -->
      <transition name="fade">
        <div v-if="statusBanner.message" :class="['status-banner', statusBanner.isSuccess ? 'success' : 'error']">
          <span>{{ statusBanner.isSuccess ? '✅' : '❌' }}</span>
          <span>{{ statusBanner.message }}</span>
        </div>
      </transition>

      <!-- Estado vacío -->
      <div v-if="!loadingList && analyses.length === 0" class="empty-state-card">
        <div class="empty-icon">🛰️</div>
        <h2>No hay análisis satelitales registrados</h2>
        <p>
          Descarga una imagen Sentinel-2 L2A en filtro <b>SWIR</b> desde Copernicus Browser (y opcionalmente su par en <b>NDWI</b>) y súbela aquí para clasificar automáticamente las zonas de la relavera.
        </p>
        <button class="btn-upload-lg" @click="openUploadModal">
          ➕ Subir Primera Imagen Satelital
        </button>
      </div>

      <!-- Contenido Principal -->
      <div v-else-if="currentAnalysis" class="main-grid">
        <!-- Columna Izquierda: Mapa Clasificado -->
        <div class="map-card">
          <div class="map-toolbar">
            <div class="map-meta">
              <span class="badge-filter">{{ currentAnalysis.filterType }}</span>
              <span :class="['badge-status', currentAnalysis.status === 'ANALIZADO' ? 'done' : 'pending']">
                {{ currentAnalysis.status === 'ANALIZADO' ? '✅ Analizado' : '⏳ Pendiente de análisis' }}
              </span>
              <span v-if="currentAnalysis.imageWidth" class="meta-dims">
                {{ currentAnalysis.imageWidth }} × {{ currentAnalysis.imageHeight }} px · Escala: {{ currentAnalysis.metersPerPixel }} m/px
              </span>
            </div>

            <div class="map-sliders">
              <div class="slider-item" v-if="currentAnalysis.status === 'ANALIZADO'">
                <label>Opacidad Zonas: {{ Math.round(polygonOpacity * 100) }}%</label>
                <input type="range" min="0" max="0.85" step="0.05" v-model.number="polygonOpacity" @input="updatePolygonStyles" />
              </div>

              <div class="slider-item ndwi-slider" v-if="currentAnalysis.hasNdwiImage">
                <label>Contraste NDWI: {{ Math.round(ndwiOpacity * 100) }}%</label>
                <input type="range" min="0" max="1" step="0.05" v-model.number="ndwiOpacity" @input="updateNdwiOverlay" />
              </div>
            </div>
          </div>

          <!-- Filtros por categoría -->
          <div v-if="currentAnalysis.status === 'ANALIZADO'" class="category-filters">
            <button
              v-for="cat in categoryMetaList"
              :key="cat.key"
              :class="['cat-chip', { active: visibleCategories[cat.key] }]"
              @click="toggleCategory(cat.key)"
            >
              <span class="color-dot" :style="{ backgroundColor: cat.color }"></span>
              <span>{{ cat.shortLabel }}</span>
              <span class="chip-count">{{ categoryStats[cat.key]?.count || 0 }}</span>
            </button>
          </div>

          <!-- Contenedor Leaflet -->
          <div class="leaflet-wrapper">
            <div ref="mapContainer" class="satellite-map"></div>
            <div v-if="analyzing" class="analyzing-overlay">
              <div class="spinner-large"></div>
              <p>Segmentando imagen y delimitando zonas automáticamente...</p>
            </div>
          </div>

          <!-- Diagnóstico Automático -->
          <div v-if="currentAnalysis.summaryText" class="summary-callout">
            <div class="summary-title">📋 Diagnóstico Automático</div>
            <p>{{ currentAnalysis.summaryText }}</p>
          </div>
        </div>

        <!-- Columna Derecha: Áreas en Hectáreas, Zonas e Interpretación -->
        <div class="side-panel">
          <!-- Resumen de Áreas en Hectáreas -->
          <div class="panel-card">
            <h3>📐 Áreas Detectadas (Hectáreas Aprox.)</h3>
            <div v-if="currentAnalysis.status !== 'ANALIZADO'" class="pending-hint">
              Presiona <b>"🔬 Analizar imagen"</b> para calcular automáticamente las áreas y polígonos.
            </div>
            <div v-else class="stats-list">
              <div v-for="cat in categoryMetaList" :key="cat.key" class="stat-row">
                <div class="stat-left">
                  <span class="color-dot" :style="{ backgroundColor: cat.color }"></span>
                  <div>
                    <div class="stat-name">{{ cat.label }}</div>
                    <div class="stat-sub">{{ categoryStats[cat.key]?.count || 0 }} polígonos</div>
                  </div>
                </div>
                <div class="stat-right">
                  <div class="stat-ha">{{ (categoryStats[cat.key]?.hectares || 0).toFixed(2) }} ha</div>
                  <div v-if="isFocusCategory(cat.key)" class="stat-pct">{{ (categoryStats[cat.key]?.percentage || 0).toFixed(1) }}%</div>
                </div>
              </div>
              <p class="focus-pct-note">
                Los porcentajes de <b>Agua Superficial</b>, <b>Relave Húmedo / Saturado</b> y <b>Relave Seco / Consolidado</b> se calculan solo sobre la suma de las tres áreas: en conjunto suman <b>100%</b>.
              </p>
            </div>
          </div>

          <!-- Guía de Interpretación SWIR / NDWI -->
          <div class="panel-card guide-card">
            <h3>🧭 Guía Espectral Sentinel-2 SWIR</h3>
            <ul class="guide-list">
              <li>
                <span class="swatch" style="background: #2563eb;"></span>
                <div><b>Azul intenso / violeta oscuro:</b> Agua superficial o fuerte absorción IR (laguna de relavera).</div>
              </li>
              <li>
                <span class="swatch" style="background: #0d9488;"></span>
                <div><b>Verde azulado / turquesa oscuro:</b> Relave húmedo, superficies saturadas o materiales distintos.</div>
              </li>
              <li>
                <span class="swatch" style="background: #38bdf8;"></span>
                <div><b>Celeste claro:</b> Relave expuesto, sedimentos o distinta respuesta espectral.</div>
              </li>
              <li>
                <span class="swatch" style="background: #9ca3af;"></span>
                <div><b>Beige / rosado / gris:</b> Relave seco consolidado.</div>
              </li>
            </ul>
            <div class="guide-warning">
              ⚠️ El filtro <b>SWIR</b> no permite afirmar por sí solo si una zona turquesa es relave húmedo o agua libre. Contrasta con una imagen <b>NDWI</b> de la misma fecha para confirmar agua superficial.
            </div>
          </div>

          <!-- Lista de Zonas Delimitadas -->
          <div v-if="currentAnalysis.zones && currentAnalysis.zones.length > 0" class="panel-card zones-list-card">
            <h3>🗺️ Zonas Delimitadas ({{ filteredZones.length }})</h3>
            <div class="zones-scroll">
              <div
                v-for="z in filteredZones"
                :key="z.id"
                class="zone-item"
                @click="focusZone(z)"
              >
                <div class="zone-header">
                  <span class="color-dot" :style="{ backgroundColor: z.color }"></span>
                  <span class="zone-label">{{ z.label }}</span>
                  <span v-if="z.ndwiConfirmed" class="ndwi-badge" title="Confirmado con imagen NDWI">NDWI ✓</span>
                </div>
                <div class="zone-metrics">
                  <span>
                    <b>{{ z.areaHectares.toFixed(2) }} ha</b>
                    <template v-if="getZonePercentage(z) !== null"> ({{ getZonePercentage(z).toFixed(1) }}%)</template>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal de Subida de Imagen -->
    <div v-if="showUploadModal" class="modal-backdrop" @click.self="closeUploadModal">
      <div class="modal-card">
        <div class="modal-header">
          <h2>🛰️ Subir Imagen Satelital</h2>
          <button class="btn-close" @click="closeUploadModal">✕</button>
        </div>

        <form @submit.prevent="submitUpload" class="upload-form">
          <div class="form-group">
            <label>Título o Sector *</label>
            <input type="text" v-model="uploadForm.title" placeholder="Ej. Embalse Quebrada Honda - Nov 2026" required />
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Fecha de Captura</label>
              <input type="date" v-model="uploadForm.captureDate" />
            </div>

            <div class="form-group">
              <label>Filtro Visual</label>
              <select v-model="uploadForm.filterType">
                <option value="SWIR">SWIR (Sentinel-2 L2A)</option>
                <option value="NDWI">NDWI</option>
                <option value="OTRO">Otro</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label>Escala aproximada (metros por píxel)</label>
            <input type="number" step="0.1" min="0.1" max="100" v-model.number="uploadForm.metersPerPixel" />
            <small class="hint-text">Por defecto 2.5 m/px (referencia estándar Copernicus Browser con barra de 300 m).</small>
          </div>

          <div class="form-group">
            <label>Imagen Principal SWIR (JPG, PNG o TIFF) *</label>
            <input type="file" accept=".jpg,.jpeg,.png,.tif,.tiff,image/jpeg,image/png,image/tiff" @change="onMainFileChange" required />
          </div>

          <div class="form-group">
            <label>Imagen NDWI de Referencia Visual (Opcional)</label>
            <input type="file" accept=".jpg,.jpeg,.png,.tif,.tiff,image/jpeg,image/png,image/tiff" @change="onNdwiFileChange" />
            <small class="hint-text">Si la subes, el sistema contrastará automáticamente las zonas de agua superficial y te permitirá superponerla.</small>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn-cancel" @click="closeUploadModal">Cancelar</button>
            <button type="submit" class="btn-submit" :disabled="uploading">
              {{ uploading ? 'Subiendo...' : 'Subir y Cargar' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, nextTick } from 'vue';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import AppNavbar from '../components/AppNavbar.vue';
import api from '../api';

const categoryMetaList = [
  { key: 'AGUA_SUPERFICIAL', label: 'Agua Superficial / Laguna', shortLabel: 'Agua Superficial', color: '#2563eb' },
  { key: 'RELAVE_HUMEDO', label: 'Relave Húmedo / Saturado', shortLabel: 'Relave Húmedo', color: '#0d9488' },
  { key: 'RELAVE_EXPUESTO', label: 'Relave Expuesto / Sedimentos', shortLabel: 'Relave Expuesto', color: '#38bdf8' },
  { key: 'RELAVE_SECO', label: 'Relave Seco / Consolidado', shortLabel: 'Relave Seco', color: '#9ca3af' }
];

const analyses = ref([]);
const selectedAnalysisId = ref(null);
const currentAnalysis = ref(null);
const loadingList = ref(true);
const analyzing = ref(false);
const uploading = ref(false);

const statusBanner = reactive({ message: '', isSuccess: true });
const showUploadModal = ref(false);
const uploadForm = reactive({
  title: '',
  captureDate: new Date().toISOString().slice(0, 10),
  filterType: 'SWIR',
  metersPerPixel: 2.5,
  mainFile: null,
  ndwiFile: null
});

const visibleCategories = reactive({
  AGUA_SUPERFICIAL: true,
  RELAVE_HUMEDO: true,
  RELAVE_EXPUESTO: true,
  RELAVE_SECO: true
});

const polygonOpacity = ref(0.45);
const ndwiOpacity = ref(0);

// Leaflet state
const mapContainer = ref(null);
let mapInstance = null;
let mainImageOverlay = null;
let ndwiImageOverlay = null;
let polygonLayerGroup = null;
const polygonByZoneId = new Map();
let activeMainBlobUrl = null;
let activeNdwiBlobUrl = null;

const showStatus = (msg, isSuccess = true) => {
  statusBanner.message = msg;
  statusBanner.isSuccess = isSuccess;
  setTimeout(() => {
    if (statusBanner.message === msg) statusBanner.message = '';
  }, 5000);
};

// Estas tres categorías participan del cálculo de porcentaje (entre las tres suman 100%)
const FOCUS_CATEGORIES = ['AGUA_SUPERFICIAL', 'RELAVE_HUMEDO', 'RELAVE_SECO'];
const isFocusCategory = (category) => FOCUS_CATEGORIES.includes(category);

// Reparte 100% en décimas (1 decimal) por el método del mayor resto: la suma es exactamente 100.0
const distributeOneDecimalPercentages = (values) => {
  const n = values.length;
  const result = new Array(n).fill(0);
  const total = values.reduce((sum, v) => sum + Math.max(0, v || 0), 0);
  if (total <= 0 || n === 0) return result;

  const tenths = new Array(n).fill(0);
  const remainders = new Array(n).fill(0);
  let assigned = 0;
  for (let i = 0; i < n; i++) {
    const exact = (Math.max(0, values[i] || 0) * 1000) / total;
    tenths[i] = Math.floor(exact);
    remainders[i] = exact - tenths[i];
    assigned += tenths[i];
  }
  const remaining = 1000 - assigned;
  const order = Array.from({ length: n }, (_, i) => i)
    .sort((a, b) => remainders[b] - remainders[a]);
  for (let k = 0; k < remaining; k++) {
    tenths[order[k % n]]++;
  }
  for (let i = 0; i < n; i++) {
    result[i] = tenths[i] / 10;
  }
  return result;
};

const categoryStats = computed(() => {
  const stats = {};
  for (const cat of categoryMetaList) {
    stats[cat.key] = { count: 0, hectares: 0, percentage: null };
  }
  if (!currentAnalysis.value?.zones) return stats;
  for (const z of currentAnalysis.value.zones) {
    if (!stats[z.category]) {
      stats[z.category] = { count: 0, hectares: 0, percentage: null };
    }
    stats[z.category].count += 1;
    stats[z.category].hectares += z.areaHectares || 0;
  }

  const waterHa = stats.AGUA_SUPERFICIAL?.hectares || 0;
  const wetHa = stats.RELAVE_HUMEDO?.hectares || 0;
  const dryHa = stats.RELAVE_SECO?.hectares || 0;
  const focusHa = waterHa + wetHa + dryHa;
  if (focusHa > 0) {
    const [waterPct, wetPct, dryPct] = distributeOneDecimalPercentages([waterHa, wetHa, dryHa]);
    stats.AGUA_SUPERFICIAL.percentage = waterPct;
    stats.RELAVE_HUMEDO.percentage = wetPct;
    stats.RELAVE_SECO.percentage = dryPct;
  } else {
    stats.AGUA_SUPERFICIAL.percentage = 0;
    stats.RELAVE_HUMEDO.percentage = 0;
    stats.RELAVE_SECO.percentage = 0;
  }
  return stats;
});

const focusTotalHectares = computed(() => {
  return (categoryStats.value.AGUA_SUPERFICIAL?.hectares || 0)
    + (categoryStats.value.RELAVE_HUMEDO?.hectares || 0)
    + (categoryStats.value.RELAVE_SECO?.hectares || 0);
});

// Porcentaje de una zona: solo para agua superficial / relave húmedo / relave seco, sobre el total de las tres
const getZonePercentage = (zone) => {
  if (!isFocusCategory(zone.category)) return null;
  const total = focusTotalHectares.value;
  if (total <= 0) return 0;
  return ((zone.areaHectares || 0) * 100) / total;
};

const filteredZones = computed(() => {
  if (!currentAnalysis.value?.zones) return [];
  return currentAnalysis.value.zones.filter(z => visibleCategories[z.category]);
});

const fetchAnalysesList = async () => {
  loadingList.value = true;
  try {
    const res = await api.get('/api/v1/satellite');
    analyses.value = res.data || [];
    if (analyses.value.length > 0 && !selectedAnalysisId.value) {
      selectedAnalysisId.value = analyses.value[0].id;
      await loadSelectedAnalysis();
    }
  } catch (err) {
    console.error('Error listando análisis satelitales:', err);
    showStatus('No se pudo cargar el historial de análisis satelitales.', false);
  } finally {
    loadingList.value = false;
  }
};

const loadSelectedAnalysis = async () => {
  if (!selectedAnalysisId.value) return;
  try {
    const res = await api.get(`/api/v1/satellite/${selectedAnalysisId.value}`);
    currentAnalysis.value = res.data;
    ndwiOpacity.value = 0;
    await nextTick();
    await renderMapAndZones();
  } catch (err) {
    console.error('Error cargando detalle:', err);
    showStatus('Error al cargar los detalles del análisis.', false);
  }
};

const revokeBlobUrls = () => {
  if (activeMainBlobUrl) {
    URL.revokeObjectURL(activeMainBlobUrl);
    activeMainBlobUrl = null;
  }
  if (activeNdwiBlobUrl) {
    URL.revokeObjectURL(activeNdwiBlobUrl);
    activeNdwiBlobUrl = null;
  }
};

const renderMapAndZones = async () => {
  if (!currentAnalysis.value || !mapContainer.value) return;

  const w = currentAnalysis.value.imageWidth || 1000;
  const h = currentAnalysis.value.imageHeight || 500;
  const bounds = [[0, 0], [h, w]];

  if (!mapInstance) {
    mapInstance = L.map(mapContainer.value, {
      crs: L.CRS.Simple,
      minZoom: -3,
      maxZoom: 4,
      zoomSnap: 0.25,
      attributionControl: false
    });
    polygonLayerGroup = L.layerGroup().addTo(mapInstance);
  } else {
    if (mainImageOverlay) mapInstance.removeLayer(mainImageOverlay);
    if (ndwiImageOverlay) mapInstance.removeLayer(ndwiImageOverlay);
    polygonLayerGroup.clearLayers();
  }

  revokeBlobUrls();

  try {
    const imgRes = await api.get(`/api/v1/satellite/${currentAnalysis.value.id}/image`, { responseType: 'blob' });
    activeMainBlobUrl = URL.createObjectURL(imgRes.data);
    mainImageOverlay = L.imageOverlay(activeMainBlobUrl, bounds).addTo(mapInstance);

    if (currentAnalysis.value.hasNdwiImage) {
      const ndwiRes = await api.get(`/api/v1/satellite/${currentAnalysis.value.id}/ndwi-image`, { responseType: 'blob' });
      activeNdwiBlobUrl = URL.createObjectURL(ndwiRes.data);
      ndwiImageOverlay = L.imageOverlay(activeNdwiBlobUrl, bounds, { opacity: ndwiOpacity.value }).addTo(mapInstance);
    }

    mapInstance.fitBounds(bounds);
    renderZonePolygons();
  } catch (err) {
    console.error('Error descargando imagen satelital:', err);
    showStatus('No se pudo cargar la imagen satelital.', false);
  }
};

const renderZonePolygons = () => {
  if (!polygonLayerGroup) return;
  polygonLayerGroup.clearLayers();
  polygonByZoneId.clear();

  const zones = currentAnalysis.value?.zones || [];
  for (const z of zones) {
    if (!visibleCategories[z.category]) continue;
    let coords = [];
    try {
      coords = JSON.parse(z.coordinatesJson);
    } catch {
      continue;
    }
    if (!Array.isArray(coords) || coords.length < 3) continue;

    const poly = L.polygon(coords, {
      color: z.color,
      fillColor: z.color,
      fillOpacity: polygonOpacity.value,
      weight: 1.5
    });

    const ndwiInfo = z.ndwiConfirmed
      ? '<br/><span style="color:#16a34a;font-weight:bold;">✅ Confirmado con NDWI</span>'
      : '';
    const zonePct = getZonePercentage(z);
    const pctText = zonePct !== null ? ` (${zonePct.toFixed(1)}%)` : '';

    poly.bindPopup(`
      <div style="font-size:13px;min-width:170px;">
        <strong>${z.label}</strong><br/>
        Área aprox.: <b>${z.areaHectares.toFixed(2)} ha</b>${pctText}
        ${ndwiInfo}
      </div>
    `);

    poly.addTo(polygonLayerGroup);
    polygonByZoneId.set(z.id, poly);
  }
};

const updatePolygonStyles = () => {
  for (const poly of polygonByZoneId.values()) {
    poly.setStyle({ fillOpacity: polygonOpacity.value });
  }
};

const updateNdwiOverlay = () => {
  if (ndwiImageOverlay) {
    ndwiImageOverlay.setOpacity(ndwiOpacity.value);
  }
};

const toggleCategory = (catKey) => {
  visibleCategories[catKey] = !visibleCategories[catKey];
  renderZonePolygons();
};

const focusZone = (zone) => {
  const poly = polygonByZoneId.get(zone.id);
  if (poly && mapInstance) {
    mapInstance.fitBounds(poly.getBounds(), { padding: [30, 30], maxZoom: 2 });
    poly.openPopup();
  }
};

const runAutomaticAnalysis = async () => {
  if (!currentAnalysis.value) return;
  analyzing.value = true;
  try {
    const res = await api.post(`/api/v1/satellite/${currentAnalysis.value.id}/analyze`);
    currentAnalysis.value = res.data;
    const idx = analyses.value.findIndex(a => a.id === currentAnalysis.value.id);
    if (idx !== -1) {
      analyses.value[idx].status = currentAnalysis.value.status;
    }
    renderZonePolygons();
    showStatus(`Análisis completado: se detectaron ${currentAnalysis.value.zones.length} zonas automáticamente.`, true);
  } catch (err) {
    console.error('Error analizando imagen:', err);
    showStatus(err.response?.data?.message || 'Ocurrió un error al analizar la imagen.', false);
  } finally {
    analyzing.value = false;
  }
};

const deleteCurrentAnalysis = async () => {
  if (!currentAnalysis.value) return;
  if (!confirm(`¿Eliminar el análisis "${currentAnalysis.value.title}" y todas sus zonas?`)) return;

  try {
    await api.delete(`/api/v1/satellite/${currentAnalysis.value.id}`);
    analyses.value = analyses.value.filter(a => a.id !== currentAnalysis.value.id);
    currentAnalysis.value = null;
    selectedAnalysisId.value = analyses.value.length > 0 ? analyses.value[0].id : null;
    if (selectedAnalysisId.value) {
      await loadSelectedAnalysis();
    } else if (mapInstance) {
      mapInstance.remove();
      mapInstance = null;
    }
    showStatus('Análisis eliminado correctamente.', true);
  } catch (err) {
    showStatus('No se pudo eliminar el análisis.', false);
  }
};

const openUploadModal = () => {
  uploadForm.title = '';
  uploadForm.captureDate = new Date().toISOString().slice(0, 10);
  uploadForm.filterType = 'SWIR';
  uploadForm.metersPerPixel = 2.5;
  uploadForm.mainFile = null;
  uploadForm.ndwiFile = null;
  showUploadModal.value = true;
};

const closeUploadModal = () => {
  showUploadModal.value = false;
};

const onMainFileChange = (e) => {
  const f = e.target.files?.[0] || null;
  uploadForm.mainFile = f;
  if (f && !uploadForm.title) {
    uploadForm.title = f.name.replace(/\.[^/.]+$/, '');
  }
};

const onNdwiFileChange = (e) => {
  uploadForm.ndwiFile = e.target.files?.[0] || null;
};

const submitUpload = async () => {
  if (!uploadForm.mainFile) return;
  uploading.value = true;
  try {
    const fd = new FormData();
    fd.append('file', uploadForm.mainFile);
    if (uploadForm.ndwiFile) fd.append('ndwiFile', uploadForm.ndwiFile);
    fd.append('title', uploadForm.title);
    if (uploadForm.captureDate) fd.append('captureDate', uploadForm.captureDate);
    fd.append('filterType', uploadForm.filterType);
    fd.append('metersPerPixel', String(uploadForm.metersPerPixel || 2.5));

    const res = await api.post('/api/v1/satellite', fd, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });

    const created = res.data;
    analyses.value.unshift({
      id: created.id,
      title: created.title,
      captureDate: created.captureDate,
      filterType: created.filterType,
      status: created.status,
      hasNdwiImage: created.hasNdwiImage
    });
    selectedAnalysisId.value = created.id;
    currentAnalysis.value = created;
    closeUploadModal();
    await nextTick();
    await renderMapAndZones();
    showStatus('Imagen cargada. Presiona "Analizar imagen" para delimitar las zonas automáticamente.', true);
  } catch (err) {
    console.error('Error subiendo imagen:', err);
    showStatus(err.response?.data?.message || 'Error al subir la imagen.', false);
  } finally {
    uploading.value = false;
  }
};

onMounted(() => {
  fetchAnalysesList();
});

onUnmounted(() => {
  revokeBlobUrls();
  if (mapInstance) {
    mapInstance.remove();
    mapInstance = null;
  }
});
</script>

<style scoped>
.satellite-view {
  min-height: 100vh;
  background: var(--bg-light, #f8fafc);
  padding-bottom: 2.5rem;
}

.page-container {
  max-width: 1480px;
  margin: 0 auto;
  padding: 0 1.5rem;
}

.page-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1.25rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid #e2e8f0;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 0.9rem;
}

.header-icon-wrap {
  font-size: 2rem;
  background: #e0f2fe;
  width: 52px;
  height: 52px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.header-left h1 {
  margin: 0;
  font-size: 1.45rem;
  color: #0f172a;
}

.subtitle {
  margin: 0.2rem 0 0;
  font-size: 0.88rem;
  color: #64748b;
}

.header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
}

.analysis-selector-wrap {
  display: flex;
  align-items: center;
  background: #fff;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 0.35rem 0.65rem;
  gap: 0.4rem;
}

.analysis-select {
  border: none;
  outline: none;
  font-size: 0.9rem;
  color: #1e293b;
  background: transparent;
  max-width: 280px;
}

.btn-upload, .btn-analyze, .btn-delete {
  border: none;
  border-radius: 8px;
  padding: 0.55rem 1rem;
  font-weight: 600;
  font-size: 0.9rem;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-upload {
  background: #ffffff;
  color: #0f172a;
  border: 1px solid #cbd5e1;
}
.btn-upload:hover { background: #f1f5f9; }

.btn-analyze {
  background: #2563eb;
  color: #ffffff;
  box-shadow: 0 2px 6px rgba(37, 99, 235, 0.25);
}
.btn-analyze:hover:not(:disabled) { background: #1d4ed8; }
.btn-analyze:disabled { opacity: 0.6; cursor: not-allowed; }

.btn-delete {
  background: #fee2e2;
  color: #b91c1c;
  padding: 0.55rem 0.75rem;
}
.btn-delete:hover { background: #fecaca; }

.status-banner {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.75rem 1rem;
  border-radius: 8px;
  margin-bottom: 1rem;
  font-size: 0.92rem;
  font-weight: 500;
}
.status-banner.success { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
.status-banner.error { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }

.empty-state-card {
  background: #ffffff;
  border: 1px dashed #cbd5e1;
  border-radius: 14px;
  padding: 3.5rem 2rem;
  text-align: center;
  max-width: 680px;
  margin: 2rem auto;
}
.empty-icon { font-size: 3.2rem; margin-bottom: 0.75rem; }
.empty-state-card h2 { margin: 0 0 0.5rem; color: #0f172a; }
.empty-state-card p { color: #475569; line-height: 1.5; margin-bottom: 1.5rem; }
.btn-upload-lg {
  background: #2563eb;
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 0.75rem 1.4rem;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
}

.main-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 1.25rem;
  align-items: start;
}

@media (max-width: 1080px) {
  .main-grid {
    grid-template-columns: 1fr;
  }
}

.map-card, .panel-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.04);
}

.map-card { padding: 1rem; }

.map-toolbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}

.map-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.badge-filter {
  background: #1e293b;
  color: #fff;
  font-size: 0.75rem;
  font-weight: 700;
  padding: 0.2rem 0.55rem;
  border-radius: 6px;
}

.badge-status {
  font-size: 0.78rem;
  font-weight: 600;
  padding: 0.2rem 0.55rem;
  border-radius: 6px;
}
.badge-status.done { background: #dcfce7; color: #166534; }
.badge-status.pending { background: #fef3c7; color: #92400e; }

.meta-dims {
  font-size: 0.8rem;
  color: #64748b;
}

.map-sliders {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  align-items: center;
}

.slider-item {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.82rem;
  color: #334155;
}

.category-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-bottom: 0.75rem;
}

.cat-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.3rem 0.65rem;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #475569;
  font-size: 0.8rem;
  cursor: pointer;
  opacity: 0.55;
}
.cat-chip.active {
  background: #ffffff;
  color: #0f172a;
  border-color: #94a3b8;
  opacity: 1;
  font-weight: 600;
}

.chip-count {
  background: #e2e8f0;
  color: #334155;
  border-radius: 999px;
  padding: 0.05rem 0.4rem;
  font-size: 0.72rem;
}

.color-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.leaflet-wrapper {
  position: relative;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid #cbd5e1;
}

.satellite-map {
  width: 100%;
  height: 540px;
  background: #0f172a;
}

.analyzing-overlay {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.72);
  color: #fff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  gap: 0.75rem;
}

.spinner-large {
  width: 40px;
  height: 40px;
  border: 4px solid rgba(255, 255, 255, 0.25);
  border-top-color: #38bdf8;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.summary-callout {
  margin-top: 0.9rem;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 8px;
  padding: 0.85rem 1rem;
}
.summary-title { font-weight: 700; color: #1e40af; margin-bottom: 0.25rem; font-size: 0.9rem; }
.summary-callout p { margin: 0; color: #1e3a8a; font-size: 0.88rem; line-height: 1.45; }

.side-panel {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.panel-card { padding: 1rem; }
.panel-card h3 { margin: 0 0 0.75rem; font-size: 1rem; color: #0f172a; }

.pending-hint {
  font-size: 0.86rem;
  color: #64748b;
  background: #f8fafc;
  padding: 0.75rem;
  border-radius: 8px;
}

.stats-list { display: flex; flex-direction: column; gap: 0.55rem; }
.stat-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 0.45rem;
  border-bottom: 1px solid #f1f5f9;
}
.stat-left { display: flex; align-items: center; gap: 0.55rem; }
.stat-name { font-size: 0.84rem; font-weight: 600; color: #1e293b; }
.stat-sub { font-size: 0.74rem; color: #64748b; }
.stat-right { text-align: right; }
.stat-ha { font-size: 0.88rem; font-weight: 700; color: #0f172a; }
.stat-pct { font-size: 0.74rem; color: #64748b; }
.focus-pct-note {
  margin: 0.65rem 0 0;
  padding: 0.5rem 0.6rem;
  border-radius: 8px;
  background: #eff6ff;
  color: #1e3a8a;
  font-size: 0.72rem;
  line-height: 1.35;
}

.guide-list {
  list-style: none;
  padding: 0;
  margin: 0 0 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}
.guide-list li {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  font-size: 0.8rem;
  color: #334155;
  line-height: 1.35;
}
.swatch {
  width: 14px;
  height: 14px;
  border-radius: 4px;
  flex-shrink: 0;
  margin-top: 2px;
}
.guide-warning {
  font-size: 0.78rem;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
  padding: 0.65rem;
  border-radius: 8px;
  line-height: 1.4;
}

.zones-scroll {
  max-height: 280px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}
.zone-item {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0.5rem 0.7rem;
  cursor: pointer;
  transition: background 0.15s;
}
.zone-item:hover { background: #f8fafc; border-color: #94a3b8; }
.zone-header { display: flex; align-items: center; gap: 0.45rem; }
.zone-label { font-size: 0.83rem; font-weight: 600; color: #1e293b; flex: 1; }
.ndwi-badge {
  background: #dcfce7;
  color: #166534;
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.1rem 0.35rem;
  border-radius: 4px;
}
.zone-metrics { font-size: 0.78rem; color: #64748b; margin-top: 0.2rem; padding-left: 1rem; }

/* Modal */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  padding: 1rem;
}
.modal-card {
  background: #ffffff;
  border-radius: 12px;
  width: 100%;
  max-width: 520px;
  padding: 1.4rem;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.2);
}
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}
.modal-header h2 { margin: 0; font-size: 1.2rem; color: #0f172a; }
.btn-close {
  background: none;
  border: none;
  font-size: 1.2rem;
  cursor: pointer;
  color: #64748b;
}
.upload-form { display: flex; flex-direction: column; gap: 0.85rem; }
.form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
.form-group { display: flex; flex-direction: column; gap: 0.3rem; }
.form-group label { font-size: 0.85rem; font-weight: 600; color: #334155; }
.form-group input, .form-group select {
  padding: 0.5rem 0.65rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.9rem;
}
.hint-text { font-size: 0.75rem; color: #64748b; }
.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.65rem;
  margin-top: 0.5rem;
}
.btn-cancel {
  background: #f1f5f9;
  color: #334155;
  border: none;
  border-radius: 8px;
  padding: 0.55rem 1rem;
  cursor: pointer;
  font-weight: 600;
}
.btn-submit {
  background: #2563eb;
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 0.55rem 1.2rem;
  cursor: pointer;
  font-weight: 600;
}
.btn-submit:disabled { opacity: 0.6; cursor: not-allowed; }
</style>
