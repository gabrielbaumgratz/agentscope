from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..config import get_settings
from ..db import get_db
from ..deps import ingest_key
from ..models import ApiKey
from ..schemas import IngestBatch, IngestResult
from ..services.ingest import ingest_batch

router = APIRouter(prefix="/v1", tags=["ingest"])


@router.post("/ingest", response_model=IngestResult, status_code=202)
def ingest(batch: IngestBatch, key: ApiKey = Depends(ingest_key), db: Session = Depends(get_db)):
    """Accept a batch of spans/trace metadata. Idempotent: re-sending a span updates it."""
    if len(batch.spans) > get_settings().max_batch_spans:
        raise HTTPException(413, f"Batch too large (max {get_settings().max_batch_spans} spans)")
    return ingest_batch(db, key.project_id, batch)
