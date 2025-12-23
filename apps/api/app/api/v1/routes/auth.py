from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.user import User
from app.schemas.user import UserCreate, UserOut

router = APIRouter()


def _hash_password(pw: str) -> str:
    # MVP：先用非常簡單的方式（不安全）
    # 之後改用 passlib/bcrypt
    return "hashed:" + pw


@router.post("/register", response_model=UserOut)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    exists = db.query(User).filter(User.email == payload.email).first()
    if exists:
        raise HTTPException(status_code=400, detail="Email already registered")

    user = User(email=payload.email, hashed_password=_hash_password(payload.password))
    db.add(user)
    db.commit()
    db.refresh(user)
    return user
