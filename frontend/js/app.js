if (!auth.getToken()) {
  window.location.href = "login.html";
}

const equipoForm = document.getElementById("equipo-form");
const equipoFormTitle = document.getElementById("equipo-form-title");
const equipoFormSubmitBtn = document.getElementById("equipo-form-submit-btn");
const toggleFormBtn = document.getElementById("toggle-form-btn");
const cancelFormBtn = document.getElementById("cancel-form-btn");
const formError = document.getElementById("form-error");
const tbody = document.getElementById("equipos-tbody");
const equiposTable = document.getElementById("equipos-table");
const calibracionAlerta = document.getElementById("calibracion-alerta");

const filtroCodigo = document.getElementById("filtro-codigo");
const filtroTipo = document.getElementById("filtro-tipo");
const filtroEstado = document.getElementById("filtro-estado");
const refreshBtn = document.getElementById("refresh-btn");

const assignModal = document.getElementById("assign-modal");
const assignForm = document.getElementById("assign-form");
const assignModalCodigo = document.getElementById("assign-modal-codigo");
const assignCancelBtn = document.getElementById("assign-cancel-btn");
const assignError = document.getElementById("assign-error");
const ingenieroSelect = document.getElementById("ingeniero_id");

const ingenieroForm = document.getElementById("ingeniero-form");
const toggleIngFormBtn = document.getElementById("toggle-ing-form-btn");
const cancelIngFormBtn = document.getElementById("cancel-ing-form-btn");
const ingenieroFormError = document.getElementById("ingeniero-form-error");
const ingenierosTbody = document.getElementById("ingenieros-tbody");

const historyModal = document.getElementById("history-modal");
const historyModalCodigo = document.getElementById("history-modal-codigo");
const historyCloseBtn = document.getElementById("history-close-btn");
const historyTbody = document.getElementById("history-tbody");

const exportEquiposBtn = document.getElementById("export-equipos-btn");
const exportAsignacionesBtn = document.getElementById("export-asignaciones-btn");

const toastContainer = document.getElementById("toast-container");
const logoutBtn = document.getElementById("logout-btn");

logoutBtn.addEventListener("click", () => {
  auth.logout();
});

let equipoParaAsignar = null;
let equipoEnEdicion = null; // id del equipo si el formulario está en modo edición
let debounceTimer = null;
let equiposActuales = [];
const sortState = { key: null, dir: 1 };
const DIAS_ALERTA_CALIBRACION = 30;

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// --- Toasts ---

function toast(message, type = "success", duration = 3500) {
  const el = document.createElement("div");
  el.className = `toast toast-${type}`;
  el.textContent = message;
  toastContainer.appendChild(el);

  setTimeout(() => {
    el.classList.add("toast-leaving");
    setTimeout(() => el.remove(), 200);
  }, duration);
}

// --- Estados de carga en botones ---

async function withLoading(btn, fn) {
  if (!btn) return fn();
  btn.classList.add("is-loading");
  btn.disabled = true;
  try {
    return await fn();
  } finally {
    btn.classList.remove("is-loading");
    btn.disabled = false;
  }
}

// --- Formulario de registro / edición de equipos ---

function entrarModoCreacion() {
  equipoEnEdicion = null;
  equipoForm.reset();
  equipoFormTitle.textContent = "Registrar nuevo equipo";
  equipoFormSubmitBtn.textContent = "Guardar equipo";
}

