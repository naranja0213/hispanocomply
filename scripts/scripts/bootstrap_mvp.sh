mkdir -p scripts
cat > scripts/bootstrap_mvp.sh <<'EOF'
set -e

echo "==> Writing backend files..."

# -------------------------
# Backend: FastAPI
# -------------------------
mkdir -p apps/api/app/api/v1/routes
mkdir -p apps/api/app/core
mkdir -p apps/api/app/db
mkdir -p apps/api/app/models
mkdir -p apps/api/app/schemas
mkdir -p apps/api/app/services
mkdir -p apps/api/app/workers

# __init__.py
for f in \
  apps/api/app/__init__.py \
  apps/api/app/api/__init__.py \
  apps/api/app/api/v1/__init__.py \
  apps/api/app/api/v1/routes/__init__.py \
  apps/api/app/core/__init__.py \
  apps/api/app/db/__init__.py \
  apps/api/app/models/__init__.py \
  apps/api/app/schemas/__init__.py \
  apps/api/app/services/__init__.py \
  apps/api/app/workers/__init__.py
do
  mkdir -p "$(dirname "$f")"
  [ -f "$f" ] || echo "" > "$f"
done

# core/config.py
cat > apps/api/app/core/config.py <<'PY'
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import AnyUrl
from typing import List

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    DATABASE_URL: str
    REDIS_URL: str = "redis://redis:6379/0"
    CORS_ORIGINS: str = "http://localhost:3000"

    STRIPE_SECRET_KEY: str | None = None
    STRIPE_WEBHOOK_SECRET: str | None = None
    STRIPE_PRICE_ID: str | None = None
    APP_URL: str = "http://localhost:3000"

    def cors_origins_list(self) -> List[str]:
        return [x.strip() for x in self.CORS_ORIGINS.split(",") if x.strip()]

settings = Settings()
PY

# db/base.py
cat > apps/api/app/db/base.py <<'PY'
from sqlalchemy.orm import DeclarativeBase

class Base(DeclarativeBase):
    pass
PY

# db/session.py
cat > apps/api/app/db/session.py <<'PY'
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.core.config import settings

engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
PY

# models/user.py
cat > apps/api/app/models/user.py <<'PY'
from sqlalchemy import String, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base

class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())
PY

# models/assessment.py
cat > apps/api/app/models/assessment.py <<'PY'
from sqlalchemy import String, DateTime, func, JSON, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base

class Assessment(Base):
    __tablename__ = "assessments"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    stage: Mapped[str] = mapped_column(String(32))  # pre_register | autonomo | sl
    industry: Mapped[str] = mapped_column(String(64))
    monthly_revenue_eur: Mapped[int] = mapped_column()
    has_employees: Mapped[bool] = mapped_column(default=False)

    answers: Mapped[dict] = mapped_column(JSON)      # 原始输入
    result: Mapped[dict] = mapped_column(JSON)       # 引擎输出：风险&建议&提醒

    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    user = relationship("User", lazy="joined", viewonly=True)
PY

# models/audit_log.py
cat > apps/api/app/models/audit_log.py <<'PY'
from sqlalchemy import String, DateTime, func, JSON
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    action: Mapped[str] = mapped_column(String(64))
    payload: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now())
PY

# schemas
cat > apps/api/app/schemas/user.py <<'PY'
from pydantic import BaseModel, EmailStr

