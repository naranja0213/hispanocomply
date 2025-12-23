from __future__ import annotations

from datetime import datetime
from typing import List, Optional, Literal

from pydantic import BaseModel, Field


Severity = Literal["info", "low", "medium", "high"]
RiskLevel = Literal["green", "yellow", "orange", "red"]


class Finding(BaseModel):
    code: str
    title: str
    detail: str
    severity: Severity = "info"
    legal_ref: Optional[str] = None  # 法律参考，如 "Ley 35/2006", "RD 1514/2007" 等


class AssessmentIn(BaseModel):
    industry: str
    province: Optional[str] = None
    revenue_range: str  # "0-1000" | "1000-3000" | "3000-7000" | "7000+"
    employees: int = 0
    has_pos: bool = False


class AssessmentOut(BaseModel):
    id: int
    user_id: str
    industry: str
    province: Optional[str] = None
    revenue_range: str
    employees: int
    has_pos: bool

    risk_score: int
    risk_level: RiskLevel
    findings: List[Finding] = Field(default_factory=list)

    created_at: datetime

    class Config:
        from_attributes = True