function entrarModoEdicion(eq) {
  equipoEnEdicion = eq.id;
  document.getElementById("codigo_empresa").value = eq.codigo_empresa;
  document.getElementById("numero_serial").value = eq.numero_serial;
  document.getElementById("tipo_instrumento").value = eq.tipo_instrumento;
  document.getElementById("rango_medida").value = eq.rango_medida || "";
  document.getElementById("fecha_ultima_calibracion").value = eq.fecha_ultima_calibracion || "";
  document.getElementById("fecha_proxima_calibracion").value = eq.fecha_proxima_calibracion || "";

  equipoFormTitle.textContent = `Editar equipo (${eq.codigo_empresa})`;
  equipoFormSubmitBtn.textContent = "Guardar cambios";
  equipoForm.classList.remove("hidden");
  formError.classList.add("hidden");
  equipoForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

toggleFormBtn.addEventListener("click", () => {
  if (!equipoForm.classList.contains("hidden") && equipoEnEdicion === null) {
    equipoForm.classList.add("hidden");
    return;
  }
  entrarModoCreacion();
  equipoForm.classList.remove("hidden");
});

cancelFormBtn.addEventListener("click", () => {
  entrarModoCreacion();
  equipoForm.classList.add("hidden");
  formError.classList.add("hidden");
});

equipoForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  formError.classList.add("hidden");

  const payload = {
    codigo_empresa: document.getElementById("codigo_empresa").value.trim(),
    numero_serial: document.getElementById("numero_serial").value.trim(),
    tipo_instrumento: document.getElementById("tipo_instrumento").value.trim(),
    rango_medida: document.getElementById("rango_medida").value.trim() || null,
    fecha_ultima_calibracion: document.getElementById("fecha_ultima_calibracion").value || null,
    fecha_proxima_calibracion: document.getElementById("fecha_proxima_calibracion").value || null,
  };

  const editando = equipoEnEdicion;
  const submitBtn = equipoForm.querySelector('button[type="submit"]');
  try {
    if (editando) {
      await withLoading(submitBtn, () => api.actualizarEquipo(editando, payload));
      toast(`Equipo "${payload.codigo_empresa}" actualizado correctamente.`);
    } else {
      await withLoading(submitBtn, () => api.crearEquipo(payload));
      toast(`Equipo "${payload.codigo_empresa}" registrado correctamente.`);
    }
    entrarModoCreacion();
    equipoForm.classList.add("hidden");
    cargarEquipos();
  } catch (err) {
    formError.textContent = err.message;
    formError.classList.remove("hidden");
  }
});

// --- Filtros ---

function onFiltroChange() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(cargarEquipos, 300);
}

filtroCodigo.addEventListener("input", onFiltroChange);
filtroTipo.addEventListener("input", onFiltroChange);
filtroEstado.addEventListener("change", cargarEquipos);
refreshBtn.addEventListener("click", () => withLoading(refreshBtn, cargarEquipos));

// --- Ordenamiento ---

equiposTable.querySelectorAll("th[data-sort]").forEach((th) => {
  th.addEventListener("click", () => {
    const key = th.dataset.sort;
    if (sortState.key === key) {
      sortState.dir *= -1;
    } else {
      sortState.key = key;
      sortState.dir = 1;
    }
    actualizarFlechasOrden();
    renderEquipos(equiposActuales);
  });
});

function actualizarFlechasOrden() {
  equiposTable.querySelectorAll("th[data-sort]").forEach((th) => {
    const arrow = th.querySelector(".sort-arrow");
    if (th.dataset.sort === sortState.key) {
      arrow.textContent = sortState.dir === 1 ? "▲" : "▼";
    } else {
      arrow.textContent = "";
    }
  });
}

function ordenarEquipos(equipos) {
  if (!sortState.key) return equipos;
  const { key, dir } = sortState;

  return [...equipos].sort((a, b) => {
    const va = a[key];
    const vb = b[key];
    if (va == null && vb == null) return 0;
    if (va == null) return 1; // nulos al final
    if (vb == null) return -1;
    if (va < vb) return -1 * dir;
    if (va > vb) return 1 * dir;
    return 0;
  });
}

// --- Tabla de inventario ---

function formatDate(value) {
  if (!value) return "—";
  return value;
}

function estadoCalibracion(fechaProxima) {
  if (!fechaProxima) return null;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const fecha = new Date(`${fechaProxima}T00:00:00`);
  const dias = Math.round((fecha - hoy) / 86400000);

  if (dias < 0) return "vencida";
  if (dias <= DIAS_ALERTA_CALIBRACION) return "por-vencer";
  return null;
}

function renderAlertaCalibracion(equipos) {
  const vencidos = equipos.filter((eq) => estadoCalibracion(eq.fecha_proxima_calibracion) === "vencida");
  const porVencer = equipos.filter((eq) => estadoCalibracion(eq.fecha_proxima_calibracion) === "por-vencer");

  if (vencidos.length === 0 && porVencer.length === 0) {
    calibracionAlerta.classList.add("hidden");
    return;
  }

  const partes = [];
  if (vencidos.length > 0) {
    partes.push(`${vencidos.length} equipo${vencidos.length > 1 ? "s" : ""} con calibración vencida`);
  }
  if (porVencer.length > 0) {
    partes.push(`${porVencer.length} próximo${porVencer.length > 1 ? "s" : ""} a vencer (≤ ${DIAS_ALERTA_CALIBRACION} días)`);
  }

  calibracionAlerta.textContent = `⚠ ${partes.join(" · ")}`;
  calibracionAlerta.classList.remove("hidden");
  calibracionAlerta.classList.toggle("alert-danger", vencidos.length > 0);
}

