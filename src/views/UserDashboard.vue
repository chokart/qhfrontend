<template>
  <div class="user-dashboard">
    <AppNavbar />

    <div class="dashboard-container">
      <div class="sub-header">
        <div class="title-section">
          <h1>Equipos · Gestión Operacional</h1>
        </div>
        <div class="stats-bar">
          <button class="btn-pdf" @click="downloadReport">
            <span>📄</span> Exportar PDF
          </button>
        </div>
      </div>

      <div class="main-content">
        <div class="map-section">
          <EquipmentMap 
            ref="mapRef" 
            @update-list="handleListUpdate" 
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useAuthStore } from '../stores/auth';
import { useRouter } from 'vue-router';
import AppNavbar from '../components/AppNavbar.vue';
import EquipmentMap from '../components/EquipmentMap.vue';
import { generateEquipmentPDF } from '../utils/reportGenerator';

const authStore = useAuthStore();
const router = useRouter();

const mapRef = ref(null);
const equipmentList = ref([]);

const handleListUpdate = (list) => {
  equipmentList.value = list;
};

const downloadReport = () => {
  generateEquipmentPDF(equipmentList.value);
};
</script>

<style scoped>
.user-dashboard { min-height: 100vh; background: var(--bg-light); padding-bottom: 2rem; }
.dashboard-container { padding: 0 1.5rem; max-width: 1400px; margin: 0 auto; }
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
  margin-bottom: 0.75rem;
}
.sub-header .title-section {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.sub-header h1 { 
  font-size: 1.05rem; 
  font-weight: 800;
  margin: 0; 
  color: #0f172a;
  letter-spacing: -0.025em;
}
.sub-header .stats-bar {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.btn-pdf {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  background: white;
  color: #6366f1;
  border: 2px solid #6366f1;
  padding: 0.35rem 0.7rem;
  border-radius: 10px;
  font-weight: 700;
  font-size: 0.76rem;
  cursor: pointer;
  transition: all 0.2s;
}
.btn-pdf:hover { background: #6366f1; color: white; }
.header-actions { display: flex; align-items: center; gap: 1.5rem; }
.user-info { display: flex; align-items: center; gap: 1.25rem; background: var(--card-light); padding: 0.5rem 1.25rem; border-radius: 50px; border: 1px solid var(--card-border); box-shadow: 0 1px 2px rgba(0,0,0,0.05); }
.user-info span { font-size: 0.9rem; font-weight: 500; color: var(--text-muted); }

.main-content { 
  display: flex; 
  flex-direction: column;
  gap: 2.5rem; 
}

@media (min-width: 1024px) {
  .user-dashboard { padding: 2rem; }
}

.map-section { 
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 2.5rem;
}

.btn-outline {
  background: white;
  color: var(--primary);
  border: 1px solid var(--primary);
  padding: 0.5rem 1.25rem;
  border-radius: 50px;
  font-weight: 700;
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.btn-outline:hover { background: var(--primary); color: white; }

.btn-module {
  background: var(--primary);
  color: white;
  text-decoration: none;
  padding: 0.5rem 1.25rem;
  border-radius: 50px;
  font-weight: 700;
  font-size: 0.85rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  transition: all 0.2s;
  box-shadow: 0 4px 6px -1px rgba(99, 102, 241, 0.2);
}
.btn-module:hover { background: var(--primary-hover); transform: translateY(-1px); }

.logout-btn { 
  background-color: #fee2e2; 
  padding: 0.5rem 1.25rem; 
  border: 1px solid #fecaca; 
  color: #ef4444; 
  cursor: pointer; 
  border-radius: 50px; 
  font-weight: 700;
  font-size: 0.8rem;
  transition: all 0.2s;
}
.logout-btn:hover { background-color: #ef4444; color: white; border-color: #ef4444; }
</style>