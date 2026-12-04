const esEntornoLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

// Al desplegar a producción, sustituir por el dominio HTTPS de la API
const API_PRODUCCION_URL = 'https://api.tu-dominio.com';

const API_BASE_URL = esEntornoLocal ? 'https://localhost:7192' : API_PRODUCCION_URL;