function renderEquipos(equipos) {
  renderAlertaCalibracion(equipos);

  const ordenados = ordenarEquipos(equipos);

  if (ordenados.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="empty-state">No hay equipos registrados con esos filtros.</td></tr>`;
    return;
  }

  tbody.innerHTML = ordenados
    .map((eq) => {
      const badgeClass = eq.estado_disponibilidad === "asignado" ? "badge-asignado" : "badge-disponible";
      const badgeText = eq.estado_disponibilidad === "asignado" ? "Asignado" : "Disponible";
      const asignadoA = eq.asignacion_actual
        ? `${escapeHtml(eq.asignacion_actual.ingeniero_nombre)}${eq.asignacion_actual.empresa_destino ? ` (${escapeHtml(eq.asignacion_actual.empresa_destino)})` : ""}`
        : "—";

      const calibClase =
        estadoCalibracion(eq.fecha_proxima_calibracion) === "vencida"
          ? "fecha-vencida"
          : estadoCalibracion(eq.fecha_proxima_calibracion) === "por-vencer"
            ? "fecha-por-vencer"
            : "";

      const accion =
        eq.estado_disponibilidad === "asignado"
          ? `<button class="btn btn-sm btn-secondary" data-action="devolver" data-id="${eq.id}" data-codigo="${eq.codigo_empresa}">Devolver</button>`
          : `<button class="btn btn-sm btn-primary" data-action="asignar" data-id="${eq.id}" data-codigo="${eq.codigo_empresa}">Asignar</button>`;

      return `
        <tr>
          <td>${escapeHtml(eq.codigo_empresa)}</td>
          <td>${escapeHtml(eq.tipo_instrumento)}</td>
          <td>${escapeHtml(eq.numero_serial)}</td>
          <td>${eq.rango_medida ? escapeHtml(eq.rango_medida) : "—"}</td>
          <td class="${calibClase}">${formatDate(eq.fecha_proxima_calibracion)}</td>
          <td><span class="badge ${badgeClass}">${badgeText}</span></td>
          <td>${asignadoA}</td>
          <td>
            ${accion}
            <button class="btn btn-sm btn-ghost" data-action="editar" data-id="${eq.id}">Editar</button>
            <button class="btn btn-sm btn-ghost" data-action="historial" data-id="${eq.id}" data-codigo="${eq.codigo_empresa}">Historial</button>
            <button class="btn btn-sm btn-danger" data-action="eliminar" data-id="${eq.id}">Eliminar</button>
          </td>
        </tr>
      `;
    })
    .join("");
}

async function cargarEquipos() {
  try {
    equiposActuales = await api.listarEquipos({
      codigo: filtroCodigo.value.trim(),
      tipo_instrumento: filtroTipo.value.trim(),
      estado: filtroEstado.value,
    });
    renderEquipos(equiposActuales);
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="8" class="empty-state">Error al cargar equipos: ${err.message}</td></tr>`;
    toast(`No se pudo cargar el inventario: ${err.message}`, "error");
  }
}

tbody.addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const { action, id, codigo } = btn.dataset;

  if (action === "asignar") {
    equipoParaAsignar = id;
    assignModalCodigo.textContent = `(${codigo})`;
    document.getElementById("fecha_asignacion").value = new Date().toISOString().slice(0, 10);
    assignError.classList.add("hidden");
    await poblarSelectIngenieros();
    assignModal.classList.remove("hidden");
  } else if (action === "editar") {
    const eq = equiposActuales.find((e) => e.id === id);
    if (eq) entrarModoEdicion(eq);
  } else if (action === "devolver") {
    if (!confirm("¿Confirmar devolución de este equipo a bodega?")) return;
    try {
      await withLoading(btn, () => api.devolverEquipo(id));
      toast(`Equipo "${codigo}" devuelto a bodega.`);
      cargarEquipos();
    } catch (err) {
      toast(`Error al devolver: ${err.message}`, "error");
    }
  } else if (action === "eliminar") {
    if (!confirm("¿Eliminar este equipo del inventario? Esta acción no se puede deshacer.")) return;
    try {
      await withLoading(btn, () => api.eliminarEquipo(id));
      toast("Equipo eliminado del inventario.");
      cargarEquipos();
    } catch (err) {
      toast(`Error al eliminar: ${err.message}`, "error");
    }
  } else if (action === "historial") {
    await abrirHistorial(id, codigo);
  }
});

