# Control-Ale — Inventario de Equipos

Sistema de gestión de inventario de instrumentos de medición (telurómetros, pinzas, etc.).

## Stack
- **Frontend:** HTML/JS Vanilla (`frontend/`)
- **Backend:** FastAPI (`backend/`), corriendo local con venv
- **Base de datos:** PostgreSQL gestionado por [Supabase](https://supabase.com)

## 1. Crear el proyecto en Supabase

1. Ve a [supabase.com](https://supabase.com) y crea una cuenta (puedes usar GitHub).
2. Clic en **New Project**.
   - Elige una organización (o crea una).
   - Nombre del proyecto: `control-ale` (o el que prefieras).
   - **Database Password**: genera una y guárdala — la necesitas para el connection string.
   - Región: la más cercana a ti.
3. Espera ~2 minutos a que se aprovisione el proyecto.
4. Ve a **Project Settings** (ícono de engranaje) → **Database**.
5. En **Connection string**, selecciona la pestaña **URI**.
   - Si tu conexión será desde una red con IP variable (caso normal en desarrollo), usa el modo **Session pooler** o **Transaction pooler**.
   - Copia la URL — se ve así: `postgresql://postgres.xxxxx:[YOUR-PASSWORD]@aws-0-xxxx.pooler.supabase.com:6543/postgres`
   - Reemplaza `[YOUR-PASSWORD]` con la contraseña que generaste en el paso 2.

## 2. Configurar el backend

```bash
cd backend
cp .env.example .env
```

Abre `backend/.env` y pega tu connection string real en `DATABASE_URL`.

Crear entorno virtual e instalar dependencias:

```bash
python -m venv .venv

# Windows:
.venv\Scripts\activate

# Instalar dependencias
pip install -r requirements.txt
```

Levantar el servidor:

```bash
uvicorn app.main:app --reload
```

- API: `http://localhost:8000`
- Documentación interactiva (Swagger): `http://localhost:8000/docs`

Las tablas (`equipos`, `asignaciones`) se crean automáticamente en tu base de Supabase la primera vez que arranca el backend.

### Autenticación

El sistema requiere iniciar sesión — toda la API (excepto `/auth/login` y `/health`) exige un token JWT válido. El usuario/contraseña son compartidos (un solo login para todo el equipo) y se configuran en `backend/.env`:

```
AUTH_USERNAME=...
AUTH_PASSWORD_HASH=...   # nunca la contraseña en texto plano
JWT_SECRET_KEY=...       # firma los tokens — generar con: python -c "import secrets; print(secrets.token_hex(32))"
JWT_EXPIRE_MINUTES=480   # duración de la sesión (8 horas por defecto)
```

Para generar `AUTH_PASSWORD_HASH` a partir de una contraseña nueva:

```bash
cd backend
.venv\Scripts\python.exe -c "from app.security import hash_password; print(hash_password('tu-contraseña-nueva'))"
```

Pega el resultado en `AUTH_PASSWORD_HASH`. Si cambias la contraseña, reinicia el backend.

## 3. Levantar el frontend

En otra terminal:

```bash
cd frontend
python -m http.server 8090
```

Abre `http://localhost:8090` en el navegador — te redirige automáticamente a `login.html` si no has iniciado sesión.

> El puerto puede variar según qué tengas corriendo en tu máquina (8080 y 8081 sueles tenerlos ocupados por Docker Desktop / EnterpriseDB del instalador de PostgreSQL). Si `8090` también está ocupado, prueba con otro.

> Si cambias el puerto o dominio del backend, actualiza `API_BASE_URL` en `frontend/js/config.js`.

## Estado actual del proyecto

- [x] Módulo de registro de equipos (formulario + API)
- [x] Módulo de inventario y búsqueda (tabla + filtros por código/serial, tipo, estado)
- [x] Módulo de asignación y disponibilidad (asignar / devolver equipo)
- [x] Tabla real de ingenieros (selector en vez de texto libre; activar/desactivar en vez de borrar, para no perder historial)
- [x] Historial de préstamos por equipo (quién lo tuvo, cuándo se asignó y cuándo se devolvió)
- [x] Exportar a Excel (inventario actual y/o historial completo de préstamos)
- [x] Autenticación (login compartido con JWT — toda la API queda protegida)
- [ ] Módulo de certificados (Fase 2 — pendiente de definir)
- [ ] Cuentas individuales por usuario / roles (por ahora es un solo login compartido)

## Estructura

```
backend/
  app/
    main.py          # App FastAPI + CORS + creación de tablas + rutas protegidas
    database.py       # Conexión SQLAlchemy hacia Supabase (lee .env)
    models.py         # Modelos: Equipo, Ingeniero, Asignacion
    schemas.py         # Esquemas Pydantic
    security.py         # Hash de contraseña (PBKDF2) + JWT
    routers/
      auth.py            # POST /auth/login (pública)
      equipos.py       # CRUD de equipos + filtros
      asignaciones.py   # Asignar / devolver equipo
      ingenieros.py      # CRUD de ingenieros (activar/desactivar)
      export.py           # Exportar inventario / historial a Excel (.xlsx)
  requirements.txt
  .env.example         # Plantilla — copiar a .env con tus credenciales reales

frontend/
  index.html
  login.html   # Pantalla de inicio de sesión
  css/styles.css
  js/
    config.js    # URL base de la API
    api.js       # Cliente fetch hacia el backend + manejo de token (localStorage)
    app.js       # Lógica de UI (tabla, formularios, modal)
```

## Notas técnicas
- El estado de disponibilidad del equipo se deriva de sus asignaciones activas (sin `fecha_devolucion`), no se maneja manualmente.
- Al asignar un equipo se marca automáticamente como `asignado`; al devolver, vuelve a `disponible` y se registra `fecha_devolucion` en el historial.
- Los ingenieros no se eliminan (para no romper el historial de asignaciones pasadas) — se desactivan, y solo los activos aparecen como opción al asignar un equipo.
- Al eliminar un equipo se elimina también su historial de asignaciones (cascade delete).
- La exportación a Excel (`/export/equipos`, `/export/asignaciones`) genera el archivo `.xlsx` completo cada vez que se pide — no aplica los filtros de la tabla en pantalla (todavía).
- CORS está abierto (`*`) para desarrollo — restringir en producción.
- `backend/.env` nunca se sube al repositorio (está en `.gitignore`) — cada quien usa sus propias credenciales de Supabase.
- El token JWT se guarda en `localStorage` del navegador (clave `control_ale_token`) y expira a las 8 horas (`JWT_EXPIRE_MINUTES`); pasado ese tiempo, la próxima petición a la API redirige automáticamente a `login.html`.
- La descarga de Excel usa `fetch` + blob (no un link directo) porque necesita enviar el token en el header `Authorization`, algo que una navegación normal del navegador no permite.
