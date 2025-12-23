from __future__ import annotations

from dataclasses import dataclass
from typing import List

from app.schemas.assessment import Finding


@dataclass
class RiskResult:
    score: int
    level: str  # green/yellow/orange/red
    findings: List[dict]  # JSON-serializable


INDUSTRY_BASE = {
    # 零售（前端代码 -> 后端兼容）
    "bazar": 28,             # 百元店（前端使用）
    "baiyuan_store": 28,     # 百元店（兼容旧代码）
    "supermarket": 32,       # 超市
    "convenience": 30,
    # 餐饮
    "restaurant": 38,
    "bar": 40,
    "takeaway": 36,
    # 服务业
    "beauty": 34,            # 美甲美容（前端使用）
    "beauty_salon": 34,      # 美甲美容（兼容旧代码）
    "massage": 42,
    "repair": 30,
    "delivery": 35,          # 配送（前端使用）
    "logistics": 35,         # 物流（兼容旧代码）
    # 自由职业/专业
    "it": 22,                # IT/软件服务（前端使用）
    "freelance_it": 22,      # IT（兼容旧代码）
    "consulting": 20,        # 咨询（前端使用）
    "designer": 20,
    "education": 18,         # 教育培训（前端使用）
    "tutor": 18,             # 教育培训（兼容旧代码）
    # 其他默认
    "other": 26,
}


REVENUE_POINTS = {
    "0-1000": 6,
    "1000-3000": 14,
    "3000-7000": 24,
    "7000+": 34,
}


def _level(score: int) -> str:
    if score < 25:
        return "green"
    if score < 45:
        return "yellow"
    if score < 70:
        return "orange"
    return "red"


def compute_risk(industry: str, revenue_range: str, employees: int, has_pos: bool) -> RiskResult:
    base = INDUSTRY_BASE.get(industry, INDUSTRY_BASE["other"])
    rev = REVENUE_POINTS.get(revenue_range, 14)

    emp_points = 0
    if employees <= 0:
        emp_points = 0
    elif employees <= 2:
        emp_points = 6
    elif employees <= 5:
        emp_points = 12
    else:
        emp_points = 18

    pos_points = 8 if has_pos else 0

    score = base + rev + emp_points + pos_points

    findings: List[Finding] = []

    # 行业
    if base >= 38:
        findings.append(Finding(
            code="INDUSTRY_HIGH",
            title="行业现金/稽查风险较高",
            detail="餐饮/酒吧等行业通常现金交易与票据管理复杂，建议更规范记录收入与成本。",
            severity="high",
        ))
    elif base >= 30:
        findings.append(Finding(
            code="INDUSTRY_MED",
            title="行业风险中等",
            detail="零售/服务业建议保留进货发票与日常流水，避免成本与收入对不上。",
            severity="medium",
        ))
    else:
        findings.append(Finding(
            code="INDUSTRY_LOW",
            title="行业风险较低",
            detail="专业服务/自由职业通常票据链更清晰，但仍需注意申报与合同/发票一致。",
            severity="low",
        ))

    # 收入
    if revenue_range in ("3000-7000", "7000+"):
        findings.append(Finding(
            code="REV_HIGH",
            title="收入规模偏高",
            detail="收入越高，被要求提供解释与凭证的概率越高。建议建立固定的记账与开票流程。",
            severity="high" if revenue_range == "7000+" else "medium",
        ))
    else:
        findings.append(Finding(
            code="REV_OK",
            title="收入规模可控",
            detail="保持票据与流水一致性即可，重点避免“漏报/错报”。",
            severity="low",
        ))

    # 员工
    if employees > 0:
        findings.append(Finding(
            code="EMP",
            title="存在用工/帮工风险点",
            detail="如果有员工/临时帮工，建议确认社保/合同/工时记录等是否齐备。",
            severity="medium" if employees <= 2 else "high",
        ))

    # POS
    if has_pos:
        findings.append(Finding(
            code="POS",
            title="POS/刷卡会增加流水可追溯性",
            detail="刷卡流水更可追溯，建议确保申报金额与收款流水一致，避免出现长期差异。",
            severity="medium",
        ))

    # 组合：高收入 + 高风险行业
    if base >= 38 and revenue_range in ("7000+", "3000-7000"):
        score += 6
        findings.append(Finding(
            code="COMBO",
            title="行业 + 收入组合风险上升",
            detail="餐饮/酒吧等 + 较高收入时，建议更关注发票、成本票、日结与对账。",
            severity="high",
        ))

    # clamp
    score = max(0, min(100, score))
    level = _level(score)

    return RiskResult(
        score=score,
        level=level,
        findings=[f.model_dump() for f in findings],
    )
