FROM python:3.12-slim

WORKDIR /app

# 系統依賴（psycopg 需要）
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
 && rm -rf /var/lib/apt/lists/*

COPY pyproject.toml /app/pyproject.toml

# 用 pip 安裝（你現在是 pyproject，先簡化：用 pip 裝依賴）
RUN pip install --no-cache-dir -U pip \
 && pip install --no-cache-dir \
    fastapi uvicorn[standard] pydantic-settings sqlalchemy psycopg[binary] psycopg2-binary celery redis email-validator pytest
COPY app /app/app

EXPOSE 8000
