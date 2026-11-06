from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db, utcnow
from ..deps import Access, current_user, editor, owner_only, viewer
from ..models import ApiKey, Membership, ModelPrice, Project, User
from ..schemas import (
    ApiKeyCreated,
    ApiKeyIn,
    ApiKeyOut,
    MemberIn,
    MemberOut,
    ProjectIn,
    ProjectOut,
)
from ..security import generate_api_key
from ..services.pricing import DEFAULT_PRICES

router = APIRouter(prefix="/v1/projects", tags=["projects"])


@router.get("", response_model=list[ProjectOut])
def list_projects(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.execute(
        select(Project, Membership.role)
        .join(Membership, Membership.project_id == Project.id)
        .where(Membership.user_id == user.id)
        .order_by(Project.created_at)
    ).all()
    return [ProjectOut(id=p.id, name=p.name, created_at=p.created_at, role=r) for p, r in rows]


@router.post("", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(body: ProjectIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    project = Project(name=body.name.strip())
    db.add(project)
    db.flush()
    db.add(Membership(user_id=user.id, project_id=project.id, role="owner"))
    db.commit()
    return ProjectOut(id=project.id, name=project.name, created_at=project.created_at, role="owner")


@router.get("/{project_id}", response_model=ProjectOut)
def get_project(acc: Access = Depends(viewer), db: Session = Depends(get_db)):
    p = db.get(Project, acc.project_id)
    return ProjectOut(id=p.id, name=p.name, created_at=p.created_at, role=acc.role)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(acc: Access = Depends(owner_only), db: Session = Depends(get_db)):
    from ..models import Issue, Span, Trace

    for model in (Issue, Span):  # no FK cascade on project_id for these in SQLite bulk deletes
        db.query(model).filter(model.project_id == acc.project_id).delete()
    db.query(Trace).filter(Trace.project_id == acc.project_id).delete()
    db.delete(db.get(Project, acc.project_id))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---- members ---------------------------------------------------------------
@router.get("/{project_id}/members", response_model=list[MemberOut])
def list_members(acc: Access = Depends(owner_only), db: Session = Depends(get_db)):
    rows = db.execute(
        select(User, Membership.role)
        .join(Membership, Membership.user_id == User.id)
        .where(Membership.project_id == acc.project_id)
    ).all()
    return [MemberOut(user_id=u.id, email=u.email, name=u.name, role=r) for u, r in rows]


@router.post("/{project_id}/members", response_model=MemberOut, status_code=201)
def add_member(body: MemberIn, acc: Access = Depends(owner_only), db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == body.email.strip().lower()))
    if user is None:
        raise HTTPException(404, "No user with that email")
    m = db.scalar(
        select(Membership).where(
            Membership.user_id == user.id, Membership.project_id == acc.project_id
        )
    )
    if m:
        m.role = body.role
    else:
        db.add(Membership(user_id=user.id, project_id=acc.project_id, role=body.role))
    db.commit()
    return MemberOut(user_id=user.id, email=user.email, name=user.name, role=body.role)


@router.delete("/{project_id}/members/{user_id}", status_code=204)
def remove_member(user_id: int, acc: Access = Depends(owner_only), db: Session = Depends(get_db)):
    m = db.scalar(
        select(Membership).where(
            Membership.user_id == user_id, Membership.project_id == acc.project_id
        )
    )
    if m is None:
        raise HTTPException(404, "Member not found")
    if m.role == "owner":
        owners = db.query(Membership).filter_by(project_id=acc.project_id, role="owner").count()
        if owners <= 1:
            raise HTTPException(409, "Cannot remove the last owner")
    db.delete(m)
    db.commit()
    return Response(status_code=204)


# ---- api keys --------------------------------------------------------------
@router.get("/{project_id}/api-keys", response_model=list[ApiKeyOut])
def list_keys(acc: Access = Depends(owner_only), db: Session = Depends(get_db)):
    return db.scalars(
        select(ApiKey).where(ApiKey.project_id == acc.project_id).order_by(ApiKey.created_at.desc())
    ).all()


@router.post("/{project_id}/api-keys", response_model=ApiKeyCreated, status_code=201)
def create_key(body: ApiKeyIn, acc: Access = Depends(owner_only), db: Session = Depends(get_db)):
    plaintext, prefix, digest = generate_api_key()
    key = ApiKey(
        project_id=acc.project_id, name=body.name, prefix=prefix, key_hash=digest,
        scopes=sorted(set(body.scopes)),
    )
    db.add(key)
    db.commit()
    return ApiKeyCreated(**ApiKeyOut.model_validate(key).model_dump(), key=plaintext)


@router.delete("/{project_id}/api-keys/{key_id}", status_code=204)
def revoke_key(key_id: int, acc: Access = Depends(owner_only), db: Session = Depends(get_db)):
    key = db.get(ApiKey, key_id)
    if key is None or key.project_id != acc.project_id:
        raise HTTPException(404, "API key not found")
    key.revoked_at = key.revoked_at or utcnow()
    db.commit()
    return Response(status_code=204)


# ---- pricing ---------------------------------------------------------------
class PriceIn(BaseModel):
    model: str
    input_per_mtok: float
    output_per_mtok: float


class PriceOut(PriceIn):
    source: str


@router.get("/{project_id}/prices", response_model=list[PriceOut])
def list_prices(acc: Access = Depends(viewer), db: Session = Depends(get_db)):
    custom = {
        p.model: PriceOut(model=p.model, input_per_mtok=p.input_per_mtok,
                          output_per_mtok=p.output_per_mtok, source="project")
        for p in db.scalars(select(ModelPrice).where(ModelPrice.project_id == acc.project_id))
    }
    defaults = {
        m: PriceOut(model=m, input_per_mtok=i, output_per_mtok=o, source="default")
        for m, (i, o) in DEFAULT_PRICES.items()
    }
    return sorted({**defaults, **custom}.values(), key=lambda p: p.model)


@router.put("/{project_id}/prices", response_model=PriceOut)
def upsert_price(body: PriceIn, acc: Access = Depends(editor), db: Session = Depends(get_db)):
    row = db.scalar(
        select(ModelPrice).where(
            ModelPrice.project_id == acc.project_id, ModelPrice.model == body.model
        )
    )
    if row is None:
        row = ModelPrice(project_id=acc.project_id, model=body.model)
        db.add(row)
    row.input_per_mtok, row.output_per_mtok = body.input_per_mtok, body.output_per_mtok
    db.commit()
    return PriceOut(**body.model_dump(), source="project")


_ = datetime  # keep import for type checkers