// --- Historial de préstamos ---

async function abrirHistorial(equipoId, codigo) {
  historyModalCodigo.textContent = `(${codigo})`;
  historyTbody.innerHTML = `<tr><td colspan="5" class="empty-state">Cargando...</td></tr>`;
  historyModal.classList.remove("hidden");

  try {
    const historial = await api.historialEquipo(equipoId);
    renderHistorial(historial);
  } catch (err) {
    historyTbody.innerHTML = `<tr><td colspan="5" class="empty-state">Error al cargar historial: ${err.message}</td></tr>`;
  }
}

function renderHistorial(historial) {
  if (historial.length === 0) {
    historyTbody.innerHTML = `<tr><td colspan="5" class="empty-state">Este equipo no tiene préstamos registrados.</td></tr>`;
    return;
  }

  historyTbody.innerHTML = historial
    .map((a) => {
      const enCurso = !a.fecha_devolucion;
      const badgeClass = enCurso ? "badge-asignado" : "badge-disponible";
      const badgeText = enCurso ? "En curso" : "Devuelto";
      return `
        <tr>
          <td>${escapeHtml(a.ingeniero_nombre)}</td>
          <td>${a.empresa_destino ? escapeHtml(a.empresa_destino) : "—"}</td>
          <td>${formatDate(a.fecha_asignacion)}</td>
          <td>${formatDate(a.fecha_devolucion)}</td>
          <td><span class="badge ${badgeClass}">${badgeText}</span></td>
        </tr>
      `;
    })
    .join("");
}

historyCloseBtn.addEventListener("click", () => {
  historyModal.classList.add("hidden");
});

// --- Exportar a Excel ---

exportEquiposBtn.addEventListener("click", async () => {
  try {
    await withLoading(exportEquiposBtn, () => api.descargarEquipos());
    toast("Inventario exportado a Excel.");
  } catch (err) {
    toast(`Error al exportar: ${err.message}`, "error");
  }
});

exportAsignacionesBtn.addEventListener("click", async () => {
  try {
    await withLoading(exportAsignacionesBtn, () => api.descargarAsignaciones());
    toast("Historial exportado a Excel.");
  } catch (err) {
    toast(`Error al exportar: ${err.message}`, "error");
  }
});

// --- Modal de asignación ---

async function poblarSelectIngenieros() {
  ingenieroSelect.innerHTML = `<option value="">Selecciona un ingeniero...</option>`;
  try {
    const ingenieros = await api.listarIngenieros(true);
    ingenieros.forEach((ing) => {
      const opt = document.createElement("option");
      opt.value = ing.id;
      opt.textContent = ing.nombre;
      ingenieroSelect.appendChild(opt);
    });
  } catch (err) {
    assignError.textContent = `No se pudo cargar la lista de ingenieros: ${err.message}`;
    assignError.classList.remove("hidden");
  }
}

assignCancelBtn.addEventListener("click", () => {
  assignModal.classList.add("hidden");
  assignForm.reset();
});

assignForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  assignError.classList.add("hidden");

  const payload = {
    ingeniero_id: ingenieroSelect.value,
    empresa_destino: document.getElementById("empresa_destino").value.trim() || null,
    fecha_asignacion: document.getElementById("fecha_asignacion").value,
  };

  const submitBtn = assignForm.querySelector('button[type="submit"]');
  try {
    await withLoading(submitBtn, () => api.asignarEquipo(equipoParaAsignar, payload));
    assignModal.classList.add("hidden");
    assignForm.reset();
    toast("Equipo asignado correctamente.");
    cargarEquipos();
  } catch (err) {
    assignError.textContent = err.message;
    assignError.classList.remove("hidden");
  }
});

