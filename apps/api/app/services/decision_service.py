from app.schemas.decision import ShouldRegisterInput, AutonomoVsSLInput


def should_register(input: ShouldRegisterInput):
    """Simple decision framework for 'should register autonómo'."""
    # heuristic: if monthly income * months >= some threshold or income repeats several months
    annualized = input.monthly_income * 12
    reasons = []
    score = 0.0

    if input.monthly_income >= 1000:
        score += 1.0
        reasons.append("monthly income >= 1,000€")
    if input.income_repeatable_months and input.income_repeatable_months >= 3:
        score += 1.0
        reasons.append("income repeatable >= 3 months")
    if input.business_risk >= 3:
        score += 0.5
        reasons.append("business risk medium or higher")

    # final heuristic
    if annualized >= 20000 or score >= 1.5:
        return {"recommendation": "register_autonomo", "reason": "Income and risk suggest registering.", "score": score}
    if score >= 1.0:
        return {"recommendation": "consider_register", "reason": "Close to thresholds — consider registering soon.", "score": score}
    return {"recommendation": "wait", "reason": "No clear need to register yet.", "score": score}


def autonomo_vs_sl(input: AutonomoVsSLInput):
    """Decide whether to consider forming an SL using rules from your spec."""
    reasons = []
    count = 0
    if input.annual_income > 40000:
        count += 1
        reasons.append("annual income > 40k")
    if input.business_risk >= 4:
        count += 1
        reasons.append("high business risk")
    if input.customer_type.upper() == "B2B":
        count += 1
        reasons.append("primarily B2B customers")
    if input.growth_plan:
        count += 1
        reasons.append("growth plan exists")

    if count >= 2:
        return {"recommendation": "consider_sl", "reason": "Multiple conditions matched: " + ", ".join(reasons), "score": count}
    else:
        return {"recommendation": "stay_autonomo", "reason": "Not yet meeting SL consideration thresholds.", "score": count}
