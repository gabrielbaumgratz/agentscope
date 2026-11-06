"""Authentication + authorization dependencies.

Two kinds of principals:
  * Users (JWT)    -> authorized through their project Membership role.
  * API keys       -> bound to ONE project; authorized through scopes
                      (`ingest`, `read`, `admin`; admin implies read).
"""
from dataclasses import dataclass
from datetime import timedelta

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from .db import get_db, utcnow
from .models import ROLES, ApiKey, Membership, User
from .security import API_KEY_PREFIX, decode_access_token, hash_api_key


@dataclass
class Access:
    project_id: int
    role: str  # effective role: viewer | editor | owner
    user: User | None = None
    api_key: ApiKey | None = None


def _bearer(authorization: str | None, x_api_key: str | None) -> str | None:
    if x_api_key:
        return x_api_key.strip()
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return None


def unauthorized(detail: str = "Invalid or missing credentials") -> HTTPException:
    return HTTPException(
        status.HTTP_401_UNAUTHORIZED, detail, headers={"WWW-Authenticate": "Bearer"}
    )


def lookup_api_key(db: Session, token: str) -> ApiKey:
    key = db.scalar(select(ApiKey).where(ApiKey.key_hash == hash_api_key(token)))
    if key is None or key.revoked_at is not None:
        raise unauthorized("Invalid or revoked API key")
    now = utcnow()
    if key.last_used_at is None or now - key.last_used_at > timedelta(seconds=60):
        key.last_used_at = now
        db.commit()
    return key


def current_user(
    authorization: str | None = Header(default=None),
    x_api_key: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    token = _bearer(authorization, x_api_key)
    if not token or token.startswith(API_KEY_PREFIX):
        raise unauthorized()
    uid = decode_access_token(token)
    user = db.get(User, uid) if uid else None
    if user is None:
        raise unauthorized("Invalid or expired token")
    return user


def _has_scope(key: ApiKey, needed: str) -> bool:
    return needed in key.scopes or "admin" in key.scopes


def project_access(min_role: str = "viewer", api_key_ok: bool = True):
    """Dependency factory: resolves the caller's access to `project_id` (path param)."""
    need = ROLES.index(min_role)

    def dep(
        project_id: int,
        authorization: str | None = Header(default=None),
        x_api_key: str | None = Header(default=None),
        db: Session = Depends(get_db),
    ) -> Access:
        token = _bearer(authorization, x_api_key)
        if not token:
            raise unauthorized()
        if token.startswith(API_KEY_PREFIX):
            if not api_key_ok:
                raise HTTPException(status.HTTP_403_FORBIDDEN, "API keys cannot do this")
            key = lookup_api_key(db, token)
            if key.project_id != project_id:
                raise HTTPException(status.HTTP_403_FORBIDDEN, "API key not valid for project")
            role = "editor" if "admin" in key.scopes else "viewer" if "read" in key.scopes else None
            if role is None or ROLES.index(role) < need:
                raise HTTPException(status.HTTP_403_FORBIDDEN, "Insufficient API key scope")
            return Access(project_id, role, api_key=key)
        uid = decode_access_token(token)
        user = db.get(User, uid) if uid else None
        if user is None:
            raise unauthorized("Invalid or expired token")
        m = db.scalar(
            select(Membership).where(
                Membership.user_id == user.id, Membership.project_id == project_id
            )
        )
        if m is None:  # do not leak project existence
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Project not found")
        if ROLES.index(m.role) < need:
            raise HTTPException(status.HTTP_403_FORBIDDEN, f"Requires {min_role} role")
        return Access(project_id, m.role, user=user)

    return dep


def ingest_key(
    authorization: str | None = Header(default=None),
    x_api_key: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> ApiKey:
    token = _bearer(authorization, x_api_key)
    if not token or not token.startswith(API_KEY_PREFIX):
        raise unauthorized("An API key is required")
    key = lookup_api_key(db, token)
    if not _has_scope(key, "ingest"):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "API key lacks the 'ingest' scope")
    return key


viewer = project_access("viewer")
editor = project_access("editor")
owner_only = project_access("owner", api_key_ok=False)
