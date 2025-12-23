from __future__ import annotations

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session
import logging

from app.db.session import get_db
from app.models.assessment import Assessment
from app.schemas.assessment import AssessmentIn, AssessmentOut
from app.services.risk_engine import compute_risk

logger = logging.getLogger(__name__)

router = APIRouter(tags=["compliance"])


def _get_user_id(x_user_id: str | None) -> str:
    return x_user_id or "anon-demo"


@router.post("/assess", response_model=AssessmentOut)
def assess(
    payload: AssessmentIn,
    db: Session = Depends(get_db),
    x_user_id: str | None = Header(default=None, alias="X-User-Id"),
):
    try:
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
    except Exception as e:
        logger.error(f"Error in assess endpoint: {str(e)}", exc_info=True)
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to create assessment: {str(e)}")


@router.get("/assessments", response_model=list[AssessmentOut])
def list_assessments(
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
