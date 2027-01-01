"""Workshop tools (public). The dossier is read, computed on and forgotten."""
from fastapi import APIRouter, Request, Response

from app.schemas.meta_analysis import MetaResult
from app.schemas.workshop import Dossier
from app.services.meta_analysis import compute
from app.utils.rate_limit import limiter

router = APIRouter()


@router.post("/meta-analysis", response_model=MetaResult)
@limiter.limit("60/minute")
def meta_analysis(request: Request, response: Response, dossier: Dossier):
    """Combine the included studies and say why each other one is left out."""
    response.headers["Cache-Control"] = "no-store"
    return compute(dossier)
