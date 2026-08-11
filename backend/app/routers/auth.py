from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from .. import security

router = APIRouter(prefix="/auth", tags=["auth"])


class LoginRequest(BaseModel):
    username: str
    password: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest):
    if not security.authenticate(payload.username, payload.password):
        raise HTTPException(status_code=401, detail="Usuario o contraseña incorrectos")

    token = security.create_access_token(payload.username)
    return LoginResponse(access_token=token)
