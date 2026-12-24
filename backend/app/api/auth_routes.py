import os
import secrets
from typing import Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException, Response, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

from app.auth import (
    account_for_login,
    authenticate,
    create_account,
    google_account,
    new_session,
    require_user,
    reset_password,
    revoke,
    send_password_otp,
    smtp_configured,
    store_password_otp,
)

router = APIRouter(prefix="/api/auth", tags=["authentication"])
_bearer = HTTPBearer(auto_error=False)


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=1, max_length=256)


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=40, pattern=r"^[A-Za-z0-9_-]+$")
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=255)
    password: str = Field(min_length=10, max_length=256)


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str


class GoogleLoginRequest(BaseModel):
    credential: str = Field(min_length=20, max_length=8192)


class ForgotPasswordRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=255)


class ResetPasswordRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=255)
    code: str = Field(pattern=r"^\d{6}$")
    new_password: str = Field(min_length=10, max_length=256)


@router.get("/config")
def auth_config():
    return {"google_client_id": os.getenv("SIETCH_GOOGLE_CLIENT_ID", "")}


@router.post("/login", response_model=LoginResponse)
def login(body: LoginRequest):
    token = authenticate(body.username, body.password)
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect operator ID or password")
    account = account_for_login(body.username)
    return LoginResponse(access_token=token, username=account["username"] if account else body.username)


@router.post("/register", response_model=LoginResponse, status_code=status.HTTP_201_CREATED)
def register(body: RegisterRequest):
    try:
        token = create_account(body.username, str(body.email), body.password)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    if not token:
        raise HTTPException(status_code=409, detail="That operator ID or email is already registered")
    return LoginResponse(access_token=token, username=body.username)


@router.post("/google", response_model=LoginResponse)
def google_login(body: GoogleLoginRequest):
    client_id = os.getenv("SIETCH_GOOGLE_CLIENT_ID", "")
    if not client_id:
        raise HTTPException(status_code=503, detail="Google sign-in is not configured yet")
    try:
        response = httpx.get("https://oauth2.googleapis.com/tokeninfo", params={"id_token": body.credential}, timeout=8.0)
        claims = response.json()
    except (httpx.HTTPError, ValueError) as error:
        raise HTTPException(status_code=401, detail="Google could not verify this sign-in") from error
    if response.status_code != 200 or claims.get("aud") != client_id or claims.get("iss") not in {"accounts.google.com", "https://accounts.google.com"} or claims.get("email_verified") != "true" or not claims.get("sub") or not claims.get("email"):
        raise HTTPException(status_code=401, detail="Google account verification failed")
    username = google_account(claims["sub"], claims["email"], claims.get("name", ""))
    return LoginResponse(access_token=new_session(username), username=username)


@router.post("/forgot-password", status_code=status.HTTP_202_ACCEPTED)
def forgot_password(body: ForgotPasswordRequest):
    if not smtp_configured():
        raise HTTPException(status_code=503, detail="Password reset email is not configured. Set the SIETCH_SMTP_* environment variables.")
    account = account_for_login(body.identifier)
    if account:
        code = f"{secrets.randbelow(1_000_000):06d}"
        try:
            send_password_otp(account["email"], code)
        except Exception as error:
            raise HTTPException(status_code=503, detail="The reset email could not be sent. Check the backend SMTP settings.") from error
        store_password_otp(account["username"], code)
    return {"message": "If that operator account exists, a reset code has been sent to its linked email address. The code expires in 10 minutes."}


@router.post("/reset-password")
def finish_password_reset(body: ResetPasswordRequest):
    try:
        updated = reset_password(body.identifier, body.code, body.new_password)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    if not updated:
        raise HTTPException(status_code=400, detail="That reset code is invalid, expired, or has reached its attempt limit")
    return {"message": "Password updated. Sign in using the new password."}


@router.get("/me")
def current_user(username: str = Depends(require_user)):
    return {"username": username}


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer),
    _: str = Depends(require_user),
):
    if credentials:
        revoke(credentials.credentials)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
