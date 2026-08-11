import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db

router = APIRouter(prefix="/ingenieros", tags=["ingenieros"])


@router.get("", response_model=list[schemas.Ingeniero])
def listar_ingenieros(solo_activos: bool = False, db: Session = Depends(get_db)):
    query = db.query(models.Ingeniero)
    if solo_activos:
        query = query.filter(models.Ingeniero.activo.is_(True))
    return query.order_by(models.Ingeniero.nombre).all()


@router.post("", response_model=schemas.Ingeniero, status_code=201)
def crear_ingeniero(payload: schemas.IngenieroCreate, db: Session = Depends(get_db)):
    existente = (
        db.query(models.Ingeniero)
        .filter(models.Ingeniero.nombre == payload.nombre)
        .first()
    )
    if existente:
        raise HTTPException(status_code=409, detail="Ya existe un ingeniero con ese nombre")

    ingeniero = models.Ingeniero(nombre=payload.nombre)
    db.add(ingeniero)
    db.commit()
    db.refresh(ingeniero)
    return ingeniero


@router.put("/{ingeniero_id}", response_model=schemas.Ingeniero)
def editar_ingeniero(
    ingeniero_id: uuid.UUID, payload: schemas.IngenieroUpdate, db: Session = Depends(get_db)
):
    ingeniero = db.get(models.Ingeniero, ingeniero_id)
    if not ingeniero:
        raise HTTPException(status_code=404, detail="Ingeniero no encontrado")

    existente = (
        db.query(models.Ingeniero)
        .filter(models.Ingeniero.nombre == payload.nombre, models.Ingeniero.id != ingeniero_id)
        .first()
    )
    if existente:
        raise HTTPException(status_code=409, detail="Ya existe un ingeniero con ese nombre")

    ingeniero.nombre = payload.nombre
    db.commit()
    db.refresh(ingeniero)
    return ingeniero


@router.delete("/{ingeniero_id}", status_code=204)
def eliminar_ingeniero(ingeniero_id: uuid.UUID, db: Session = Depends(get_db)):
    ingeniero = db.get(models.Ingeniero, ingeniero_id)
    if not ingeniero:
        raise HTTPException(status_code=404, detail="Ingeniero no encontrado")

    tiene_historial = (
        db.query(models.Asignacion)
        .filter(models.Asignacion.ingeniero_id == ingeniero_id)
        .first()
        is not None
    )
    if tiene_historial:
        raise HTTPException(
            status_code=409,
            detail=(
                "No se puede eliminar: este ingeniero tiene préstamos registrados. "
                "Desactívalo en su lugar para conservar el historial."
            ),
        )

    db.delete(ingeniero)
    db.commit()


@router.put("/{ingeniero_id}/desactivar", response_model=schemas.Ingeniero)
def desactivar_ingeniero(ingeniero_id: uuid.UUID, db: Session = Depends(get_db)):
    ingeniero = db.get(models.Ingeniero, ingeniero_id)
    if not ingeniero:
        raise HTTPException(status_code=404, detail="Ingeniero no encontrado")
    ingeniero.activo = False
    db.commit()
    db.refresh(ingeniero)
    return ingeniero


@router.put("/{ingeniero_id}/activar", response_model=schemas.Ingeniero)
def activar_ingeniero(ingeniero_id: uuid.UUID, db: Session = Depends(get_db)):
    ingeniero = db.get(models.Ingeniero, ingeniero_id)
    if not ingeniero:
        raise HTTPException(status_code=404, detail="Ingeniero no encontrado")
    ingeniero.activo = True
    db.commit()
    db.refresh(ingeniero)
    return ingeniero
