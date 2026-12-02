import secrets

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

from app.auth_tokens import create_access_token, decode_access_token, role_for_username
from app.config import settings
from app.supabase_auth import is_supabase_auth_configured

router = APIRouter(prefix="/api/auth", tags=["auth"])
_bearer = HTTPBearer(auto_error=False)


class LoginIn(BaseModel):
    username: str
    password: str


class LoginOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str
    role: str = "admin"


class MeOut(BaseModel):
    username: str
    role: str = "admin"
    auth_provider: str = "legacy"


def _match_account(username: str, password: str) -> tuple[str, str] | None:
    """Return (canonical_username, role) when credentials match Admin or Crazy."""
    name = username.strip()
    if not name:
        return None
    if secrets.compare_digest(name, settings.dashboard_username) and secrets.compare_digest(
        password, settings.dashboard_password
    ):
        return settings.dashboard_username, "admin"
    if secrets.compare_digest(name, settings.billing_username) and secrets.compare_digest(
        password, settings.billing_password
    ):
        return settings.billing_username, "billing"
    return None


@router.post("/login", response_model=LoginOut)
async def login(payload: LoginIn) -> LoginOut:
    matched = _match_account(payload.username, payload.password)
    if not matched:
        raise HTTPException(status_code=401, detail="Invalid username or password")
    name, role = matched
    token = create_access_token(name, role=role)
    return LoginOut(access_token=token, username=name, role=role)


@router.get("/me", response_model=MeOut)
async def me(credentials: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> MeOut:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Login required")
    username = decode_access_token(credentials.credentials)
    role = role_for_username(username)
    provider = "supabase" if is_supabase_auth_configured() else "legacy"
    return MeOut(username=username, role=role, auth_provider=provider)
