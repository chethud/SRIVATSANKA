"""Monthly maintenance popup — controlled by the Crazy (billing) login."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth_tokens import role_for_username
from app.database import get_db
from app.services.app_settings import get_setting, set_setting

router = APIRouter(prefix="/api/maintenance", tags=["maintenance"])

ACTIVE_KEY = "monthly_maintenance_active"
AMOUNT_KEY = "monthly_maintenance_amount"
UPI_KEY = "monthly_maintenance_upi"
PAYEE_KEY = "monthly_maintenance_payee"

DEFAULT_AMOUNT = "4500.00"
DEFAULT_UPI = "tejasvijois@okaxis"
DEFAULT_PAYEE = "Tejasvi Jois"


class MaintenanceOut(BaseModel):
    active: bool
    amount: str
    upiId: str
    payeeName: str
    canManage: bool = False


class MaintenanceUpdateIn(BaseModel):
    active: bool | None = None
    amount: str | None = Field(default=None, max_length=32)
    upiId: str | None = Field(default=None, max_length=120)
    payeeName: str | None = Field(default=None, max_length=120)


def _username_from_request(request: Request) -> str:
    user = getattr(request.state, "user", None)
    if isinstance(user, str) and user.strip():
        return user.strip()
    if isinstance(user, dict):
        sub = user.get("sub")
        if sub:
            return str(sub).strip()
    raise HTTPException(status_code=401, detail="Login required")


async def _read_state(db: AsyncSession) -> tuple[bool, str, str, str]:
    active_raw = (await get_setting(db, ACTIVE_KEY) or "").strip().lower()
    active = active_raw in {"1", "true", "yes", "on", "active"}
    amount = (await get_setting(db, AMOUNT_KEY)) or DEFAULT_AMOUNT
    upi = (await get_setting(db, UPI_KEY)) or DEFAULT_UPI
    payee = (await get_setting(db, PAYEE_KEY)) or DEFAULT_PAYEE
    return active, amount, upi, payee


@router.get("", response_model=MaintenanceOut)
async def get_maintenance(request: Request, db: AsyncSession = Depends(get_db)) -> MaintenanceOut:
    username = _username_from_request(request)
    role = role_for_username(username)
    active, amount, upi, payee = await _read_state(db)
    return MaintenanceOut(
        active=active,
        amount=amount,
        upiId=upi,
        payeeName=payee,
        canManage=role == "billing",
    )


@router.patch("", response_model=MaintenanceOut)
async def update_maintenance(
    payload: MaintenanceUpdateIn,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> MaintenanceOut:
    username = _username_from_request(request)
    if role_for_username(username) != "billing":
        raise HTTPException(status_code=403, detail="Only the billing account can change maintenance popup")

    if payload.active is not None:
        await set_setting(db, ACTIVE_KEY, "1" if payload.active else "0")
    if payload.amount is not None and payload.amount.strip():
        cleaned = payload.amount.strip().replace(",", "")
        await set_setting(db, AMOUNT_KEY, cleaned)
    if payload.upiId is not None and payload.upiId.strip():
        await set_setting(db, UPI_KEY, payload.upiId.strip())
    if payload.payeeName is not None and payload.payeeName.strip():
        await set_setting(db, PAYEE_KEY, payload.payeeName.strip())

    active, amount, upi, payee = await _read_state(db)
    return MaintenanceOut(
        active=active,
        amount=amount,
        upiId=upi,
        payeeName=payee,
        canManage=True,
    )
