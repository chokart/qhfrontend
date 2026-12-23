<template>
  <div class="area-section-block">
    <div class="section-header-wrap">
      <div class="section-title">
        <h2>Zonas de Trabajo Registradas</h2>
        <span class="stat-badge">{{ areas.length }} {{ areas.length === 1 ? 'zona' : 'zonas' }}</span>
      </div>
    </div>

    <div class="dark-table-wrap">
      <table class="dark-table">
        <thead>
          <tr>
            <th>Nombre de la Zona</th>
            <th>Tipo</th>
            <th>Puntos de Control</th>
            <th class="text-right">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="area in areas" :key="area.id">
            <td class="dt-name">
              <span class="area-icon">⬚</span>
              <b>{{ area.name }}</b>
            </td>
            <td><span class="type-pill">Rectángulo</span></td>
            <td class="dt-muted">{{ getCoordCount(area.coordinatesJson) }} puntos</td>
            <td class="dt-actions">
              <button @click="$emit('delete', area.id)" class="dt-btn-hide" title="Eliminar zona">🗑️</button>
            </td>
          </tr>
          <tr v-if="areas.length === 0">
            <td colspan="4" class="empty">No hay zonas dibujadas aún</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
defineProps({
  areas: { type: Array, required: true }
});

const getCoordCount = (json) => {
  try {
    return JSON.parse(json).length;
  } catch (e) { return 0; }
};
</script>

<style scoped>
.area-section-block {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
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

.dark-table tbody td {
  padding: 0.32rem 0.6rem;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
  white-space: nowrap;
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

.dt-name {
  color: #0f172a;
}

.area-icon {
  margin-right: 0.4rem;
  color: #4f46e5;
  font-size: 0.9rem;
}

.type-pill {
  background: #f1f5f9;
  color: #475569;
  padding: 0.1rem 0.45rem;
  border-radius: 6px;
  font-size: 0.66rem;
  font-weight: 700;
  border: 1px solid #e2e8f0;
}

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

.dt-btn-hide:hover {
  background: #fee2e2;
  border-color: #fecaca;
}

.empty {
  text-align: center;
  padding: 1.5rem !important;
  color: #94a3b8;
  font-style: italic;
}
</style>