class UserCreate(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: int
    email: EmailStr
    class Config:
        from_attributes = True
PY

cat > apps/api/app/schemas/assessment.py <<'PY'
from pydantic import BaseModel, Field
from typing import Literal, Any

Stage = Literal["pre_register", "autonomo", "sl"]

class AssessmentCreate(BaseModel):
    stage: Stage
    industry: str = Field(min_length=2, max_length=64)
    monthly_revenue_eur: int = Field(ge=0, le=1_000_000)
    has_employees: bool = False

    # 这里放更细的问卷：收款方式、客户类型、是否开票、是否现金占比高、是否B2B等
    answers: dict[str, Any] = Field(default_factory=dict)

class AssessmentOut(BaseModel):
    id: int
    stage: Stage
    industry: str
    monthly_revenue_eur: int
    has_employees: bool
    answers: dict
    result: dict
    class Config:
        from_attributes = True
PY

# services/risk_engine.py
cat > apps/api/app/services/risk_engine.py <<'PY'
from __future__ import annotations
from dataclasses import dataclass
from typing import Any

@dataclass
class RiskResult:
    score: int            # 0-100
    level: str            # green/yellow/orange/red
    summary_cn: str
    next_actions_cn: list[str]
    reminders_cn: list[str]
    sl_upgrade_hint_cn: str | None = None

def _level(score: int) -> str:
    if score < 25: return "green"
    if score < 50: return "yellow"
    if score < 75: return "orange"
    return "red"

def evaluate(stage: str, industry: str, monthly_revenue_eur: int, has_employees: bool, answers: dict[str, Any]) -> RiskResult:
    """
    注意：这是“合规风险/管理建议”引擎，不提供规避执法/逃税建议。
    目标：用可解释的规则给用户一个‘体检 + 下一步’。
    """
    score = 10

    cash_ratio = int(answers.get("cash_ratio_percent", 0))  # 0-100
    b2b = bool(answers.get("b2b_clients", False))
    invoices = bool(answers.get("issues_invoices", False))
    platform_income = bool(answers.get("platform_income", False))
    overseas_clients = bool(answers.get("overseas_clients", False))

    # 行业粗粒度（你后面可以做“行业-风险映射表”）
    high_risk_industries = {"餐厅", "酒吧", "超市", "百元店", "美甲美发", "按摩", "物流", "进出口贸易"}
    if industry in high_risk_industries:
        score += 15

    # 收入规模
    if monthly_revenue_eur >= 3000: score += 15
    if monthly_revenue_eur >= 6000: score += 15

    # 现金占比
    if cash_ratio >= 30: score += 10
    if cash_ratio >= 60: score += 15

    # 开票/客户结构（更偏“正规”会降低一些不确定性）
    if invoices: score -= 8
    if b2b: score -= 5

    # 平台收入、海外客户：更需要“留痕/合同/发票/申报一致性”
    if platform_income: score += 6
    if overseas_clients: score += 8

    # 雇员/扩张
    if has_employees: score += 12

    score = max(0, min(100, score))
    level = _level(score)

    # 分阶段话术（同一引擎，不同叙事）
    if stage == "pre_register":
        summary = f"你目前处于“准备注册/临界观察”阶段，合规风险等级：{level.upper()}（{score}/100）。"
        next_actions = [
            "把未来 3 个月的收入/成本做一个简单台账（Excel即可）",
            "准备：护照/NIE、住址证明、业务描述、预计收入区间（给 gestor 或自行办理）",
            "尽量用可追溯收款（转账/平台对账），降低‘解释成本’",
        ]
        sl_hint = "若你预计年收入长期 > €40k，且风险/客户更正式（B2B），可开始对比 SL 的综合成本。"
        reminders = [
            "如果你连续 2-3 个月收入稳定上升，建议重新评估注册时机",
            "业务一旦开始雇人/签长期合同，请重新做一次风险体检",
        ]
    elif stage == "autonomo":
        summary = f"你是 autónomo，当前合规体检等级：{level.upper()}（{score}/100）。"
        next_actions = [
            "把‘收款—发票—申报’做到可对账（每月一次对账）",
            "把现金交易留痕：收据/日结记录/供货单（降低解释痛苦）",
            "把客户类型/平台对账单归档（未来被问到时能快速解释）",
        ]
        sl_hint = "如果你年收入逐步接近 €40k，或业务风险上升/客户更B2B，可评估是否转 SL。"
        reminders = [
            "当你的现金占比上升或收入跳涨时，系统会提示你更新体检",
            "当你新增海外客户/新平台时，建议更新一次问卷",
        ]
    else:  # sl
        summary = f"你在考虑或已成立 SL，当前合规体检等级：{level.upper()}（{score}/100）。"
        next_actions = [
            "把合同、发票、银行流水、会计凭证按月归档",
            "关注公司与个人之间的边界（费用、资产、报销口径一致）",
            "如涉及雇员/分包，准备劳动/服务合同与支付凭据",
        ]
        sl_hint = None
        reminders = [
            "当你新增雇员/分包或跨境业务增多时，建议更新体检",
        ]

    # level 对应 UI 文案
    if level == "green":
        summary += " 当前看起来比较稳，重点是保持记录习惯。"
    elif level == "yellow":
        summary += " 有一些可优化项，做完会明显省心。"
    elif level == "orange":
        summary += " 建议尽快补齐留痕与对账，否则一旦被问会很痛苦。"
    else:
        summary += " 风险较高，建议你尽快找 gestor 做一次全面梳理并补齐材料。"

    return RiskResult(
        score=score,
        level=level,
        summary_cn=summary,
        next_actions_cn=next_actions,
        reminders_cn=reminders,
        sl_upgrade_hint_cn=sl_hint,
    )
PY

# services/stripe_service.py (先做可跑的stub)
cat > apps/api/app/services/stripe_service.py <<'PY'
from app.core.config import settings

def enabled() -> bool:
    return bool(settings.STRIPE_SECRET_KEY and settings.STRIPE_PRICE_ID)

def create_checkout_session(user_email: str) -> dict:
    """
    MVP: 先返回占位结构，后续你再接真实 Stripe
    """
    if not enabled():
        return {"enabled": False, "message": "Stripe 未配置"}
    # 后续在这里接 stripe.checkout.Session.create(...)
    return {
        "enabled": True,
        "checkout_url": f"{settings.APP_URL}/pricing?stripe=todo&email={user_email}"
    }
PY

# api/v1/router.py
cat > apps/api/app/api/v1/router.py <<'PY'
from fastapi import APIRouter
from app.api.v1.routes import health, compliance, stripe, auth

router = APIRouter(prefix="/api/v1")
router.include_router(health.router, tags=["health"])
router.include_router(auth.router, prefix="/auth", tags=["auth"])
router.include_router(compliance.router, prefix="/compliance", tags=["compliance"])
router.include_router(stripe.router, prefix="/billing", tags=["billing"])
PY

# routes/health.py
cat > apps/api/app/api/v1/routes/health.py <<'PY'
from fastapi import APIRouter

router = APIRouter()

@router.get("/health")
def health():
    return {"ok": True}
PY

# routes/auth.py (MVP: 先不做JWT，只做占位)
cat > apps/api/app/api/v1/routes/auth.py <<'PY'
from fastapi import APIRouter

router = APIRouter()

@router.get("/me")
def me():
    # 以后你接 JWT/Session
    return {"authenticated": False}
PY

# routes/compliance.py
cat > apps/api/app/api/v1/routes/compliance.py <<'PY'
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.assessment import AssessmentCreate, AssessmentOut
from app.models.assessment import Assessment
from app.models.audit_log import AuditLog
from app.services.risk_engine import evaluate

router = APIRouter()

@router.post("/assess", response_model=AssessmentOut)
def assess(payload: AssessmentCreate, db: Session = Depends(get_db)):
    risk = evaluate(
        stage=payload.stage,
        industry=payload.industry,
        monthly_revenue_eur=payload.monthly_revenue_eur,
        has_employees=payload.has_employees,
        answers=payload.answers,
    )

    result = {
        "score": risk.score,
        "level": risk.level,
        "summary_cn": risk.summary_cn,
        "next_actions_cn": risk.next_actions_cn,
        "reminders_cn": risk.reminders_cn,
        "sl_upgrade_hint_cn": risk.sl_upgrade_hint_cn,
    }

    row = Assessment(
        user_id=None,
        stage=payload.stage,
        industry=payload.industry,
        monthly_revenue_eur=payload.monthly_revenue_eur,
        has_employees=payload.has_employees,
        answers=payload.answers,
        result=result,
    )
    db.add(row)

    db.add(AuditLog(action="assessment_created", payload={"stage": payload.stage, "industry": payload.industry}))
    db.commit()
    db.refresh(row)
    return row
PY

# routes/stripe.py
cat > apps/api/app/api/v1/routes/stripe.py <<'PY'
from fastapi import APIRouter
from pydantic import BaseModel, EmailStr
from app.services.stripe_service import create_checkout_session

router = APIRouter()

class CheckoutReq(BaseModel):
    email: EmailStr

@router.post("/checkout")
def checkout(req: CheckoutReq):
    return create_checkout_session(req.email)
PY

# workers/celery_app.py
cat > apps/api/app/workers/celery_app.py <<'PY'
from celery import Celery
from app.core.config import settings

celery_app = Celery(
    "hispanocomply",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=["app.workers.tasks"],
)

celery_app.conf.update(
    task_track_started=True,
    task_time_limit=60,
)
PY

# workers/tasks.py
cat > apps/api/app/workers/tasks.py <<'PY'
from app.workers.celery_app import celery_app

@celery_app.task
def ping():
    return {"ok": True}
PY

# main.py
cat > apps/api/app/main.py <<'PY'
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.api.v1.router import router as v1_router
from app.db.session import engine
from app.db.base import Base

def create_app() -> FastAPI:
    app = FastAPI(title="HispanoComply API", version="0.1.0")

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list(),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(v1_router)
    return app

app = create_app()

# MVP: 直接建表（生产请用 Alembic）
Base.metadata.create_all(bind=engine)
PY

echo "==> Writing frontend files..."

# -------------------------
# Frontend: Next.js (app router)
# -------------------------
mkdir -p apps/web/app
mkdir -p apps/web/app/(marketing)
mkdir -p apps/web/app/assess
mkdir -p apps/web/app/dashboard
mkdir -p apps/web/app/pricing
mkdir -p apps/web/app/api-proxy/assess
mkdir -p apps/web/components

# components/ui helpers
cat > apps/web/components/Badge.tsx <<'TSX'
export function Badge({ level }: { level: string }) {
  const map: Record<string, string> = {
    green: "🟢 GREEN",
    yellow: "🟡 YELLOW",
    orange: "🟠 ORANGE",
    red: "🔴 RED",
  };
  return (
    <span style={{ padding: "6px 10px", border: "1px solid #333", borderRadius: 999 }}>
      {map[level] ?? level}
    </span>
  );
}
TSX

cat > apps/web/components/Container.tsx <<'TSX'
import { ReactNode } from "react";

export function Container({ children }: { children: ReactNode }) {
  return (
    <div style={{ maxWidth: 920, margin: "0 auto", padding: "24px 16px" }}>
      {children}
    </div>
  );
}
TSX

# app/layout.tsx
cat > apps/web/app/layout.tsx <<'TSX'
import "./globals.css";

export const metadata = {
  title: "HispanoComply",
  description: "西班牙华人合规助手（MVP）",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh">
      <body>{children}</body>
    </html>
  );
}
TSX

