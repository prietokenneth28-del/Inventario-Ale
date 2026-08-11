import uuid
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db

router = APIRouter(prefix="/equipos", tags=["equipos"])


def _asignacion_info(asignacion: models.Asignacion) -> schemas.AsignacionInfo:
    return schemas.AsignacionInfo(
        id=asignacion.id,
        ingeniero_id=asignacion.ingeniero_id,
        ingeniero_nombre=asignacion.ingeniero.nombre,
        empresa_destino=asignacion.empresa_destino,
        fecha_asignacion=asignacion.fecha_asignacion,
        fecha_devolucion=asignacion.fecha_devolucion,
    )


def _to_schema(equipo: models.Equipo) -> schemas.Equipo:
    actual = next(
        (a for a in equipo.asignaciones if a.fecha_devolucion is None), None
    )
    data = schemas.Equipo.model_validate(equipo)
    if actual:
        data.asignacion_actual = _asignacion_info(actual)
    return data


@router.get("", response_model=list[schemas.Equipo])
def listar_equipos(
    codigo: Optional[str] = None,
    tipo_instrumento: Optional[str] = None,
    estado: Optional[models.EstadoDisponibilidad] = None,
    db: Session = Depends(get_db),
):
    query = db.query(models.Equipo)
    if codigo:
        query = query.filter(
            or_(
                models.Equipo.codigo_empresa.ilike(f"%{codigo}%"),
                models.Equipo.numero_serial.ilike(f"%{codigo}%"),
            )
        )
    if tipo_instrumento:
        query = query.filter(models.Equipo.tipo_instrumento.ilike(f"%{tipo_instrumento}%"))
    if estado:
        query = query.filter(models.Equipo.estado_disponibilidad == estado)

    equipos = query.order_by(models.Equipo.codigo_empresa).all()
    return [_to_schema(e) for e in equipos]


@router.get("/{equipo_id}", response_model=schemas.Equipo)
def obtener_equipo(equipo_id: uuid.UUID, db: Session = Depends(get_db)):
    equipo = db.get(models.Equipo, equipo_id)
    if not equipo:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")
    return _to_schema(equipo)


@router.post("", response_model=schemas.Equipo, status_code=201)
def crear_equipo(payload: schemas.EquipoCreate, db: Session = Depends(get_db)):
    existente = (
        db.query(models.Equipo)
        .filter(models.Equipo.codigo_empresa == payload.codigo_empresa)
        .first()
    )
    if existente:
        raise HTTPException(
            status_code=409, detail="Ya existe un equipo con ese código interno"
        )

    equipo = models.Equipo(**payload.model_dump())
    db.add(equipo)
    db.commit()
    db.refresh(equipo)
    return _to_schema(equipo)


@router.put("/{equipo_id}", response_model=schemas.Equipo)
def actualizar_equipo(
    equipo_id: uuid.UUID, payload: schemas.EquipoUpdate, db: Session = Depends(get_db)
):
    equipo = db.get(models.Equipo, equipo_id)
    if not equipo:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")

    datos = payload.model_dump(exclude_unset=True)
    nuevo_codigo = datos.get("codigo_empresa")
    if nuevo_codigo and nuevo_codigo != equipo.codigo_empresa:
        existente = (
            db.query(models.Equipo)
            .filter(models.Equipo.codigo_empresa == nuevo_codigo, models.Equipo.id != equipo_id)
            .first()
        )
        if existente:
            raise HTTPException(
                status_code=409, detail="Ya existe otro equipo con ese código interno"
            )

    for field, value in datos.items():
        setattr(equipo, field, value)

    db.commit()
    db.refresh(equipo)
    return _to_schema(equipo)


@router.delete("/{equipo_id}", status_code=204)
def eliminar_equipo(equipo_id: uuid.UUID, db: Session = Depends(get_db)):
    equipo = db.get(models.Equipo, equipo_id)
    if not equipo:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")
    db.delete(equipo)
    db.commit()
