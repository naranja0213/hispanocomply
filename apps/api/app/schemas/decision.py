from pydantic import BaseModel
from typing import Optional

class OnboardingChoice(BaseModel):
    choice: str  # one of: "considering", "autonomo", "sl"

class ShouldRegisterInput(BaseModel):
    monthly_income: float
    income_repeatable_months: Optional[int] = 1
    has_employees: Optional[bool] = False
    business_risk: Optional[int] = 1  # 1-5

class AutonomoVsSLInput(BaseModel):
    annual_income: float
    business_risk: int  # 1-5
    customer_type: str  # 'B2C' or 'B2B'
    growth_plan: bool

class DecisionResult(BaseModel):
    recommendation: str
    reason: str
    score: Optional[float] = None
