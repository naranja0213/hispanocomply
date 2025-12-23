from app.schemas.risk import RiskInput


def assess_risk(input: RiskInput):
    # score: lower is safer; build a simple weighted score
    score = 0.0
    # more income sources -> safer
    score -= (input.income_sources - 1) * 0.5
    # platform dependency increases risk
    score += input.platform_dependency * 1.0
    # declaration habit (1 good, 5 bad)
    score += (input.declaration_habit - 1) * 0.8
    # normalize
    raw = max(score, 0.0)

    # map to categories
    if raw < 1.5:
        level = "green"
    elif raw < 3.0:
        level = "yellow"
    elif raw < 5.0:
        level = "orange"
    else:
        level = "red"

    details = {
        "income_sources": input.income_sources,
        "platform_dependency": input.platform_dependency,
        "declaration_habit": input.declaration_habit,
    }
    return {"overall": level, "details": details, "score": round(raw, 2)}
