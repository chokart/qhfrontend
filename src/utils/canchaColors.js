export const STATUS_COLORS = {
  'CICLONEANDO': '#3b82f6',       // Azul
  'POR_CICLONEAR': '#10b981',     // Verde
  'POR_COMPACTAR': '#000000',     // Negro
  'COMPACTADO': '#000000',        // Negro
  'POR_PREPARAR_BERMA': '#000000',// Negro
  'DRENANDO': '#000000',          // Negro
  'STAND_BY': '#000000',          // Negro
  'OBSERVADA': '#ef4444'          // Rojo
};

export const STATUS_SHORT_CODES = {
  'CICLONEANDO': 'CIC',
  'POR_CICLONEAR': 'P.CIC',
  'POR_COMPACTAR': 'P.COM',
  'COMPACTADO': 'COMP',
  'POR_PREPARAR_BERMA': 'BERM',
  'DRENANDO': 'DREN',
  'STAND_BY': 'STBY',
  'OBSERVADA': 'OBS'
};

export const getStatusColor = (status) => {
  if (!status) return '#000000';
  return STATUS_COLORS[status] || '#000000';
};

export const formatStatusText = (status) => {
  if (!status) return '';
  return status.replace(/_/g, ' ');
};

export const getStatusShortText = (status) => {
  if (!status) return 'S/E';
  return STATUS_SHORT_CODES[status] || status.replace(/_/g, ' ').slice(0, 4).toUpperCase();
};

export const CANCHA_CYCLE = [
  'POR_CICLONEAR',
  'CICLONEANDO',
  'DRENANDO',
  'POR_PREPARAR_BERMA',
  'POR_COMPACTAR',
  'COMPACTADO'
];

export const CANCHA_EXCEPTIONS = ['STAND_BY', 'OBSERVADA'];

export const getNextCycleStatus = (current) => {
  const idx = CANCHA_CYCLE.indexOf(current);
  if (idx < 0 || idx >= CANCHA_CYCLE.length - 1) return null;
  return CANCHA_CYCLE[idx + 1];
};

export const isStatusTransitionAllowed = (current, candidate, cancha, role) => {
  if (!candidate) return false;
  if (role === 'ADMIN' || !current || candidate === current) return true;
  if (CANCHA_EXCEPTIONS.includes(candidate)) return true;

  if (candidate === 'POR_CICLONEAR') {
    return Boolean(cancha?.labApproved && cancha?.geoApproved);
  }

  if (CANCHA_EXCEPTIONS.includes(current)) {
    return CANCHA_CYCLE.includes(candidate);
  }

  if (current === 'COMPACTADO') {
    return false;
  }

  return getNextCycleStatus(current) === candidate;
};


