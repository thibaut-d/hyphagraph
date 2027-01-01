"""Workshop tools (public). The dossier is read, computed on and forgotten."""
from collections.abc import Callable

from fastapi import APIRouter, Request, Response
from fastapi.routing import APIRoute

from app.schemas.meta_analysis import MetaResult
from app.schemas.workshop import Dossier
from app.services.meta_analysis import compute
from app.utils.errors import AppException, ErrorCode
from app.utils.rate_limit import limiter

# Above any dossier within the limits of its format. The page refuses larger files too.
MAX_BODY_BYTES = 10_000_000


class LimitedBodyRoute(APIRoute):
    """Stops reading a body that is too large, whatever length it announces."""

    def get_route_handler(self) -> Callable:
        handler = super().get_route_handler()

        async def limited(request: Request) -> Response:
            body = bytearray()
            async for chunk in request.stream():
                body += chunk
                if len(body) > MAX_BODY_BYTES:
                    raise AppException(
                        status_code=413, error_code=ErrorCode.DOCUMENT_TOO_LARGE, message="This dossier is too large",
                    )

            async def receive() -> dict:
                return {"type": "http.request", "body": bytes(body), "more_body": False}

            return await handler(Request(request.scope, receive))

        return limited


router = APIRouter(route_class=LimitedBodyRoute)


@router.post("/meta-analysis", response_model=MetaResult)
@limiter.limit("60/minute")
def meta_analysis(request: Request, response: Response, dossier: Dossier):
    """Combine the included studies and say why each other one is left out."""
    response.headers["Cache-Control"] = "no-store"
    return compute(dossier)
