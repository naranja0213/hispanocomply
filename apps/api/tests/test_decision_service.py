from app.services.decision_service import should_register, autonomo_vs_sl
from app.schemas.decision import ShouldRegisterInput, AutonomoVsSLInput


def test_should_register_wait():
    inp = ShouldRegisterInput(monthly_income=200, income_repeatable_months=1, business_risk=1)
    r = should_register(inp)
    assert r["recommendation"] == "wait"

def test_should_register_register():
    inp = ShouldRegisterInput(monthly_income=1500, income_repeatable_months=3, business_risk=2)
    r = should_register(inp)
    assert r["recommendation"] in ("register_autonomo", "consider_register")


def test_autonomo_vs_sl_consider():
    inp = AutonomoVsSLInput(annual_income=45000, business_risk=4, customer_type='B2B', growth_plan=True)
    r = autonomo_vs_sl(inp)
    assert r["recommendation"] == "consider_sl"
