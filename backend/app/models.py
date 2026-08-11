import uuid
import enum

from sqlalchemy import Boolean, Column, String, Date, ForeignKey, Enum, DateTime, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from .database import Base


class EstadoDisponibilidad(str, enum.Enum):
    disponible = "disponible"
    asignado = "asignado"


class Equipo(Base):
    __tablename__ = "equipos"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    codigo_empresa = Column(String, unique=True, nullable=False, index=True)
    numero_serial = Column(String, nullable=False)
    tipo_instrumento = Column(String, nullable=False)
    rango_medida = Column(String, nullable=True)
    fecha_ultima_calibracion = Column(Date, nullable=True)
    fecha_proxima_calibracion = Column(Date, nullable=True)
    estado_disponibilidad = Column(
        Enum(EstadoDisponibilidad, name="estado_disponibilidad_enum"),
        nullable=False,
        default=EstadoDisponibilidad.disponible,
    )
    creado_en = Column(DateTime(timezone=True), server_default=func.now())

    asignaciones = relationship(
        "Asignacion",
        back_populates="equipo",
        order_by="desc(Asignacion.fecha_asignacion)",
        cascade="all, delete-orphan",
    )


class Ingeniero(Base):
    __tablename__ = "ingenieros"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    nombre = Column(String, unique=True, nullable=False, index=True)
    activo = Column(Boolean, nullable=False, default=True)
    creado_en = Column(DateTime(timezone=True), server_default=func.now())

    asignaciones = relationship("Asignacion", back_populates="ingeniero")


class Asignacion(Base):
    __tablename__ = "asignaciones"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    equipo_id = Column(UUID(as_uuid=True), ForeignKey("equipos.id"), nullable=False)
    ingeniero_id = Column(UUID(as_uuid=True), ForeignKey("ingenieros.id"), nullable=False)
    empresa_destino = Column(String, nullable=True)
    fecha_asignacion = Column(Date, nullable=False)
    fecha_devolucion = Column(Date, nullable=True)  # null = todavía asignado

    equipo = relationship("Equipo", back_populates="asignaciones")
    ingeniero = relationship("Ingeniero", back_populates="asignaciones")
