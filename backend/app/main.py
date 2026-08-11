import os

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import models
from .database import engine
from .routers import equipos, asignaciones, ingenieros, export, auth
from .security import get_current_user

models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Control-Ale — Inventario de Equipos", version="0.1.0")

# En desarrollo, sin ALLOWED_ORIGINS definido, se permite cualquier origen.
# En producción, define ALLOWED_ORIGINS con la URL exacta del frontend
# (separadas por coma si hay más de una), ej:
#   ALLOWED_ORIGINS=https://control-ale-frontend.onrender.com
_allowed_origins_env = os.getenv("ALLOWED_ORIGINS")
allowed_origins = (
    [o.strip() for o in _allowed_origins_env.split(",")] if _allowed_origins_env else ["*"]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Rutas públicas (sin autenticación)
app.include_router(auth.router)


@app.get("/health")
def health():
    return {"status": "ok"}


# Rutas protegidas: requieren token JWT válido
_auth_dep = [Depends(get_current_user)]
app.include_router(equipos.router, dependencies=_auth_dep)
app.include_router(asignaciones.router, dependencies=_auth_dep)
app.include_router(ingenieros.router, dependencies=_auth_dep)
app.include_router(export.router, dependencies=_auth_dep)
