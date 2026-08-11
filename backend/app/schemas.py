import uuid
from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict

from .models import EstadoDisponibilidad


class EquipoBase(BaseModel):
    codigo_empresa: str
    numero_serial: str
    tipo_instrumento: str
    rango_medida: Optional[str] = None
    fecha_ultima_calibracion: Optional[date] = None
    fecha_proxima_calibracion: Optional[date] = None


class EquipoCreate(EquipoBase):
    pass


class EquipoUpdate(BaseModel):
    codigo_empresa: Optional[str] = None
    numero_serial: Optional[str] = None
    tipo_instrumento: Optional[str] = None
    rango_medida: Optional[str] = None
    fecha_ultima_calibracion: Optional[date] = None
    fecha_proxima_calibracion: Optional[date] = None


class IngenieroBase(BaseModel):
    nombre: str


class IngenieroCreate(IngenieroBase):
    pass


class IngenieroUpdate(BaseModel):
    nombre: str


class Ingeniero(IngenieroBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    activo: bool


class AsignacionInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    ingeniero_id: uuid.UUID
    ingeniero_nombre: str
    empresa_destino: Optional[str] = None
    fecha_asignacion: date
    fecha_devolucion: Optional[date] = None


class Equipo(EquipoBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    estado_disponibilidad: EstadoDisponibilidad
    creado_en: datetime
    asignacion_actual: Optional[AsignacionInfo] = None


class AsignacionCreate(BaseModel):
    ingeniero_id: uuid.UUID
    empresa_destino: Optional[str] = None
    fecha_asignacion: date


class Asignacion(AsignacionInfo):
    equipo_id: uuid.UUID
