from datetime import datetime, timedelta
from jose import JWTError, jwt
from fastapi import HTTPException, Depends, status
from fastapi.security import OAuth2PasswordBearer
from sqlmodel import Session, select
from .database import get_session
from .models import AppUser

SECRET = "change_me"      # use env var in prod
ALGO   = "HS256"
TTL    = 60 * 24          # minutes (24h)

def create_token(user_id: int):
    exp = datetime.utcnow() + timedelta(minutes=TTL)
    return jwt.encode({"sub": str(user_id), "exp": exp}, SECRET, algorithm=ALGO)

# OAuth2 scheme for token extraction
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/login")

def get_current_user(session: Session = Depends(get_session),
                     token: str = Depends(oauth2_scheme)):
    try:
        payload = jwt.decode(token, SECRET, algorithms=[ALGO])
        uid = int(payload.get("sub"))
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED)
    
    user = session.get(AppUser, uid)
    if not user:
        raise HTTPException(status_code=401)
    return user