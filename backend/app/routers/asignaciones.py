import uuid
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from .equipos import _asignacion_info, _to_schema

router = APIRouter(prefix="/equipos/{equipo_id}/asignaciones", tags=["asignaciones"])


@router.post("", response_model=schemas.Asignacion, status_code=201)
def asignar_equipo(
    equipo_id: uuid.UUID, payload: schemas.AsignacionCreate, db: Session = Depends(get_db)
):
    equipo = db.get(models.Equipo, equipo_id)
    if not equipo:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")
    if equipo.estado_disponibilidad == models.EstadoDisponibilidad.asignado:
        raise HTTPException(status_code=409, detail="El equipo ya está asignado")

    ingeniero = db.get(models.Ingeniero, payload.ingeniero_id)
    if not ingeniero:
        raise HTTPException(status_code=404, detail="Ingeniero no encontrado")
    if not ingeniero.activo:
        raise HTTPException(status_code=409, detail="El ingeniero seleccionado está inactivo")

    asignacion = models.Asignacion(equipo_id=equipo_id, **payload.model_dump())
    equipo.estado_disponibilidad = models.EstadoDisponibilidad.asignado

    db.add(asignacion)
    db.commit()
    db.refresh(asignacion)
    return schemas.Asignacion(equipo_id=equipo_id, **_asignacion_info(asignacion).model_dump())


@router.post("/devolver", response_model=schemas.Equipo)
def devolver_equipo(equipo_id: uuid.UUID, db: Session = Depends(get_db)):
    equipo = db.get(models.Equipo, equipo_id)
    if not equipo:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")

    actual = next((a for a in equipo.asignaciones if a.fecha_devolucion is None), None)
    if not actual:
        raise HTTPException(status_code=409, detail="El equipo no está asignado actualmente")

    actual.fecha_devolucion = date.today()
    equipo.estado_disponibilidad = models.EstadoDisponibilidad.disponible

    db.commit()
    db.refresh(equipo)
    return _to_schema(equipo)


@router.get("", response_model=list[schemas.Asignacion])
def historial_asignaciones(equipo_id: uuid.UUID, db: Session = Depends(get_db)):
    equipo = db.get(models.Equipo, equipo_id)
    if not equipo:
        raise HTTPException(status_code=404, detail="Equipo no encontrado")
    return [
        schemas.Asignacion(equipo_id=equipo_id, **_asignacion_info(a).model_dump())
        for a in equipo.asignaciones
    ]
