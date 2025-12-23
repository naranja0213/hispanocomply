from fastapi import APIRouter, Header, HTTPException, Request

from app.core.config import settings
from app.services.stripe_service import create_checkout_session, verify_webhook_signature

router = APIRouter()


@router.post("/checkout")
async def checkout(email: str):
    session = create_checkout_session(user_email=email, price_id=settings.STRIPE_PRICE_BASIC)
    return {"checkout_url": session.url}


@router.post("/webhook")
async def webhook(request: Request, stripe_signature: str = Header(default="")):
    payload = await request.body()
    ok = verify_webhook_signature(payload, stripe_signature, settings.STRIPE_WEBHOOK_SECRET)
    if not ok:
        raise HTTPException(status_code=400, detail="Invalid signature")

    # TODO: parse event + update subscription status
    return {"received": True}