# app/page.tsx (入口：三按钮分流)
cat > apps/web/app/page.tsx <<'TSX'
import Link from "next/link";
import { Container } from "@/components/Container";

export default function Home() {
  return (
    <Container>
      <h1 style={{ fontSize: 28, fontWeight: 700 }}>HispanoComply（MVP）</h1>
      <p style={{ marginTop: 8, lineHeight: 1.6 }}>
        目标：把“合规体检 + 下一步行动 + 关键提醒”做成你能天天用的助手。<br/>
        （不提供逃税/规避执法建议，只做降低风险与省心）
      </p>

      <div style={{ marginTop: 20, display: "grid", gap: 12 }}>
        <Link href="/assess?stage=pre_register" style={btnStyle}>
          🚀 我还没注册，正在考虑
        </Link>
        <Link href="/assess?stage=autonomo" style={btnStyle}>
          🔄 我已经是 autónomo
        </Link>
        <Link href="/assess?stage=sl" style={btnStyle}>
          🏢 我在考虑/已经成立 SL
        </Link>
      </div>

      <div style={{ marginTop: 24 }}>
        <Link href="/pricing">查看订阅（占位）→</Link>
      </div>
    </Container>
  );
}

const btnStyle: React.CSSProperties = {
  display: "block",
  padding: "14px 14px",
  border: "1px solid #333",
  borderRadius: 12,
  textDecoration: "none",
};
TSX