// --- Gestión de ingenieros ---

toggleIngFormBtn.addEventListener("click", () => {
  ingenieroForm.classList.toggle("hidden");
});

cancelIngFormBtn.addEventListener("click", () => {
  ingenieroForm.reset();
  ingenieroForm.classList.add("hidden");
  ingenieroFormError.classList.add("hidden");
});

ingenieroForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  ingenieroFormError.classList.add("hidden");

  const nombre = document.getElementById("ingeniero_nombre").value.trim();

  const submitBtn = ingenieroForm.querySelector('button[type="submit"]');
  try {
    await withLoading(submitBtn, () => api.crearIngeniero(nombre));
    ingenieroForm.reset();
    ingenieroForm.classList.add("hidden");
    toast(`Ingeniero "${nombre}" agregado.`);
    cargarIngenieros();
  } catch (err) {
    ingenieroFormError.textContent = err.message;
    ingenieroFormError.classList.remove("hidden");
  }
});

function renderIngenieros(ingenieros) {
  if (ingenieros.length === 0) {
    ingenierosTbody.innerHTML = `<tr><td colspan="3" class="empty-state">No hay ingenieros registrados.</td></tr>`;
    return;
  }

  ingenierosTbody.innerHTML = ingenieros
    .map((ing) => {
      const badgeClass = ing.activo ? "badge-disponible" : "badge-asignado";
      const badgeText = ing.activo ? "Activo" : "Inactivo";
      const accionEstado = ing.activo
        ? `<button class="btn btn-sm btn-danger" data-action="desactivar" data-id="${ing.id}">Desactivar</button>`
        : `<button class="btn btn-sm btn-secondary" data-action="activar" data-id="${ing.id}">Activar</button>`;
      const nombreAttr = escapeHtml(ing.nombre).replace(/"/g, "&quot;");

      return `
        <tr>
          <td>${escapeHtml(ing.nombre)}</td>
          <td><span class="badge ${badgeClass}">${badgeText}</span></td>
          <td>
            ${accionEstado}
            <button class="btn btn-sm btn-ghost" data-action="editar" data-id="${ing.id}" data-nombre="${nombreAttr}">Editar</button>
            <button class="btn btn-sm btn-danger" data-action="eliminar" data-id="${ing.id}" data-nombre="${nombreAttr}">Eliminar</button>
          </td>
        </tr>
      `;
    })
    .join("");
}

async function cargarIngenieros() {
  try {
    const ingenieros = await api.listarIngenieros();
    renderIngenieros(ingenieros);
  } catch (err) {
    ingenierosTbody.innerHTML = `<tr><td colspan="3" class="empty-state">Error al cargar ingenieros: ${err.message}</td></tr>`;
  }
}

ingenierosTbody.addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const { action, id, nombre } = btn.dataset;

  if (action === "editar") {
    const nuevoNombre = prompt("Nuevo nombre del ingeniero:", nombre);
    if (nuevoNombre === null) return; // cancelado
    const nombreLimpio = nuevoNombre.trim();
    if (!nombreLimpio || nombreLimpio === nombre) return;

    try {
      await withLoading(btn, () => api.editarIngeniero(id, nombreLimpio));
      toast("Ingeniero actualizado.");
      cargarIngenieros();
    } catch (err) {
      toast(`Error al editar: ${err.message}`, "error");
    }
    return;
  }

  if (action === "eliminar") {
    if (!confirm(`¿Eliminar al ingeniero "${nombre}"? Esta acción no se puede deshacer.`)) return;
    try {
      await withLoading(btn, () => api.eliminarIngeniero(id));
      toast("Ingeniero eliminado.");
      cargarIngenieros();
    } catch (err) {
      toast(`Error al eliminar: ${err.message}`, "error");
    }
    return;
  }

  try {
    if (action === "desactivar") {
      await withLoading(btn, () => api.desactivarIngeniero(id));
      toast("Ingeniero desactivado.");
    } else if (action === "activar") {
      await withLoading(btn, () => api.activarIngeniero(id));
      toast("Ingeniero activado.");
    }
    cargarIngenieros();
  } catch (err) {
    toast(`Error: ${err.message}`, "error");
  }
});

// --- Inicio ---
cargarEquipos();
cargarIngenieros();
