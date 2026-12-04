const esEntornoLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

const API_PRODUCCION_URL = 'https://api.tiendanorthwind.lol';

const API_BASE_URL = esEntornoLocal ? 'https://localhost:7192' : API_PRODUCCION_URL;