# app/assess/page.tsx (问卷+提交)
cat > apps/web/app/assess/page.tsx <<'TSX'
"use client";

import { useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Container } from "@/components/Container";

type Stage = "pre_register" | "autonomo" | "sl";

export default function AssessPage() {
  const sp = useSearchParams();
  const router = useRouter();

  const stage = (sp.get("stage") as Stage) || "pre_register";
  const stageTitle = useMemo(() => {
    if (stage === "pre_register") return "准备注册（autónomo / SL）";
    if (stage === "autonomo") return "我已经是 autónomo";
    return "SL（考虑或已成立）";
  }, [stage]);

  const [industry, setIndustry] = useState("餐厅");
  const [monthlyRevenue, setMonthlyRevenue] = useState(3000);
  const [hasEmployees, setHasEmployees] = useState(false);

  // 简化问卷（MVP）
  const [cashRatio, setCashRatio] = useState(30);
  const [b2bClients, setB2bClients] = useState(false);
  const [issuesInvoices, setIssuesInvoices] = useState(true);
  const [platformIncome, setPlatformIncome] = useState(false);
  const [overseasClients, setOverseasClients] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/v1/compliance/assess`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stage,
          industry,
          monthly_revenue_eur: monthlyRevenue,
          has_employees: hasEmployees,
          answers: {
            cash_ratio_percent: cashRatio,
            b2b_clients: b2bClients,
            issues_invoices: issuesInvoices,
            platform_income: platformIncome,
            overseas_clients: overseasClients,
          },
        }),
      });

      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      sessionStorage.setItem("last_assessment", JSON.stringify(data));
      router.push("/dashboard");
    } catch (e: any) {
      setError(e?.message ?? "提交失败");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Container>
      <h1 style={{ fontSize: 22, fontWeight: 700 }}>合规体检：{stageTitle}</h1>
      <p style={{ marginTop: 8, lineHeight: 1.6 }}>
        你填的越真实，建议越省心。我们只做“降低风险/降低解释成本”的建议。
      </p>

      <div style={card}>
        <label style={label}>行业</label>
        <input value={industry} onChange={(e) => setIndustry(e.target.value)} style={input} />
        <div style={{ height: 10 }} />

        <label style={label}>月收入（欧元）</label>
        <input
          type="number"
          value={monthlyRevenue}
          onChange={(e) => setMonthlyRevenue(parseInt(e.target.value || "0"))}
          style={input}
        />
        <div style={{ height: 10 }} />

        <label style={label}>
          是否雇员/计划雇员？
          <input
            type="checkbox"
            checked={hasEmployees}
            onChange={(e) => setHasEmployees(e.target.checked)}
            style={{ marginLeft: 8 }}
          />
        </label>
      </div>

      <div style={card}>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>简化问卷（MVP）</h2>

        <label style={label}>现金收入占比（%）</label>
        <input type="number" value={cashRatio} onChange={(e) => setCashRatio(parseInt(e.target.value || "0"))} style={input} />

        <label style={label}>
          是否主要做 B2B 客户？
          <input type="checkbox" checked={b2bClients} onChange={(e) => setB2bClients(e.target.checked)} style={{ marginLeft: 8 }} />
        </label>

        <label style={label}>
          是否习惯开票/有发票留痕？
          <input type="checkbox" checked={issuesInvoices} onChange={(e) => setIssuesInvoices(e.target.checked)} style={{ marginLeft: 8 }} />
        </label>

        <label style={label}>
          是否有平台收入（Uber/Glovo/外卖平台/电商平台等）？
          <input type="checkbox" checked={platformIncome} onChange={(e) => setPlatformIncome(e.target.checked)} style={{ marginLeft: 8 }} />
        </label>

        <label style={label}>
          是否有海外客户/跨境收款？
          <input type="checkbox" checked={overseasClients} onChange={(e) => setOverseasClients(e.target.checked)} style={{ marginLeft: 8 }} />
        </label>
      </div>

      {error && <div style={{ color: "crimson" }}>{error}</div>}

      <button onClick={submit} disabled={loading} style={btn}>
        {loading ? "提交中..." : "生成体检报告"}
      </button>
    </Container>
  );
}

const card: React.CSSProperties = {
  marginTop: 16,
  padding: 14,
  border: "1px solid #333",
  borderRadius: 12,
};

const label: React.CSSProperties = { display: "block", marginTop: 10 };
const input: React.CSSProperties = { width: "100%", padding: "10px 12px", border: "1px solid #333", borderRadius: 10 };
const btn: React.CSSProperties = { marginTop: 16, padding: "12px 14px", borderRadius: 12, border: "1px solid #333" };
TSX

# app/dashboard/page.tsx (展示结果)
cat > apps/web/app/dashboard/page.tsx <<'TSX'
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Container } from "@/components/Container";
import { Badge } from "@/components/Badge";

export default function Dashboard() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    const raw = sessionStorage.getItem("last_assessment");
    if (raw) setData(JSON.parse(raw));
  }, []);

  if (!data) {
    return (
      <Container>
        <h1 style={{ fontSize: 20, fontWeight: 700 }}>还没有体检结果</h1>
        <p style={{ marginTop: 8 }}>
          先去做一次体检：<Link href="/">返回首页</Link>
        </p>
      </Container>
    );
  }

  const r = data.result;

  return (
    <Container>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>体检报告</h1>
        <Badge level={r.level} />
        <span>Score: {r.score}/100</span>
      </div>

      <div style={card}>
        <div style={{ fontWeight: 700 }}>总结</div>
        <p style={{ marginTop: 8, lineHeight: 1.6 }}>{r.summary_cn}</p>
      </div>

      <div style={card}>
        <div style={{ fontWeight: 700 }}>下一步行动（建议）</div>
        <ul style={{ marginTop: 8, lineHeight: 1.8 }}>
          {(r.next_actions_cn ?? []).map((x: string, i: number) => <li key={i}>{x}</li>)}
        </ul>
      </div>

      <div style={card}>
        <div style={{ fontWeight: 700 }}>提醒（下次变化会提示你什么）</div>
        <ul style={{ marginTop: 8, lineHeight: 1.8 }}>
          {(r.reminders_cn ?? []).map((x: string, i: number) => <li key={i}>{x}</li>)}
        </ul>
      </div>

      {r.sl_upgrade_hint_cn && (
        <div style={card}>
          <div style={{ fontWeight: 700 }}>SL 时机提示</div>
          <p style={{ marginTop: 8, lineHeight: 1.6 }}>{r.sl_upgrade_hint_cn}</p>
        </div>
      )}

      <div style={{ marginTop: 16, display: "flex", gap: 12 }}>
        <Link href="/" style={linkBtn}>再做一次</Link>
        <Link href="/pricing" style={linkBtn}>订阅（占位）</Link>
      </div>
    </Container>
  );
}

const card: React.CSSProperties = {
  marginTop: 14,
  padding: 14,
  border: "1px solid #333",
  borderRadius: 12,
};

const linkBtn: React.CSSProperties = {
  padding: "10px 12px",
  border: "1px solid #333",
  borderRadius: 12,
  textDecoration: "none",
};
TSX

# pricing (占位)
cat > apps/web/app/pricing/page.tsx <<'TSX'
"use client";

import { useState } from "react";
import { Container } from "@/components/Container";

export default function Pricing() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function checkout() {
    setMsg(null);
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/v1/billing/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    setMsg(JSON.stringify(data, null, 2));
  }

  return (
    <Container>
      <h1 style={{ fontSize: 22, fontWeight: 700 }}>订阅（MVP 占位）</h1>
      <p style={{ marginTop: 8, lineHeight: 1.6 }}>
        后续你接 Stripe 真实 checkout。现在先能走通 API。
      </p>

      <div style={{ marginTop: 14, border: "1px solid #333", borderRadius: 12, padding: 14 }}>
        <label>邮箱</label>
        <input value={email} onChange={(e) => setEmail(e.target.value)} style={{ width: "100%", padding: "10px 12px", border: "1px solid #333", borderRadius: 10 }} />
        <button onClick={checkout} style={{ marginTop: 12, padding: "10px 12px", borderRadius: 12, border: "1px solid #333" }}>
          创建 Checkout（占位）
        </button>
        {msg && <pre style={{ marginTop: 12, whiteSpace: "pre-wrap" }}>{msg}</pre>}
      </div>
    </Container>
  );
}
TSX

# Next public env template (web)
if ! grep -q "NEXT_PUBLIC_API_BASE" apps/web/.env.local 2>/dev/null; then
  cat > apps/web/.env.local <<'ENV'
NEXT_PUBLIC_API_BASE=http://localhost:8000
ENV
fi

echo "==> Done."
echo "Next steps:"
echo "1) docker compose up -d --build"
echo "2) In another terminal: cd apps/web && npm run dev"
echo "3) Open http://localhost:3000"
echo "4) API health: http://localhost:8000/api/v1/health"
EOF

chmod +x scripts/bootstrap_mvp.sh
echo "OK: scripts/bootstrap_mvp.sh created"
