const TOKEN_KEY = "control_ale_token";

const auth = {
  getToken() {
    return localStorage.getItem(TOKEN_KEY);
  },
  setToken(token) {
    localStorage.setItem(TOKEN_KEY, token);
  },
  clearToken() {
    localStorage.removeItem(TOKEN_KEY);
  },
  logout() {
    auth.clearToken();
    window.location.href = "login.html";
  },
};

function irALogin() {
  auth.clearToken();
  if (!window.location.pathname.endsWith("login.html")) {
    window.location.href = "login.html";
  }
}

async function apiRequest(path, options = {}) {
  const token = auth.getToken();
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });

  if (res.status === 401) {
    irALogin();
    throw new Error("Sesión expirada. Inicia sesión de nuevo.");
  }

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch (_) {}
    throw new Error(detail);
  }

  if (res.status === 204) return null;
  return res.json();
}

async function apiDownload(path, fallbackFilename) {
  const token = auth.getToken();
  const headers = token ? { Authorization: `Bearer ${token}` } : {};

  const res = await fetch(`${API_BASE_URL}${path}`, { headers });

  if (res.status === 401) {
    irALogin();
    throw new Error("Sesión expirada. Inicia sesión de nuevo.");
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch (_) {}
    throw new Error(detail);
  }

  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") || "";
  const match = disposition.match(/filename="?([^"]+)"?/);
  const filename = match ? match[1] : fallbackFilename;

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const api = {
  login(username, password) {
    return apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
  },
  listarEquipos(filtros = {}) {
    const params = new URLSearchParams();
    if (filtros.codigo) params.set("codigo", filtros.codigo);
    if (filtros.tipo_instrumento) params.set("tipo_instrumento", filtros.tipo_instrumento);
    if (filtros.estado) params.set("estado", filtros.estado);
    const qs = params.toString();
    return apiRequest(`/equipos${qs ? `?${qs}` : ""}`);
  },
  crearEquipo(payload) {
    return apiRequest("/equipos", { method: "POST", body: JSON.stringify(payload) });
  },
  actualizarEquipo(id, payload) {
    return apiRequest(`/equipos/${id}`, { method: "PUT", body: JSON.stringify(payload) });
  },
  eliminarEquipo(id) {
    return apiRequest(`/equipos/${id}`, { method: "DELETE" });
  },
  asignarEquipo(id, payload) {
    return apiRequest(`/equipos/${id}/asignaciones`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  devolverEquipo(id) {
    return apiRequest(`/equipos/${id}/asignaciones/devolver`, { method: "POST" });
  },
  listarIngenieros(soloActivos = false) {
    return apiRequest(`/ingenieros${soloActivos ? "?solo_activos=true" : ""}`);
  },
  crearIngeniero(nombre) {
    return apiRequest("/ingenieros", { method: "POST", body: JSON.stringify({ nombre }) });
  },
  editarIngeniero(id, nombre) {
    return apiRequest(`/ingenieros/${id}`, { method: "PUT", body: JSON.stringify({ nombre }) });
  },
  eliminarIngeniero(id) {
    return apiRequest(`/ingenieros/${id}`, { method: "DELETE" });
  },
  desactivarIngeniero(id) {
    return apiRequest(`/ingenieros/${id}/desactivar`, { method: "PUT" });
  },
  activarIngeniero(id) {
    return apiRequest(`/ingenieros/${id}/activar`, { method: "PUT" });
  },
  historialEquipo(id) {
    return apiRequest(`/equipos/${id}/asignaciones`);
  },
  descargarEquipos() {
    return apiDownload("/export/equipos", "inventario_equipos.xlsx");
  },
  descargarAsignaciones() {
    return apiDownload("/export/asignaciones", "historial_prestamos.xlsx");
  },
};
