from fastapi import APIRouter
from app.schemas.decision import ShouldRegisterInput, AutonomoVsSLInput, DecisionResult
from app.services.decision_service import should_register, autonomo_vs_sl

router = APIRouter()

@router.post("/should-register", response_model=DecisionResult)
def post_should_register(payload: ShouldRegisterInput):
    r = should_register(payload)
    return {"recommendation": r["recommendation"], "reason": r["reason"], "score": r.get("score")}

@router.post("/autonomo-vs-sl", response_model=DecisionResult)
def post_autonomo_vs_sl(payload: AutonomoVsSLInput):
    r = autonomo_vs_sl(payload)
    return {"recommendation": r["recommendation"], "reason": r["reason"], "score": r.get("score")}
