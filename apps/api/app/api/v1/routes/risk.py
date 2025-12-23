from fastapi import APIRouter, Depends, Header
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.assessment import Assessment
from app.schemas.assessment import AssessmentIn, AssessmentOut
from app.services.risk_engine import compute_risk

router = APIRouter(prefix="/risk", tags=["risk"])


def _get_user_id(x_user_id: str | None) -> str:
    return x_user_id or "anon-demo"


@router.post("/assess", response_model=AssessmentOut)
def assess(
    payload: AssessmentIn,
    db: Session = Depends(get_db),
    x_user_id: str | None = Header(default=None, alias="X-User-Id"),
):
    user_id = _get_user_id(x_user_id)

    result = compute_risk(
        industry=payload.industry,
        revenue_range=payload.revenue_range,
        employees=payload.employees,
        has_pos=payload.has_pos,
    )

    row = Assessment(
        user_id=user_id,
        industry=payload.industry,
        province=payload.province,
        revenue_range=payload.revenue_range,
        employees=payload.employees,
        has_pos=payload.has_pos,
        risk_score=result.score,
        risk_level=result.level,
        findings=result.findings,
    )

    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.get("/history", response_model=list[AssessmentOut])
def history(
    db: Session = Depends(get_db),
    x_user_id: str | None = Header(default=None, alias="X-User-Id"),
):
    user_id = _get_user_id(x_user_id)

    rows = (
        db.query(Assessment)
        .filter(Assessment.user_id == user_id)
        .order_by(Assessment.created_at.desc())
        .limit(50)
        .all()
    )
    return rows
