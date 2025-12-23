from dataclasses import dataclass


@dataclass
class CheckoutSession:
    url: str


def create_checkout_session(user_email: str, price_id: str) -> CheckoutSession:
    # MVP stub: 先回一個假連結
    # 之後你接 Stripe 官方 SDK 生成 checkout session
    return CheckoutSession(url="https://example.com/stripe/checkout_stub?email=" + user_email)


def verify_webhook_signature(payload: bytes, sig_header: str, webhook_secret: str) -> bool:
    # MVP stub: 之後改成 stripe.Webhook.construct_event(...)
    return True
