# Especificación de Requisitos: Sistema de Gestión de Inventario de Equipos

## 1. Descripción General del Sistema
Aplicación web diseñada para gestionar el inventario, estado y asignación de instrumentos de medición (telurómetros, pinzas, etc.). El sistema permite registrar nuevos equipos, consultar su disponibilidad en tiempo real y rastrear quién los tiene asignados, evitando búsquedas manuales en bodega.

## 2. Stack Tecnológico
* **Frontend:** HTML, JavaScript (Vainilla o Framework a definir)
* **Backend:** Python
* **Base de Datos:** PostgreSQL

## 3. Módulos y Funcionalidades Principales

### 3.1. Módulo de Registro de Equipos
* Interfaz para la creación manual de nuevos instrumentos.
* No se requiere generación automática de códigos (el usuario validará la base de datos y asignará el consecutivo, ej. 01, 02).
* Campos mínimos requeridos en la creación:
  * Código interno de la empresa (Ej: TEL-01).
  * Número serial del fabricante.
  * Rango de medida.
  * Fechas de calibración (Última calibración / Próxima calibración).

### 3.2. Módulo de Inventario y Búsqueda
* Vista general (tabla/lista) con todos los instrumentos registrados.
* Filtros de búsqueda (por código, tipo de instrumento, estado).
* Visualización rápida del estado actual de cada equipo.

### 3.3. Módulo de Asignación y Disponibilidad
* Control de estado en tiempo real.
* **Estados posibles:** 
  * Disponible (en bodega).
  * Asignado / En uso (en inspección).
* Si está asignado, el sistema debe mostrar:
  * A qué ingeniero está asignado.
  * A qué empresa o proyecto/inspección fue enviado.

### 3.4. Módulo de Certificados (Fase 2 - Por definir)
* Funcionalidad futura para gestionar o generar la documentación y certificados asociados a cada instrumento.

---

## 4. Estructura Propuesta para Base de Datos (PostgreSQL)

### Tabla: `equipos`
* `id` (PK, UUID o Serial)
* `codigo_empresa` (String, Unique)
* `numero_serial` (String)
* `tipo_instrumento` (String)
* `rango_medida` (String)
* `fecha_ultima_calibracion` (Date)
* `fecha_proxima_calibracion` (Date)
* `estado_disponibilidad` (Boolean o Enum: Disponible, Asignado)

### Tabla: `asignaciones` (Para rastrear quién lo tiene)
* `id` (PK)
* `equipo_id` (FK -> equipos.id)
* `ingeniero_asignado` (String / FK a tabla de usuarios)
* `empresa_destino` (String)
* `fecha_asignacion` (Date)