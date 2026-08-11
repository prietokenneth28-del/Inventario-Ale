const ES_LOCAL = ["localhost", "127.0.0.1"].includes(window.location.hostname);

// En local usa el backend que corres con uvicorn.
// En producción, reemplaza la URL de abajo por la de tu backend en Render
// (Dashboard de Render → tu servicio backend → la URL que aparece arriba, tipo
// https://control-ale-backend.onrender.com).
const API_BASE_URL = ES_LOCAL
  ? "http://127.0.0.1:8000"
  : "https://backend-inventario-c6fi.onrender.com"; // TODO: reemplazar con tu URL real de Render
