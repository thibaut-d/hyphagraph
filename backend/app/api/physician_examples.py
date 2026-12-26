"""Anonymous read-only examples, separate from account-private research graphs."""

from fastapi import APIRouter

from app.services.physician_examples import Example, physician_examples

router = APIRouter(tags=["physician"])


@router.get("/physician/examples")
def examples() -> list[Example]:
    return physician_examples()
