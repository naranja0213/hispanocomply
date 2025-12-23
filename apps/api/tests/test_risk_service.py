from app.services.risk_service import assess_risk
from app.schemas.risk import RiskInput


def test_assess_risk_green():
    inp = RiskInput(income_sources=2, monthly_income=1200, platform_dependency=1, declaration_habit=1)
    r = assess_risk(inp)
    assert r["overall"] == "green"


def test_assess_risk_orange():
    inp = RiskInput(income_sources=1, monthly_income=1500, platform_dependency=4, declaration_habit=4)
    r = assess_risk(inp)
    assert r["overall"] in ("orange", "red")
