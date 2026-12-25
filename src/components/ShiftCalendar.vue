<template>
  <div class="shift-calendar-container">
    <!-- Header de Control de Turnos -->
    <div class="calendar-controls">
      <!-- Selector de Modo de Consulta -->
      <div class="mode-switch-bar">
        <button 
          :class="['mode-tab-btn', { active: dateSelectionMode === 'month' }]"
          @click="dateSelectionMode = 'month'"
        >
          📅 Consulta por Mes
        </button>
        <button 
          :class="['mode-tab-btn', { active: dateSelectionMode === 'range' }]"
          @click="dateSelectionMode = 'range'"
        >
          🗓️ Rango de Fechas
        </button>
      </div>

      <!-- Selector de Año y Meses -->
      <div v-if="dateSelectionMode === 'month'" class="month-year-wrapper">
        <div class="year-selector">
          <button
            v-for="y in yearOptions"
            :key="y"
            :class="['year-btn', { active: currentYear === y }]"
            @click="currentYear = y"
          >
            {{ y }}
          </button>
        </div>
        <div class="month-selector">
          <button 
            v-for="m in monthOptions" 
            :key="m.value"
            :class="['month-btn', { active: currentMonth === m.value }]"
            @click="currentMonth = m.value"
          >
            {{ m.label }}
          </button>
        </div>
      </div>

      <!-- Selector de Rango Personalizado -->
      <div v-else class="range-inputs-group">
        <div class="input-date-item">
          <label>Desde:</label>
          <input type="date" v-model="rangeStartDate" class="control-date-input" />
        </div>
        <div class="input-date-item">
          <label>Hasta:</label>
          <input type="date" v-model="rangeEndDate" class="control-date-input" />
        </div>
        <button @click="fetchMatrix" class="btn-fetch-range">
          🔍 Consultar
        </button>
      </div>

      <div class="filter-controls">
        <!-- Selector de Filtro de Turno (Día vs Noche) -->
        <select v-model="selectedShiftFilter" class="control-select-shift" title="Filtrar personal por turno">
          <option value="ALL">📋 Todos los Turnos</option>
          <option value="DIA">☀️ Turno Día (incluye Vacaciones y DM)</option>
          <option value="NOCHE">🌙 Turno Noche (incluye Vacaciones y DM)</option>
        </select>

        <!-- Selector Multiselección de Guardias -->
        <div class="multi-select-container" ref="multiSelectContainerRef">
          <button class="multi-select-trigger" @click.stop="showGroupDropdown = !showGroupDropdown">
            <span v-if="selectedGroupIds.length === 0">Todas las Guardias ({{ groups.length }})</span>
            <span v-else-if="selectedGroupIds.length === 1">1 Guardia Seleccionada</span>
            <span v-else>{{ selectedGroupIds.length }} Guardias Seleccionadas</span>
            <span class="dropdown-arrow">▼</span>
          </button>

          <div v-if="showGroupDropdown" class="multi-select-dropdown" @click.stop>
            <div class="dropdown-actions">
              <button class="btn-select-all" @click="selectAllGroups">Seleccionar Todas</button>
              <button class="btn-clear-all" @click="clearAllGroups">Limpiar Todo</button>
            </div>
            <div class="dropdown-options-list">
              <label 
                v-for="g in groups" 
                :key="g.id" 
                class="dropdown-checkbox-label"
              >
                <input 
                  type="checkbox" 
                  :value="g.id" 
                  v-model="selectedGroupIds"
                />
                <span class="badge-dot" :style="{ backgroundColor: g.color || '#94a3b8' }"></span>
                <span class="group-option-name">{{ g.name }} ({{ g.programType || 'Rotación' }})</span>
              </label>
            </div>
          </div>
        </div>

        <!-- Buscador de Operador -->
        <div class="search-input-wrapper">
          <span class="search-icon">🔍</span>
          <input 
            v-model="searchQuery" 
            type="text" 
            placeholder="Buscar operador o código..." 
            class="control-input"
          />
          <button v-if="searchQuery" @click="searchQuery = ''" class="clear-search">✕</button>
        </div>

        <!-- Botón Exportar PDF -->
        <button @click="exportToPDF" class="btn-export-pdf" :disabled="loading || exportingPdf || filteredOperators.length === 0">
          {{ exportingPdf ? '⏳ Generando...' : '📄 Exportar PDF' }}
        </button>

        <button @click="$emit('openGroupManager')" class="btn-config-groups">
          ⚙️ Guardias
        </button>
      </div>
    </div>

    <!-- Leyenda de Estados de Turno -->
    <div class="shift-legend">
      <div class="legend-badge shift-d"><span>☀️</span> <b>D</b> - Turno Día</div>
      <div class="legend-badge shift-n"><span>🌙</span> <b>N</b> - Turno Noche</div>
      <div class="legend-badge shift-l"><span>🏖️</span> <b>L</b> - Día Libre</div>
      <div class="legend-badge shift-v"><span>🌴</span> <b>V</b> - Vacaciones</div>
      <div class="legend-badge shift-st-d"><span>☀️⏰</span> <b>ST-D</b> - Sobretiempo Día</div>
      <div class="legend-badge shift-st-n"><span>🌙⏰</span> <b>ST-N</b> - Sobretiempo Noche</div>
      <div class="legend-badge shift-dm"><span>🩺</span> <b>DM</b> - Descanso Médico</div>
    </div>

    <!-- Estado de Carga -->
    <div v-if="loading" class="calendar-loading">
      <div class="spinner"></div>
      <p>Calculando programación de turnos...</p>
    </div>

    <!-- Matriz Cuadrícula de Turnos -->
    <div v-else class="matrix-wrapper">
      <table class="shift-matrix-table">
        <thead>
          <tr>
            <th class="sticky-col col-code-hdr">CÓDIGO</th>
            <th class="sticky-col col-name-hdr">NOMBRES Y APELLIDOS</th>
            <th class="sticky-col col-role-hdr">ROL / CARGO</th>
            <th class="sticky-col col-equipment-hdr">EQUIPO</th>
            <th class="sticky-col col-activity-hdr">ACTIVIDAD</th>
            <th class="sticky-col col-guardia-hdr">GUARDIA</th>
            <th 
              v-for="d in calendarDays" 
              :key="d.key" 
              :class="['col-day', { 'weekend-header': d.isWeekend }]"
            >
              <div class="day-num">{{ d.dayNum }}</div>
              <div class="day-name">{{ d.dayName }}</div>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="op in filteredOperators" :key="op.operatorId">
            <!-- Columna 1: CÓDIGO -->
            <td class="sticky-col col-code-cell">
              <span v-if="op.code" class="op-code-tag">{{ op.code }}</span>
              <span v-else class="no-code-tag">-</span>
            </td>
            <!-- Columna 2: NOMBRE COMPLETO -->
            <td class="sticky-col col-name-cell">
              <div class="name-cell-inner">
                <span class="op-name" :title="op.name">{{ op.name }}</span>
                <span v-if="op.onlyDayShift" class="sun-icon-inline" title="Operador en modalidad Solo Día (convierte turnos Noche 'N' a Día 'D')">☀️</span>
              </div>
            </td>
            <!-- Columna 3: ROL -->
            <td class="sticky-col col-role-cell" @click="openEditDetailsModal(op, 'role')" title="Clic para editar Rol">
              <span class="role-pill-table">🏷️ {{ op.role || 'OPERADOR' }}</span>
            </td>
            <!-- Columna 4: EQUIPO -->
            <td class="sticky-col col-equipment-cell" @click="openEditDetailsModal(op, 'equipment')" title="Clic para editar Equipo asignado">
              <span v-if="op.equipment" class="equipment-pill-table">🚜 {{ op.equipment }}</span>
              <span v-else class="no-detail-tag">+ Asignar Equipo</span>
            </td>
            <!-- Columna 5: ACTIVIDAD -->
            <td class="sticky-col col-activity-cell" @click="openEditDetailsModal(op, 'activity')" title="Clic para editar Actividad asignada">
              <span v-if="op.activity" class="activity-pill-table">⚡ {{ op.activity }}</span>
              <span v-else class="no-detail-tag">+ Asignar Actividad</span>
            </td>
            <!-- Columna 6: GUARDIA -->
            <td class="sticky-col col-guardia-cell">
              <span 
                class="op-guardia-tag" 
                :style="{ backgroundColor: op.groupColor || '#94a3b8' }"
              >
                {{ op.groupName }}
              </span>
            </td>

            <!-- Celdas de Turnos para cada día -->
            <td 
              v-for="d in calendarDays" 
              :key="d.key" 
              class="col-shift-cell"
              @click="openOverrideModal(op, d.dayNum)"
            >
              <div 
                :class="[
                  'shift-cell-badge',
                  getShiftClass(op.shifts ? op.shifts[d.key] : null),
                  { 'is-override': op.isOverride && op.isOverride[d.key] }
                ]"
                :title="op.comments && op.comments[d.key] ? op.comments[d.key] : `Día ${d.dayNum}: ${getShiftLabel(op.shifts ? op.shifts[d.key] : null)}`"
              >
                {{ op.shifts ? op.shifts[d.key] || 'L' : 'L' }}
              </div>
            </td>
          </tr>
        </tbody>
        <!-- Fila de Resumen Diario de Cobertura -->
        <tfoot>
          <tr class="summary-row">
            <td colspan="6" class="sticky-col col-operator summary-label">
              <b>TOTAL DÍA (☀️)</b>
            </td>
            <td v-for="d in calendarDays" :key="d.key" class="col-summary count-d">
              {{ dailySummary[d.key]?.D || 0 }}
            </td>
          </tr>
          <tr class="summary-row">
            <td colspan="6" class="sticky-col col-operator summary-label">
              <b>TOTAL NOCHE (🌙)</b>
            </td>
            <td v-for="d in calendarDays" :key="d.key" class="col-summary count-n">
              {{ dailySummary[d.key]?.N || 0 }}
            </td>
          </tr>
          <tr class="summary-row">
            <td colspan="6" class="sticky-col col-operator summary-label">
              <b>TOTAL LIBRES (🏖️)</b>
            </td>
            <td v-for="d in calendarDays" :key="d.key" class="col-summary count-l">
              {{ dailySummary[d.key]?.L || 0 }}
            </td>
          </tr>
          <tr class="summary-row">
            <td colspan="6" class="sticky-col col-operator summary-label">
              <b>VACACIONES (🌴)</b>
            </td>
            <td v-for="d in calendarDays" :key="d.key" class="col-summary count-v">
              {{ dailySummary[d.key]?.V || 0 }}
            </td>
          </tr>
          <tr class="summary-row">
            <td colspan="6" class="sticky-col col-operator summary-label">
              <b>SOBRETIEMPO DÍA (☀️⏰)</b>
            </td>
            <td v-for="d in calendarDays" :key="d.key" class="col-summary count-st-d">
              {{ dailySummary[d.key]?.['ST-D'] || 0 }}
            </td>
          </tr>
          <tr class="summary-row">
            <td colspan="6" class="sticky-col col-operator summary-label">
              <b>SOBRETIEMPO NOCHE (🌙⏰)</b>
            </td>
            <td v-for="d in calendarDays" :key="d.key" class="col-summary count-st-n">
              {{ dailySummary[d.key]?.['ST-N'] || 0 }}
            </td>
          </tr>
          <tr class="summary-row">
            <td colspan="6" class="sticky-col col-operator summary-label">
              <b>DESCANSO MÉDICO (🩺)</b>
            </td>
            <td v-for="d in calendarDays" :key="d.key" class="col-summary count-dm">
              {{ dailySummary[d.key]?.DM || 0 }}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>

    <!-- Modal para Registrar Excepción o Vacaciones -->
    <div v-if="selectedCell" class="modal-backdrop" @click.self="selectedCell = null">
      <div class="override-modal-card">
        <h3>Modificar Turno / Excepción de Operador</h3>
        <p class="modal-op-name"><b>{{ selectedCell.opName }}</b> ({{ selectedCell.opCode }})</p>
        <p class="modal-date-info">Fecha de inicio: <b>{{ currentYear }}-{{ currentMonth < 10 ? '0' + currentMonth : currentMonth }}-{{ selectedCell.day < 10 ? '0' + selectedCell.day : selectedCell.day }}</b></p>

        <div class="form-group-modal">
          <label>Nuevo Estado / Turno:</label>
          <div class="shift-radio-group">
            <button 
              :class="['btn-shift-radio', 'd', { active: overrideShiftType === 'D' }]"
              @click="overrideShiftType = 'D'"
            >☀️ Día (D)</button>
            <button 
              :class="['btn-shift-radio', 'n', { active: overrideShiftType === 'N' }]"
              @click="overrideShiftType = 'N'"
            >🌙 Noche (N)</button>
            <button 
              :class="['btn-shift-radio', 'l', { active: overrideShiftType === 'L' }]"
              @click="overrideShiftType = 'L'"
            >🏖️ Libre (L)</button>
            <button 
              :class="['btn-shift-radio', 'v', { active: overrideShiftType === 'V' }]"
              @click="overrideShiftType = 'V'"
            >🌴 Vacaciones (V)</button>
            <button 
              :class="['btn-shift-radio', 'st-d', { active: overrideShiftType === 'ST-D' }]"
              @click="overrideShiftType = 'ST-D'"
            >☀️⏰ ST Día</button>
            <button 
              :class="['btn-shift-radio', 'st-n', { active: overrideShiftType === 'ST-N' }]"
              @click="overrideShiftType = 'ST-N'"
            >🌙⏰ ST Noche</button>
            <button 
              :class="['btn-shift-radio', 'dm', { active: overrideShiftType === 'DM' }]"
              @click="overrideShiftType = 'DM'"
            >🩺 Descanso Médico</button>
          </div>
        </div>

        <div v-if="['V', 'DM', 'ST-D', 'ST-N', 'ST'].includes(overrideShiftType)" class="form-group-modal">
          <label>Fecha Fin (Opcional para Rango):</label>
          <input type="date" v-model="overrideEndDate" class="input-modal-date" />
        </div>

        <div class="form-group-modal">
          <label>Comentario / Observación:</label>
          <input type="text" v-model="overrideComment" placeholder="Ej. Solicitud de vacaciones aprobada" class="input-modal-text" />
        </div>

        <div class="modal-actions">
          <button @click="selectedCell = null" class="btn-modal-cancel">Cancelar</button>
          <button v-if="selectedCell.isOverride" @click="removeOverride" class="btn-modal-delete">Eliminar Excepción</button>
          <button @click="saveOverride" :disabled="savingOverride" class="btn-modal-save">
            {{ savingOverride ? 'Guardando...' : 'Guardar Turno' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Modal Modificar Detalles de Operador (Rol, Equipo, Actividad) -->
    <div v-if="showDetailsModal" class="modal-backdrop" @click.self="showDetailsModal = false">
      <div class="override-modal-card">
        <h3>🏷️ Modificar Asignación de Trabajador</h3>
        <p class="modal-op-name" v-if="selectedOpForDetails">
          <b>{{ selectedOpForDetails.name }}</b> 
          <span v-if="selectedOpForDetails.code" class="code-badge">({{ selectedOpForDetails.code }})</span>
        </p>

        <div class="form-group-modal">
          <label>Rol / Cargo:</label>
          <select v-model="editRole" class="input-modal-select">
            <option v-for="r in rolePresetOptions" :key="r" :value="r">{{ r }}</option>
          </select>
          <input 
            v-if="editRole === 'OTRO'" 
            type="text" 
            v-model="customRole" 
            placeholder="Especificar rol personalizado..." 
            class="input-modal-text margin-top-sm" 
          />
        </div>

        <div class="form-group-modal">
          <label>Equipo / Maquinaria Asignada:</label>
          <select v-model="editEquipment" class="input-modal-select">
            <option value="">-- Sin Equipo Asignado --</option>
            <option v-for="eq in registeredEquipmentList" :key="eq" :value="eq">🚜 {{ eq }}</option>
            <option value="OTRO">✏️ Otro / Equipo Personalizado</option>
          </select>
          <input 
            v-if="editEquipment === 'OTRO'" 
            type="text" 
            v-model="customEquipment" 
            placeholder="Ej. TRACTOR D8-01, CIS-01..." 
            class="input-modal-text margin-top-sm" 
          />
        </div>

        <div class="form-group-modal">
          <label>Actividad / Tarea Asignada:</label>
          <select v-model="editActivity" class="input-modal-select">
            <option value="">-- Sin Actividad Asignada --</option>
            <option v-for="act in activityPresetOptions" :key="act" :value="act">⚡ {{ act }}</option>
          </select>
          <input 
            v-if="editActivity === 'OTRO'" 
            type="text" 
            v-model="customActivity" 
            placeholder="Especificar actividad personalizada..." 
            class="input-modal-text margin-top-sm" 
          />
        </div>

        <div class="modal-actions">
          <button @click="showDetailsModal = false" class="btn-modal-cancel">Cancelar</button>
          <button @click="saveOperatorDetails" :disabled="savingDetails" class="btn-modal-save">
            {{ savingDetails ? 'Guardando...' : '💾 Guardar Cambios' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import api from '../api';

const emit = defineEmits(['openGroupManager']);

const getTodayStr = () => {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const getFutureDateStr = (days = 14) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const now = new Date();
const yearOptions = [2026, 2027];
const currentRealYear = now.getFullYear();
const currentYear = ref(yearOptions.includes(currentRealYear) ? currentRealYear : 2026);
const currentRealMonth = now.getMonth() + 1;
const currentMonth = ref(currentRealMonth >= 1 && currentRealMonth <= 12 ? currentRealMonth : 8);

// Selección de Modo de Fecha (Mes vs Rango Personalizado)
const dateSelectionMode = ref('month'); // 'month' | 'range'
const rangeStartDate = ref(getTodayStr());
const rangeEndDate = ref(getTodayStr());

// Filtro Multiselección de Guardias
const selectedGroupIds = ref([]); // Lista de IDs de guardias seleccionadas (vacío = todas)
const showGroupDropdown = ref(false);
const multiSelectContainerRef = ref(null);

// Filtro de Turno / Modalidad (Día, Noche, Vacaciones, DM, Libre)
const selectedShiftFilter = ref('ALL');

const searchQuery = ref('');
const loading = ref(true);
const groups = ref([]);

// Modal Modificar Detalles (Rol, Equipo, Actividad)
const showDetailsModal = ref(false);
const selectedOpForDetails = ref(null);
const editRole = ref('OPERADOR');
const customRole = ref('');
const editEquipment = ref('');
const customEquipment = ref('');
const editActivity = ref('');
const customActivity = ref('');
const savingDetails = ref(false);
const registeredEquipmentList = ref([]);

const rolePresetOptions = [
  'SUPERVISOR',
  'SALA CONTROL',
  'CICLONERO PRINCIPAL',
  'TRACTOR PRINCIPAL',
  'EXCAVADORA PRINCIPAL',
  'RODILLO PRINCIPAL',
  'CICLONERO LATERAL',
  'TRACTOR LATERAL',
  'EXCAVADORA LATERAL',
  'RODILLO LATERAL',
  'PAT',
  'QH6',
  '2101',
  'ESPESADOR',
  'FILTRADO',
  'MISCELANEOS',
  'OTRO'
];

const activityPresetOptions = [
  'Apilado de mineral',
  'Riego de cancha',
  'Acondicionamiento de dique',
  'Mantenimiento de vía',
  'Soporte de mina',
  'Operación de hidrociclón',
  'Manejo de filtros',
  'Traslado de tubería HDPE',
  'Limpieza y desbroce',
  'Supervisión de turno',
  'OTRO'
];

const fetchEquipmentList = async () => {
  try {
    const res = await api.get('/api/v1/equipment');
    registeredEquipmentList.value = res.data.map(e => e.shortCode || e.name);
  } catch (err) {
    console.error("Error al cargar lista de equipos:", err);
  }
};

const openEditDetailsModal = (op, focusField = 'role') => {
  selectedOpForDetails.value = op;
  const currentRole = op.role || 'OPERADOR';
  if (rolePresetOptions.includes(currentRole)) {
    editRole.value = currentRole;
    customRole.value = '';
  } else {
    editRole.value = 'OTRO';
    customRole.value = currentRole;
  }

  const currentEq = op.equipment || '';
  if (registeredEquipmentList.value.includes(currentEq) || !currentEq) {
    editEquipment.value = currentEq;
    customEquipment.value = '';
  } else {
    editEquipment.value = 'OTRO';
    customEquipment.value = currentEq;
  }

  const currentAct = op.activity || '';
  if (activityPresetOptions.includes(currentAct) || !currentAct) {
    editActivity.value = currentAct;
    customActivity.value = '';
  } else {
    editActivity.value = 'OTRO';
    customActivity.value = currentAct;
  }

  showDetailsModal.value = true;
};

const saveOperatorDetails = async () => {
  if (!selectedOpForDetails.value) return;

  const finalRole = editRole.value === 'OTRO' ? customRole.value.trim() : editRole.value;
  const finalEquipment = editEquipment.value === 'OTRO' ? customEquipment.value.trim() : editEquipment.value;
  const finalActivity = editActivity.value === 'OTRO' ? customActivity.value.trim() : editActivity.value;

  savingDetails.value = true;
  try {
    const res = await api.put(`/api/v1/operators/${selectedOpForDetails.value.operatorId}/details`, {
      role: finalRole,
      equipment: finalEquipment,
      activity: finalActivity
    });

    selectedOpForDetails.value.role = res.data.role;
    selectedOpForDetails.value.equipment = res.data.equipment;
    selectedOpForDetails.value.activity = res.data.activity;

    showDetailsModal.value = false;
  } catch (err) {
    console.error("Error al guardar detalles de operador:", err);
    alert("Ocurrió un error al guardar Rol, Equipo y Actividad.");
  } finally {
    savingDetails.value = false;
  }
};

const matrixData = ref({
  year: currentYear.value,
  month: currentMonth.value,
  daysInMonth: 31,
  operators: []
});

// Modal Excepción
const selectedCell = ref(null);
const overrideShiftType = ref('V');
const overrideEndDate = ref('');
const overrideComment = ref('');
const savingOverride = ref(false);

const monthNames = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const monthOptions = computed(() =>
  monthNames.map((name, idx) => ({
    value: idx + 1,
    label: `${name} ${currentYear.value}`
  }))
);

const selectAllGroups = () => {
  selectedGroupIds.value = groups.value.map(g => g.id);
};

const clearAllGroups = () => {
  selectedGroupIds.value = [];
};

const handleOutsideClick = (e) => {
  if (multiSelectContainerRef.value && !multiSelectContainerRef.value.contains(e.target)) {
    showGroupDropdown.value = false;
  }
};

const fetchGroups = async () => {
  try {
    const res = await api.get('/api/v1/groups');
    groups.value = res.data;
  } catch (err) {
    console.error("Error al cargar guardias:", err);
  }
};

const fetchMatrix = async () => {
  loading.value = true;
  try {
    if (dateSelectionMode.value === 'month') {
      const res = await api.get(`/api/v1/shifts/matrix?year=${currentYear.value}&month=${currentMonth.value}`);
      matrixData.value = res.data;
    } else {
      if (!rangeStartDate.value || !rangeEndDate.value) {
        alert("Ingrese tanto Fecha Inicio como Fecha Fin.");
        loading.value = false;
        return;
      }
      if (rangeStartDate.value > rangeEndDate.value) {
        alert("La fecha de inicio no puede ser posterior a la fecha de fin.");
        loading.value = false;
        return;
      }
      const res = await api.get(`/api/v1/shifts/range?startDate=${rangeStartDate.value}&endDate=${rangeEndDate.value}`);
      const ops = (res.data.operators || []).map(op => {
        const shifts = {};
        const baseShifts = {};
        const isOverride = {};
        const comments = {};
        if (op.dailyShifts) {
          Object.entries(op.dailyShifts).forEach(([dateStr, detail]) => {
            shifts[dateStr] = detail.finalShift || 'L';
            baseShifts[dateStr] = detail.baseShift || 'L';
            if (detail.isOverride) isOverride[dateStr] = true;
            if (detail.comment) comments[dateStr] = detail.comment;
          });
        }
        return {
          operatorId: op.operatorId,
          code: op.code,
          name: op.name,
          role: op.role,
          equipment: op.equipment,
          activity: op.activity,
          groupId: op.groupId,
          groupName: op.groupName,
          groupColor: op.groupColor,
          onlyDayShift: op.onlyDayShift,
          shifts,
          baseShifts,
          isOverride,
          comments,
          dailyShifts: op.dailyShifts
        };
      });
      matrixData.value = { operators: ops };
    }
  } catch (err) {
    console.error("Error al cargar matriz de turnos:", err);
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  fetchGroups();
  fetchEquipmentList();
  fetchMatrix();
  window.addEventListener('click', handleOutsideClick);
});

onUnmounted(() => {
  window.removeEventListener('click', handleOutsideClick);
});

watch(dateSelectionMode, (newMode) => {
  if (newMode === 'range') {
    rangeStartDate.value = getTodayStr();
    rangeEndDate.value = getTodayStr();
  }
});

watch([currentYear, currentMonth, dateSelectionMode], () => {
  fetchMatrix();
});

const currentMonthName = computed(() => {
  const m = monthOptions.value.find(opt => opt.value === currentMonth.value);
  return m ? m.label : 'Mes';
});

const calendarDays = computed(() => {
  if (dateSelectionMode.value === 'month') {
    const days = [];
    const count = matrixData.value.daysInMonth || 31;
    const daysNames = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
    for (let d = 1; d <= count; d++) {
      const dateObj = new Date(currentYear.value, currentMonth.value - 1, d);
      const isWknd = dateObj.getDay() === 0 || dateObj.getDay() === 6;
      days.push({
        key: d,
        dayNum: d,
        dayName: daysNames[dateObj.getDay()],
        isWeekend: isWknd
      });
    }
    return days;
  } else {
    if (!rangeStartDate.value || !rangeEndDate.value) return [];
    const days = [];
    let curr = new Date(rangeStartDate.value + 'T00:00:00');
    const end = new Date(rangeEndDate.value + 'T00:00:00');
    const daysNames = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
    while (curr <= end) {
      const yyyy = curr.getFullYear();
      const mm = String(curr.getMonth() + 1).padStart(2, '0');
      const dd = String(curr.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;
      const isWknd = curr.getDay() === 0 || curr.getDay() === 6;
      days.push({
        key: dateStr,
        dayNum: parseInt(dd),
        dayName: daysNames[curr.getDay()],
        isWeekend: isWknd
      });
      curr.setDate(curr.getDate() + 1);
    }
    return days;
  }
});

const filteredOperators = computed(() => {
  let list = matrixData.value.operators || [];

  // Filtro por multiselección de guardias
  if (selectedGroupIds.value.length > 0) {
    list = list.filter(op => op.groupId && selectedGroupIds.value.includes(op.groupId));
  }

  // Filtro por turno (Día vs Noche)
  if (selectedShiftFilter.value !== 'ALL') {
    const filter = selectedShiftFilter.value;
    list = list.filter(op => {
      // Modo Rango (op.dailyShifts existe)
      if (op.dailyShifts) {
        return Object.values(op.dailyShifts).some(detail => {
          const shift = detail.finalShift;
          const base = detail.baseShift;

          const isWorkingDay = (shift === 'D' || shift === 'ST-D');
          const shouldBeDay = (base === 'D');
          const isDayTurn = isWorkingDay || shouldBeDay;

          const isWorkingNight = (shift === 'N' || shift === 'ST-N');
          const shouldBeNight = (base === 'N');
          const isNightTurn = isWorkingNight || shouldBeNight;

          if (filter === 'DIA') return isDayTurn;
          if (filter === 'NOCHE') return isNightTurn;
          return true;
        });
      } else if (op.shifts) {
        // Modo Mes (op.shifts y op.baseShifts existen)
        return Object.keys(op.shifts).some(day => {
          const shift = op.shifts[day];
          const base = op.baseShifts ? op.baseShifts[day] : 'L';

          const isWorkingDay = (shift === 'D' || shift === 'ST-D');
          const shouldBeDay = (base === 'D');
          const isDayTurn = isWorkingDay || shouldBeDay;

          const isWorkingNight = (shift === 'N' || shift === 'ST-N');
          const shouldBeNight = (base === 'N');
          const isNightTurn = isWorkingNight || shouldBeNight;

          if (filter === 'DIA') return isDayTurn;
          if (filter === 'NOCHE') return isNightTurn;
          return true;
        });
      }
      return true;
    });
  }

  // Filtro por búsqueda de texto
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.toLowerCase().trim();
    list = list.filter(op => {
      const nameMatch = op.name && op.name.toLowerCase().includes(q);
      const codeMatch = op.code && op.code.toLowerCase().includes(q);
      const groupMatch = op.groupName && op.groupName.toLowerCase().includes(q);
      return nameMatch || codeMatch || groupMatch;
    });
  }

  // Ordenar por Guardia (groupId: 1 a 12) y luego por nombre
  return [...list].sort((a, b) => {
    const gA = a.groupId || 999;
    const gB = b.groupId || 999;
    if (gA !== gB) return gA - gB;
    return a.name.localeCompare(b.name);
  });
});

const dailySummary = computed(() => {
  const summary = {};
  calendarDays.value.forEach(d => {
    summary[d.key] = { D: 0, N: 0, L: 0, V: 0, 'ST-D': 0, 'ST-N': 0, DM: 0 };
  });

  (filteredOperators.value || []).forEach(op => {
    calendarDays.value.forEach(d => {
      const shift = (op.shifts && op.shifts[d.key]) ? op.shifts[d.key] : 'L';
      if (shift === 'ST') {
        if (summary[d.key]) summary[d.key]['ST-D']++;
      } else if (summary[d.key] && summary[d.key][shift] !== undefined) {
        summary[d.key][shift]++;
      }
    });
  });
  return summary;
});

const exportingPdf = ref(false);

const formatCanchasStatusSummary = (canchasList) => {
  const byStatus = {
    CICLONEANDO: [],
    DRENANDO: [],
    POR_PREPARAR_BERMA: [],
    COMPACTADO: []
  };

  (canchasList || [])
    .slice()
    .sort((a, b) => (a.number || 0) - (b.number || 0))
    .forEach((c) => {
      if (byStatus[c.status]) {
        byStatus[c.status].push(`#${c.number}`);
      }
    });

  const fmt = (arr) => (arr.length > 0 ? arr.join(', ') : '—');
  return `Canchas -> Cicloneando: ${fmt(byStatus.CICLONEANDO)}  |  Drenando: ${fmt(byStatus.DRENANDO)}  |  Por preparar: ${fmt(byStatus.POR_PREPARAR_BERMA)}  |  Compactado: ${fmt(byStatus.COMPACTADO)}`;
};

const formatInoperativeEquipmentSummary = (equipmentList) => {
  const inop = (equipmentList || [])
    .filter(eq => eq.status === 'INOPERATIVO')
    .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'es'))
    .map(eq => (eq.comment ? `${eq.name} (${eq.comment})` : eq.name));
  return inop.length > 0
    ? `Equipos Inoperativos (${inop.length}) -> ${inop.join('  |  ')}`
    : 'Equipos Inoperativos -> Ninguno';
};

const exportToPDF = async () => {
  if (filteredOperators.value.length === 0) {
    alert("No hay datos de personal para exportar a PDF.");
    return;
  }

  exportingPdf.value = true;
  let principalCanchas = [];
  let lateralCanchas = [];
  let equipmentList = [];
  try {
    const [resPrincipal, resLateral, resEquipment] = await Promise.all([
      api.get('/api/v1/canchas'),
      api.get('/api/v1/canchas-capas'),
      api.get('/api/v1/equipment')
    ]);
    principalCanchas = resPrincipal.data || [];
    lateralCanchas = resLateral.data || [];
    equipmentList = resEquipment.data || [];
  } catch (err) {
    console.warn('No se pudo cargar el estado de canchas/equipos para el PDF:', err);
  } finally {
    exportingPdf.value = false;
  }

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  // Encabezado
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text("ROL DE TURNOS Y PROGRAMACIÓN DE PERSONAL", 5, 8);

  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);

  let periodText = "";
  if (dateSelectionMode.value === 'month') {
    periodText = currentMonthName.value;
  } else {
    periodText = `Del ${rangeStartDate.value} al ${rangeEndDate.value}`;
  }

  let groupText = "Todas las Guardias";
  if (selectedGroupIds.value.length > 0) {
    const selectedNames = groups.value
      .filter(g => selectedGroupIds.value.includes(g.id))
      .map(g => g.name);
    groupText = selectedNames.join(", ");
  }

  const getOperatorSector = (op) => {
    const text = `${op.role || ''} ${op.activity || ''} ${op.equipment || ''}`.toUpperCase();

    // 1. Si el rol, actividad o equipo indica Vacaciones, DM o Descanso Médico
    if (/\b(VACACIONES|VACACIONAL|DESCANSO MEDICO|DESCANSO MÉDICO|\bDM\b)\b/i.test(text)) {
      return 'VACACIONES_DM';
    }

    // 2. Si en el período sus turnos son mayoritariamente / totalmente Vacaciones (V) o Descanso Médico (DM)
    if (op.shifts) {
      const shiftValues = Object.values(op.shifts);
      const vOrDmCount = shiftValues.filter(s => s === 'V' || s === 'DM').length;
      const workCount = shiftValues.filter(s => s === 'D' || s === 'N' || s === 'ST-D' || s === 'ST-N' || s === 'ST').length;

      // Si tiene registros de V o DM y no asistió a días de trabajo normal D/N (o V/DM >= días de trabajo)
      if (vOrDmCount > 0 && (workCount === 0 || vOrDmCount >= workCount)) {
        return 'VACACIONES_DM';
      }
    }

    // 2.5. Sector Sala de Control y Supervisores
    if (/\b(SUPERVISOR|SUPERVISORA|SUPERVISI[OÓ]N|SALA\s*(?:DE\s*)?CONTROL)\b/i.test(text)) {
      return 'SALA_CONTROL_SUPERVISORES';
    }

    // 3. Sectores de trabajo normal
    if (/\b(PRINCIPAL|DP|DIQUE PRINCIPAL)\b/i.test(text)) {
      return 'PRINCIPAL';
    }
    if (/\b(LATERAL|DL|DIQUE LATERAL)\b/i.test(text)) {
      return 'LATERAL';
    }
    return 'OTROS';
  };

  const salaControlSupervisoresOps = [];
  const diquePrincipalOps = [];
  const diqueLateralOps = [];
  const otrosOps = [];
  const vacacionesDmOps = [];

  filteredOperators.value.forEach((op) => {
    const sector = getOperatorSector(op);
    if (sector === 'VACACIONES_DM') vacacionesDmOps.push(op);
    else if (sector === 'SALA_CONTROL_SUPERVISORES') salaControlSupervisoresOps.push(op);
    else if (sector === 'PRINCIPAL') diquePrincipalOps.push(op);
    else if (sector === 'LATERAL') diqueLateralOps.push(op);
    else otrosOps.push(op);
  });

  doc.text(`Período: ${periodText}  |  Sala Control/Sup: ${salaControlSupervisoresOps.length}  |  Dique Principal: ${diquePrincipalOps.length}  |  Dique Lateral: ${diqueLateralOps.length}  |  Otros: ${otrosOps.length}  |  Vac/DM: ${vacacionesDmOps.length}  |  Total: ${filteredOperators.value.length}  |  Emisión: ${new Date().toLocaleDateString('es-PE')}`, 5, 13);

  // Filas de Cabecera y Totales Diarios para autoTable
  const headDaysRow = [
    '#',
    'CÓD',
    'NOMBRES Y APELLIDOS',
    'ROL',
    'EQUIPO',
    'ACTIVIDAD',
    'GUA',
    ...calendarDays.value.map(d => `${d.dayNum}\n${d.dayName.substring(0, 1)}`)
  ];

  const headD = ['', '', 'TOTAL DÍA (D)', '', '', '', '', ...calendarDays.value.map(d => dailySummary.value[d.key]?.D || 0)];
  const headN = ['', '', 'TOTAL NOCHE (N)', '', '', '', '', ...calendarDays.value.map(d => dailySummary.value[d.key]?.N || 0)];
  const headSTD = ['', '', 'ST DÍA (ST-D)', '', '', '', '', ...calendarDays.value.map(d => dailySummary.value[d.key]?.['ST-D'] || 0)];
  const headSTN = ['', '', 'ST NOCHE (ST-N)', '', '', '', '', ...calendarDays.value.map(d => dailySummary.value[d.key]?.['ST-N'] || 0)];
  const headV = ['', '', 'VACACIONES (V)', '', '', '', '', ...calendarDays.value.map(d => dailySummary.value[d.key]?.V || 0)];
  const headDM = ['', '', 'DESCANSO MÉDICO (DM)', '', '', '', '', ...calendarDays.value.map(d => dailySummary.value[d.key]?.DM || 0)];
  const headL = ['', '', 'LIBRES (L)', '', '', '', '', ...calendarDays.value.map(d => dailySummary.value[d.key]?.L || 0)];

  const totalCols = headDaysRow.length;
  const bodyRows = [];

  const appendSectorRows = (title, fillColor, ops, canchasSummaryText = '', summaryFillColor = [241, 245, 249]) => {
    if (ops.length === 0 && !canchasSummaryText) return;
    bodyRows.push([
      {
        content: `${title} (${ops.length} Trabajadores)`,
        colSpan: totalCols,
        styles: {
          fillColor,
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          halign: 'left',
          fontSize: 6.2
        }
      }
    ]);
    if (canchasSummaryText) {
      bodyRows.push([
        {
          content: canchasSummaryText,
          colSpan: totalCols,
          styles: {
            fillColor: summaryFillColor,
            textColor: [15, 23, 42],
            fontStyle: 'bold',
            halign: 'left',
            fontSize: 5.5
          }
        }
      ]);
    }
    ops.forEach((op, idx) => {
      const dayValues = calendarDays.value.map(d => (op.shifts && op.shifts[d.key]) ? op.shifts[d.key] : 'L');
      bodyRows.push([
        idx + 1,
        op.code || '-',
        op.name,
        op.role || 'OPERADOR',
        op.equipment || '-',
        op.activity || '-',
        op.groupName || '-',
        ...dayValues
      ]);
    });
  };

  const principalSummary = formatCanchasStatusSummary(principalCanchas);
  const lateralSummary = formatCanchasStatusSummary(lateralCanchas);
  const inopEquipmentSummary = formatInoperativeEquipmentSummary(equipmentList);

  appendSectorRows('SECTOR: SALA DE CONTROL Y SUPERVISORES', [67, 56, 202], salaControlSupervisoresOps);
  appendSectorRows('SECTOR: DIQUE PRINCIPAL', [30, 41, 59], diquePrincipalOps, principalSummary, [226, 232, 240]);
  appendSectorRows('SECTOR: DIQUE LATERAL', [15, 118, 110], diqueLateralOps, lateralSummary, [204, 251, 241]);
  appendSectorRows('SECTOR: OTROS', [71, 85, 105], otrosOps, inopEquipmentSummary, [254, 226, 226]);
  appendSectorRows('SECTOR: VACACIONES O DESCANSO MÉDICO', [180, 83, 9], vacacionesDmOps);

  autoTable(doc, {
    head: [headDaysRow, headD, headN, headSTD, headSTN, headV, headDM, headL],
    body: bodyRows,
    startY: 15,
    margin: { left: 5, right: 5, top: 15, bottom: 5 },
    theme: 'grid',
    styles: {
      fontSize: 5.4,
      cellPadding: 0.45,
      alignment: 'center',
      valign: 'middle',
      font: 'helvetica'
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [51, 65, 85],
      fontStyle: 'bold',
      fontSize: 5.4,
      lineWidth: 0.05
    },
    columnStyles: {
      0: { cellWidth: 4.5, halign: 'center' },
      1: { cellWidth: 9, halign: 'center' },
      2: { cellWidth: 28, halign: 'left' },
      3: { cellWidth: 14, halign: 'left' },
      4: { cellWidth: 13, halign: 'left' },
      5: { cellWidth: 14, halign: 'left' },
      6: { cellWidth: 9.5, halign: 'center' }
    },
    didParseCell: (data) => {
      if (data.section === 'head') {
        if (data.row.index === 1) { // TOTAL DÍA
          data.cell.styles.fillColor = [254, 240, 138];
          data.cell.styles.textColor = [15, 23, 42];
          data.cell.styles.fontStyle = 'bold';
        } else if (data.row.index === 2) { // TOTAL NOCHE
          data.cell.styles.fillColor = [99, 102, 241];
          data.cell.styles.textColor = [255, 255, 255];
          data.cell.styles.fontStyle = 'bold';
        } else if (data.row.index === 3) { // ST DÍA
          data.cell.styles.fillColor = [2, 132, 199];
          data.cell.styles.textColor = [255, 255, 255];
          data.cell.styles.fontStyle = 'bold';
        } else if (data.row.index === 4) { // ST NOCHE
          data.cell.styles.fillColor = [3, 105, 161];
          data.cell.styles.textColor = [255, 255, 255];
          data.cell.styles.fontStyle = 'bold';
        } else if (data.row.index === 5) { // VACACIONES
          data.cell.styles.fillColor = [46, 204, 113];
          data.cell.styles.textColor = [255, 255, 255];
          data.cell.styles.fontStyle = 'bold';
        } else if (data.row.index === 6) { // DM
          data.cell.styles.fillColor = [225, 29, 72];
          data.cell.styles.textColor = [255, 255, 255];
          data.cell.styles.fontStyle = 'bold';
        } else if (data.row.index === 7) { // LIBRES
          data.cell.styles.fillColor = [241, 245, 249];
          data.cell.styles.textColor = [100, 116, 139];
        }
      }
      if (data.section === 'body' && data.column.index >= 7) {
        const val = data.cell.raw;
        if (val === 'D') {
          data.cell.styles.fillColor = [255, 230, 0];
          data.cell.styles.textColor = [15, 23, 42];
          data.cell.styles.fontStyle = 'bold';
        } else if (val === 'N') {
          data.cell.styles.fillColor = [99, 102, 241];
          data.cell.styles.textColor = [255, 255, 255];
          data.cell.styles.fontStyle = 'bold';
        } else if (val === 'V') {
          data.cell.styles.fillColor = [46, 204, 113];
          data.cell.styles.textColor = [255, 255, 255];
          data.cell.styles.fontStyle = 'bold';
        } else if (val === 'DM') {
          data.cell.styles.fillColor = [225, 29, 72];
          data.cell.styles.textColor = [255, 255, 255];
          data.cell.styles.fontStyle = 'bold';
        } else if (val && typeof val === 'string' && val.startsWith('ST')) {
          data.cell.styles.fillColor = [2, 132, 199];
          data.cell.styles.textColor = [255, 255, 255];
          data.cell.styles.fontStyle = 'bold';
        } else if (val === 'L') {
          data.cell.styles.fillColor = [241, 245, 249];
          data.cell.styles.textColor = [100, 116, 139];
        }
      }
    }
  });

  doc.save(`Rol_Turnos_${periodText.replace(/ /g, '_')}.pdf`);
};

const getDayOfWeekName = (day) => {
  const date = new Date(currentYear.value, currentMonth.value - 1, day);
  const days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  return days[date.getDay()];
};

const isWeekend = (day) => {
  const date = new Date(currentYear.value, currentMonth.value - 1, day);
  const dayOfWeek = date.getDay();
  return dayOfWeek === 0 || dayOfWeek === 6; // Sábado o Domingo
};

const getShiftClass = (shift) => {
  switch (shift) {
    case 'D': return 'shift-d';
    case 'N': return 'shift-n';
    case 'L': return 'shift-l';
    case 'V': return 'shift-v';
    case 'ST-D':
    case 'ST': return 'shift-st-d';
    case 'ST-N': return 'shift-st-n';
    case 'DM': return 'shift-dm';
    default: return 'shift-l';
  }
};

const getShiftLabel = (shift) => {
  switch (shift) {
    case 'D': return 'Turno Día';
    case 'N': return 'Turno Noche';
    case 'L': return 'Día Libre';
    case 'V': return 'Vacaciones';
    case 'ST-D':
    case 'ST': return 'Sobretiempo Día';
    case 'ST-N': return 'Sobretiempo Noche';
    case 'DM': return 'Descanso Médico';
    default: return 'Libre';
  }
};

const openOverrideModal = (op, day) => {
  const currentShift = op.shifts[day] || 'L';
  const isOverride = op.isOverride && op.isOverride[day];
  const mStr = currentMonth.value < 10 ? '0' + currentMonth.value : currentMonth.value;
  const dStr = day < 10 ? '0' + day : day;

  selectedCell.value = {
    opId: op.operatorId,
    opName: op.name,
    opCode: op.code || 'Sin Código',
    day,
    currentShift,
    isOverride
  };
  overrideShiftType.value = currentShift === 'V' ? 'V' : (currentShift || 'V');
  overrideEndDate.value = `${currentYear.value}-${mStr}-${dStr}`;
  overrideComment.value = op.comments && op.comments[day] ? op.comments[day] : '';
};

const saveOverride = async () => {
  if (!selectedCell.value) return;
  savingOverride.value = true;
  try {
    const mStr = currentMonth.value < 10 ? '0' + currentMonth.value : currentMonth.value;
    const dStr = selectedCell.value.day < 10 ? '0' + selectedCell.value.day : selectedCell.value.day;
    const startDateStr = `${currentYear.value}-${mStr}-${dStr}`;

    await api.post('/api/v1/shifts/override', {
      operatorId: selectedCell.value.opId,
      startDate: startDateStr,
      endDate: overrideEndDate.value || startDateStr,
      shiftType: overrideShiftType.value,
      comment: overrideComment.value
    });

    selectedCell.value = null;
    fetchMatrix();
  } catch (err) {
    alert("Error al guardar excepción de turno.");
  } finally {
    savingOverride.value = false;
  }
};

const removeOverride = async () => {
  if (!selectedCell.value) return;
  try {
    const mStr = currentMonth.value < 10 ? '0' + currentMonth.value : currentMonth.value;
    const dStr = selectedCell.value.day < 10 ? '0' + selectedCell.value.day : selectedCell.value.day;
    const dateStr = `${currentYear.value}-${mStr}-${dStr}`;

    await api.delete(`/api/v1/shifts/override?operatorId=${selectedCell.value.opId}&date=${dateStr}`);
    selectedCell.value = null;
    fetchMatrix();
  } catch (err) {
    alert("Error al eliminar excepción.");
  }
};
</script>

<style scoped>
.shift-calendar-container {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.calendar-controls {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
  background: white;
  padding: 1rem 1.25rem;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
}

.month-year-wrapper {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
  max-width: 100%;
}

.year-selector {
  display: flex;
  background: #f1f5f9;
  padding: 0.25rem;
  border-radius: 10px;
  gap: 0.25rem;
  flex-shrink: 0;
}

.year-btn {
  background: none;
  border: none;
  padding: 0.45rem 0.75rem;
  border-radius: 8px;
  font-weight: 800;
  font-size: 0.82rem;
  color: #64748b;
  cursor: pointer;
  transition: all 0.2s ease;
}

.year-btn.active {
  background: #0f172a;
  color: white;
  box-shadow: 0 3px 8px rgba(15, 23, 42, 0.2);
}

.month-selector {
  display: flex;
  gap: 0.4rem;
  overflow-x: auto;
}

.month-btn {
  background: #f1f5f9;
  color: #475569;
  border: none;
  padding: 0.5rem 0.9rem;
  border-radius: 8px;
  font-weight: 700;
  font-size: 0.82rem;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s ease;
}

.month-btn.active {
  background: #4f46e5;
  color: white;
  box-shadow: 0 4px 10px rgba(79, 70, 229, 0.25);
.mode-switch-bar {
  display: flex;
  background: #f1f5f9;
  padding: 0.25rem;
  border-radius: 10px;
  gap: 0.25rem;
}

.mode-tab-btn {
  background: none;
  border: none;
  padding: 0.45rem 0.9rem;
  border-radius: 8px;
  font-weight: 700;
  font-size: 0.8rem;
  color: #64748b;
  cursor: pointer;
  transition: all 0.2s ease;
}

.mode-tab-btn.active {
  background: #4f46e5;
  color: white;
  box-shadow: 0 3px 8px rgba(79, 70, 229, 0.25);
}

.range-inputs-group {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
}

.input-date-item {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.8rem;
  font-weight: 700;
  color: #475569;
}

.control-date-input {
  padding: 0.4rem 0.6rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.8rem;
  font-family: inherit;
}

.btn-fetch-range {
  background: #4f46e5;
  color: white;
  border: none;
  padding: 0.45rem 0.9rem;
  border-radius: 8px;
  font-weight: 700;
  font-size: 0.8rem;
  cursor: pointer;
  transition: all 0.2s ease;
}

.control-select-shift {
  background: #f8fafc;
  color: #1e293b;
  border: 1px solid #cbd5e1;
  padding: 0.5rem 0.8rem;
  border-radius: 8px;
  font-weight: 700;
  font-size: 0.82rem;
  outline: none;
  cursor: pointer;
  transition: all 0.2s ease;
}

.control-select-shift:focus {
  border-color: #6366f1;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15);
}

.btn-fetch-range:hover {
  background: #4338ca;
}

.btn-export-pdf {
  background: #10b981;
  color: white;
  border: none;
  padding: 0.55rem 0.95rem;
  border-radius: 8px;
  font-weight: 700;
  font-size: 0.82rem;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 3px 8px rgba(16, 185, 129, 0.2);
}

.btn-export-pdf:hover:not(:disabled) {
  background: #059669;
  transform: translateY(-1px);
}

.btn-export-pdf:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.multi-select-container {
  position: relative;
}

.multi-select-trigger {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: white;
  border: 1px solid #cbd5e1;
  padding: 0.55rem 0.85rem;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 700;
  color: #1e293b;
  cursor: pointer;
  transition: all 0.15s ease;
  min-width: 210px;
  justify-content: space-between;
}

.multi-select-trigger:hover {
  border-color: #4f46e5;
  background: #f8fafc;
}

.dropdown-arrow {
  font-size: 0.65rem;
  color: #64748b;
}

.multi-select-dropdown {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  width: 260px;
  background: white;
  border: 1px solid #cbd5e1;
  border-radius: 12px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.12);
  z-index: 100;
  padding: 0.6rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.dropdown-actions {
  display: flex;
  justify-content: space-between;
  border-bottom: 1px solid #e2e8f0;
  padding-bottom: 0.4rem;
}

.btn-select-all, .btn-clear-all {
  background: none;
  border: none;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
  padding: 0.2rem 0.4rem;
  border-radius: 4px;
}

.btn-select-all { color: #4f46e5; }
.btn-select-all:hover { background: #e0e7ff; }

.btn-clear-all { color: #ef4444; }
.btn-clear-all:hover { background: #fee2e2; }

.dropdown-options-list {
  max-height: 240px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.dropdown-checkbox-label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 0.4rem;
  border-radius: 6px;
  font-size: 0.8rem;
  font-weight: 600;
  color: #334155;
  cursor: pointer;
  transition: background 0.12s ease;
}

.dropdown-checkbox-label:hover {
  background: #f1f5f9;
}

.dropdown-checkbox-label input[type="checkbox"] {
  width: 15px;
  height: 15px;
  accent-color: #4f46e5;
  cursor: pointer;
}

.badge-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.search-input-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}

.search-icon {
  position: absolute;
  left: 0.6rem;
  font-size: 0.85rem;
  color: #94a3b8;
}

.control-input {
  padding: 0.55rem 1.8rem 0.55rem 1.8rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.85rem;
  outline: none;
  width: 200px;
}

.clear-search {
  position: absolute;
  right: 0.5rem;
  background: none;
  border: none;
  color: #94a3b8;
  cursor: pointer;
}

.btn-config-groups {
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  color: #334155;
  padding: 0.55rem 0.9rem;
  border-radius: 8px;
  font-weight: 700;
  font-size: 0.82rem;
  cursor: pointer;
}

.shift-legend {
  display: flex;
  gap: 1.25rem;
  align-items: center;
  background: white;
  padding: 0.75rem 1.25rem;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  flex-wrap: wrap;
}

.legend-badge {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: #334155;
}

.matrix-wrapper {
  background: white;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  overflow: auto;
  max-height: calc(100vh - 270px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.03);
}

.shift-matrix-table {
  width: max-content;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 0.82rem;
}

.sticky-col {
  position: sticky;
  background: white;
  z-index: 10;
}

.col-code-hdr, .col-code-cell {
  position: sticky;
  left: 0;
  width: 55px;
  min-width: 55px;
  text-align: center !important;
}

.col-name-hdr, .col-name-cell {
  position: sticky;
  left: 55px;
  width: 200px;
  min-width: 200px;
  max-width: 230px;
  text-align: left !important;
  padding-left: 0.35rem !important;
}

.name-cell-inner {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  overflow: hidden;
}

.sun-icon-inline {
  font-size: 0.8rem;
  flex-shrink: 0;
}

.col-guardia-hdr, .col-guardia-cell {
  position: sticky;
  left: 255px;
  width: 75px;
  min-width: 75px;
  text-align: center !important;
  border-right: 2px solid #cbd5e1;
}

th.sticky-col {
  top: 0;
  z-index: 25;
  background: #f8fafc;
}

.no-code-tag {
  color: #94a3b8;
  font-size: 0.58rem;
}

.shift-matrix-table th {
  position: sticky;
  top: 0;
  z-index: 15;
  background: #f8fafc;
  color: #475569;
  font-weight: 700;
  padding: 0.15rem 0.02rem;
  border-bottom: 2px solid #e2e8f0;
  text-align: center;
}

.col-day {
  min-width: 25px;
  width: 25px;
}

.weekend-header {
  background: #f1f5f9 !important;
  color: #ef4444 !important;
}

.day-num {
  font-size: 0.65rem;
  font-weight: 800;
}

.day-name {
  font-size: 0.52rem;
  color: #64748b;
  text-transform: uppercase;
}

.op-name {
  font-size: 0.62rem;
  font-weight: 700;
  color: #0f172a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: block;
}

.op-code-tag {
  background: #3b82f6;
  color: white;
  font-size: 0.55rem;
  font-weight: 800;
  padding: 0.02rem 0.22rem;
  border-radius: 2px;
  font-family: monospace;
}

.op-guardia-tag {
  color: white;
  font-size: 0.55rem;
  font-weight: 800;
  padding: 0.02rem 0.3rem;
  border-radius: 2px;
}

.col-shift-cell {
  padding: 0.05rem 0.02rem;
  text-align: center;
  border-bottom: 1px solid #f1f5f9;
  border-right: 1px solid #f1f5f9;
  cursor: pointer;
}

.col-shift-cell:hover {
  background: #e0e7ff;
}

.shift-cell-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  margin: 0 auto;
  border-radius: 3px;
  font-weight: 900;
  font-size: 0.6rem;
  user-select: none;
  transition: all 0.15s ease;
}

.shift-d {
  background: #ffe600;
  color: #0f172a;
}

.shift-n {
  background: #6366f1;
  color: white;
}

.shift-l {
  background: #f1f5f9;
  color: #64748b;
}

.shift-v {
  background: #2ecc71;
  color: white;
}

.shift-st-d {
  background: #0284c7;
  color: white;
}

.shift-st-n {
  background: #0369a1;
  color: white;
}

.shift-dm {
  background: #e11d48;
  color: white;
}

.is-override {
  box-shadow: 0 0 0 1.5px #0f172a;
  position: relative;
}

.summary-row td {
  padding: 0.08rem 0.02rem;
  border-top: 1px solid #e2e8f0;
  font-weight: 800;
  text-align: center;
  font-size: 0.58rem;
}

.summary-label {
  font-size: 0.58rem;
  color: #334155;
  text-align: left !important;
}

.count-d { background: #fffde7; color: #827717; }
.count-n { background: #e0e7ff; color: #4338ca; }
.count-l { background: #f8fafc; color: #64748b; }
.count-v { background: #dcfce7; color: #15803d; }
.count-st-d { background: #e0f2fe; color: #0369a1; }
.count-st-n { background: #bae6fd; color: #075985; }
.count-dm { background: #ffe4e6; color: #be123c; }

.calendar-loading {
  text-align: center;
  padding: 4rem 1rem;
  color: #64748b;
}

.spinner {
  width: 36px;
  height: 36px;
  border: 3px solid #e2e8f0;
  border-top-color: #4f46e5;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin: 0 auto 1rem auto;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Modal Excepción */
.modal-backdrop {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(15, 23, 42, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
}

.override-modal-card {
  background: white;
  border-radius: 16px;
  padding: 1.75rem;
  width: 90%;
  max-width: 440px;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.15);
}

.override-modal-card h3 {
  margin-top: 0;
  color: #0f172a;
  font-size: 1.15rem;
}

.modal-op-name {
  color: #4f46e5;
  font-size: 0.95rem;
  margin: 0.25rem 0;
}

.modal-date-info {
  color: #64748b;
  font-size: 0.85rem;
  margin-bottom: 1.25rem;
}

.form-group-modal {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin-bottom: 1rem;
}

.form-group-modal label {
  font-size: 0.78rem;
  font-weight: 700;
  color: #475569;
  text-transform: uppercase;
}

.shift-radio-group {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
}

.btn-shift-radio {
  padding: 0.6rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-weight: 700;
  font-size: 0.85rem;
  cursor: pointer;
  background: #f8fafc;
  color: #334155;
  transition: all 0.15s ease;
}

.btn-shift-radio.active.d { background: #ffe600; color: #0f172a; border-color: #e6cf00; }
.btn-shift-radio.active.n { background: #6366f1; color: white; border-color: #6366f1; }
.btn-shift-radio.active.l { background: #64748b; color: white; border-color: #64748b; }
.btn-shift-radio.active.v { background: #2ecc71; color: white; border-color: #27ae60; }
.btn-shift-radio.active.st-d { background: #0284c7; color: white; border-color: #0284c7; }
.btn-shift-radio.active.st-n { background: #0369a1; color: white; border-color: #0369a1; }
.btn-shift-radio.active.dm { background: #e11d48; color: white; border-color: #e11d48; }

.input-modal-date, .input-modal-text {
  padding: 0.6rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.9rem;
  outline: none;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.6rem;
  margin-top: 1.25rem;
}

.btn-modal-cancel {
  background: white;
  border: 1px solid #cbd5e1;
  color: #64748b;
  padding: 0.6rem 1rem;
  border-radius: 8px;
  font-weight: 700;
  cursor: pointer;
}

.btn-modal-delete {
  background: #fee2e2;
  border: none;
  color: #ef4444;
  padding: 0.6rem 1rem;
  border-radius: 8px;
  font-weight: 700;
  cursor: pointer;
}

.btn-modal-save {
  background: #4f46e5;
  border: none;
  color: white;
  padding: 0.6rem 1.25rem;
  border-radius: 8px;
  font-weight: 700;
  cursor: pointer;
}

.input-modal-select {
  padding: 0.6rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.9rem;
  outline: none;
  background: white;
}

.margin-top-sm {
  margin-top: 0.4rem;
}

.role-pill-table {
  display: inline-block;
  padding: 0.2rem 0.5rem;
  background: #e0e7ff;
  color: #3730a3;
  border-radius: 6px;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.equipment-pill-table {
  display: inline-block;
  padding: 0.2rem 0.5rem;
  background: #fef3c7;
  color: #92400e;
  border-radius: 6px;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.activity-pill-table {
  display: inline-block;
  padding: 0.2rem 0.5rem;
  background: #dcfce7;
  color: #166534;
  border-radius: 6px;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.no-detail-tag {
  display: inline-block;
  color: #94a3b8;
  font-size: 0.7rem;
  font-style: italic;
  cursor: pointer;
}
</style>
