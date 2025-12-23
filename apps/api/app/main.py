# apps/api/app/main.py
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text

from app.db.session import engine
from app.db.base import Base

# Import all models so they're registered with Base.metadata
# This must be done AFTER importing Base to avoid circular imports
from app.models import assessment  # noqa: F401
from app.models import user  # noqa: F401
from app.models import audit_log  # noqa: F401

from app.api.v1.router import api_router

app = FastAPI(title="HispanoComply API")

# ✅ 允许前端 http://localhost:3000 调用（demo 阶段先放开）
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ✅ demo 先用 create_all，后面再换 Alembic
# 注意：create_all 只创建不存在的表，不会更新现有表结构
# 开发环境：如果表结构不匹配，删除旧表重新创建

# 仅在开发环境自动修复表结构
if os.getenv("ENV", "dev") == "dev":
    try:
        inspector = inspect(engine)
        
        # 检查 assessments 表是否存在，如果存在检查是否有 user_id 列
        if "assessments" in inspector.get_table_names():
            columns = [col["name"] for col in inspector.get_columns("assessments")]
            # 如果缺少新模型需要的字段，删除表重新创建
            required_columns = {"user_id", "province", "revenue_range", "employees", "has_pos", "risk_score", "risk_level", "findings"}
            if not required_columns.issubset(set(columns)):
                print("⚠️  检测到表结构不匹配，删除并重新创建 assessments 表...")
                with engine.begin() as conn:
                    conn.execute(text("DROP TABLE IF EXISTS assessments CASCADE"))
                print("✅ 旧表已删除")
    except Exception as e:
        print(f"⚠️  检查表结构时出错（可能是表不存在）: {e}")

Base.metadata.create_all(bind=engine)
print("✅ 数据库表结构已同步")

app.include_router(api_router, prefix="/api/v1")
