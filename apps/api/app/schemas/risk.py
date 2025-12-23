from pydantic import BaseModel
from typing import Optional

class RiskInput(BaseModel):
    income_sources: int
    monthly_income: float
    platform_dependency: int  # 1-5
    declaration_habit: int  # 1-5 (1 good, 5 bad)

class RiskOutput(BaseModel):
    overall: str  # green/yellow/orange/red
    details: dict
    score: float
