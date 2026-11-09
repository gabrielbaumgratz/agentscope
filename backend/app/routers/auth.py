from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..db import get_db
from ..deps import current_user
from ..models import User
from ..ratelimit import login_limiter
from ..schemas import LoginIn, RegisterIn, TokenOut, UserOut
from ..security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/v1", tags=["auth"])
_DUMMY_HASH = hash_password("dummy-password-for-timing")


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def _throttle_ip(request: Request, bucket: str) -> None:
    """Per-IP ceiling across ALL emails: stops credential stuffing and sign-up floods."""
    if not login_limiter.allow(f"{bucket}:{_client_ip(request)}", get_settings().ip_attempts_per_minute):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many attempts, try later")


@router.post("/auth/register", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
def register(body: RegisterIn, request: Request, db: Session = Depends(get_db)):
    _throttle_ip(request, "register")
    if not get_settings().allow_registration:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Registration is disabled")
    if db.scalar(select(User).where(User.email == body.email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Email already registered")
    user = User(email=body.email, name=body.name, password_hash=hash_password(body.password))
    db.add(user)
    db.commit()
    return TokenOut(access_token=create_access_token(user.id))


@router.post("/auth/login", response_model=TokenOut)
def login(body: LoginIn, request: Request, db: Session = Depends(get_db)):
    _throttle_ip(request, "login")
    ip = _client_ip(request)
    limit = get_settings().login_attempts_per_minute
    if not login_limiter.allow(f"{ip}:{body.email.lower()}", limit):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many attempts, try later")
    user = db.scalar(select(User).where(User.email == body.email.strip().lower()))
    # constant-ish time: always run one scrypt verification
    ok = verify_password(body.password, user.password_hash if user else _DUMMY_HASH)
    if not user or not ok:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")
    return TokenOut(access_token=create_access_token(user.id))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(current_user)):
    return user
