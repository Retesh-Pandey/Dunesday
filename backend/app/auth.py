"""Local operator accounts and short-lived bearer sessions for the demo."""

import hashlib
import hmac
import os
import secrets
import smtplib
import sqlite3
import time
from email.message import EmailMessage
from pathlib import Path
from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

DEFAULT_USERNAME = os.getenv("SIETCH_AUTH_USERNAME", "commander").strip()
DEFAULT_PASSWORD = os.getenv("SIETCH_AUTH_PASSWORD", "Arrakis2049!")
DB_PATH = Path(os.getenv("SIETCH_AUTH_DB", str(Path(__file__).resolve().parents[1] / "sietch_auth.db")))
SESSION_SECONDS = 8 * 60 * 60
OTP_SECONDS = 10 * 60
_sessions: dict[str, tuple[str, float]] = {}
_bearer = HTTPBearer(auto_error=False)


def _db() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    return connection


def _password_digest(password: str, salt: bytes) -> bytes:
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 310_000)


def initialize_accounts() -> None:
    with _db() as connection:
        connection.execute("""CREATE TABLE IF NOT EXISTS users (
            username TEXT PRIMARY KEY COLLATE NOCASE,
            email TEXT NOT NULL UNIQUE COLLATE NOCASE,
            password_salt BLOB,
            password_digest BLOB,
            google_sub TEXT UNIQUE,
            created_at INTEGER NOT NULL
        )""")
        connection.execute("""CREATE TABLE IF NOT EXISTS password_otps (
            username TEXT PRIMARY KEY COLLATE NOCASE,
            otp_digest BLOB NOT NULL,
            expires_at INTEGER NOT NULL,
            attempts INTEGER NOT NULL DEFAULT 0
        )""")
        exists = connection.execute("SELECT 1 FROM users WHERE username = ?", (DEFAULT_USERNAME,)).fetchone()
        if not exists:
            salt = secrets.token_bytes(16)
            connection.execute(
                "INSERT INTO users(username,email,password_salt,password_digest,created_at) VALUES(?,?,?,?,?)",
                (DEFAULT_USERNAME, os.getenv("SIETCH_AUTH_EMAIL", "commander@local.invalid"), salt,
                 _password_digest(DEFAULT_PASSWORD, salt), int(time.time())),
            )
        elif os.getenv("SIETCH_AUTH_EMAIL"):
            current = connection.execute("SELECT email FROM users WHERE username = ?", (DEFAULT_USERNAME,)).fetchone()
            if current and current["email"].endswith("@local.invalid"):
                configured_email = os.environ["SIETCH_AUTH_EMAIL"].strip().lower()
                linked = connection.execute("SELECT 1 FROM users WHERE email = ? AND username <> ?", (configured_email, DEFAULT_USERNAME)).fetchone()
                if not linked:
                    connection.execute("UPDATE users SET email = ? WHERE username = ?", (configured_email, DEFAULT_USERNAME))


initialize_accounts()


def new_session(username: str) -> str:
    token = secrets.token_urlsafe(36)
    _sessions[token] = (username, time.time() + SESSION_SECONDS)
    return token


def authenticate(username: str, password: str) -> Optional[str]:
    with _db() as connection:
        row = connection.execute("SELECT username,password_salt,password_digest FROM users WHERE username = ?", (username.strip(),)).fetchone()
    if not row or not row["password_salt"] or not row["password_digest"]:
        # Spend equivalent work on unknown users to make username probing less useful.
        _password_digest(password, b"sietch-login-dummy")
        return None
    candidate = _password_digest(password, row["password_salt"])
    if not hmac.compare_digest(candidate, row["password_digest"]):
        return None
    return new_session(row["username"])


def create_account(username: str, email: str, password: str) -> Optional[str]:
    clean_username = username.strip()
    clean_email = email.strip().lower()
    if len(clean_username) < 3 or len(clean_username) > 40 or not clean_username.replace("_", "").replace("-", "").isalnum():
        raise ValueError("Operator ID must be 3–40 letters, numbers, underscores, or hyphens.")
    if len(password) < 10:
        raise ValueError("Password must contain at least 10 characters.")
    salt = secrets.token_bytes(16)
    try:
        with _db() as connection:
            connection.execute(
                "INSERT INTO users(username,email,password_salt,password_digest,created_at) VALUES(?,?,?,?,?)",
                (clean_username, clean_email, salt, _password_digest(password, salt), int(time.time())),
            )
    except sqlite3.IntegrityError:
        return None
    return new_session(clean_username)


def account_for_email(email: str) -> Optional[sqlite3.Row]:
    with _db() as connection:
        return connection.execute("SELECT username,email FROM users WHERE email = ?", (email.strip().lower(),)).fetchone()


def account_for_login(identifier: str) -> Optional[sqlite3.Row]:
    with _db() as connection:
        return connection.execute("SELECT username,email FROM users WHERE username = ? OR email = ?", (identifier.strip(), identifier.strip().lower())).fetchone()


def google_account(subject: str, email: str, display_name: str = "") -> str:
    del display_name  # Kept as a named argument for future profile presentation.
    email = email.strip().lower()
    with _db() as connection:
        row = connection.execute("SELECT username FROM users WHERE google_sub = ? OR email = ?", (subject, email)).fetchone()
        if row:
            connection.execute("UPDATE users SET google_sub = ? WHERE username = ?", (subject, row["username"]))
            return row["username"]
        base = email.split("@", 1)[0]
        normalized = "".join(c if c.isalnum() or c in "_-" else "_" for c in base)[:32] or "operator"
        username = normalized
        suffix = 1
        while connection.execute("SELECT 1 FROM users WHERE username = ?", (username,)).fetchone():
            username = f"{normalized[:31]}{suffix}"
            suffix += 1
        connection.execute(
            "INSERT INTO users(username,email,google_sub,created_at) VALUES(?,?,?,?)",
            (username, email, subject, int(time.time())),
        )
    return username


def session_user(token: str) -> Optional[str]:
    session = _sessions.get(token)
    if not session:
        return None
    username, expires = session
    if expires <= time.time():
        _sessions.pop(token, None)
        return None
    return username


def require_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer)) -> str:
    username = session_user(credentials.credentials) if credentials else None
    if not username:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sign in to access Sietch Command", headers={"WWW-Authenticate": "Bearer"})
    return username


def revoke(token: str) -> None:
    _sessions.pop(token, None)


def revoke_user_sessions(username: str) -> None:
    for token, (owner, _) in list(_sessions.items()):
        if owner.casefold() == username.casefold():
            _sessions.pop(token, None)


def smtp_configured() -> bool:
    return all(os.getenv(key) for key in ("SIETCH_SMTP_HOST", "SIETCH_SMTP_USER", "SIETCH_SMTP_PASSWORD", "SIETCH_SMTP_FROM"))


def send_password_otp(email: str, code: str) -> None:
    if not smtp_configured():
        raise RuntimeError("Password reset email is not configured. Set the SIETCH_SMTP_* environment variables.")
    message = EmailMessage()
    message["Subject"] = "Your Sietch Command password reset code"
    message["From"] = os.environ["SIETCH_SMTP_FROM"]
    message["To"] = email
    message.set_content(
        f"Your Sietch Command password reset code is {code}. It expires in 10 minutes. "
        "If you did not request a reset, you can ignore this message."
    )
    host = os.environ["SIETCH_SMTP_HOST"]
    port = int(os.getenv("SIETCH_SMTP_PORT", "587"))
    if os.getenv("SIETCH_SMTP_USE_SSL", "false").lower() == "true":
        with smtplib.SMTP_SSL(host, port, timeout=15) as server:
            server.login(os.environ["SIETCH_SMTP_USER"], os.environ["SIETCH_SMTP_PASSWORD"])
            server.send_message(message)
    else:
        with smtplib.SMTP(host, port, timeout=15) as server:
            server.starttls()
            server.login(os.environ["SIETCH_SMTP_USER"], os.environ["SIETCH_SMTP_PASSWORD"])
            server.send_message(message)


def store_password_otp(username: str, code: str) -> None:
    salt = secrets.token_bytes(16)
    digest = salt + _password_digest(code, salt)
    with _db() as connection:
        connection.execute(
            "INSERT INTO password_otps(username,otp_digest,expires_at,attempts) VALUES(?,?,?,0) "
            "ON CONFLICT(username) DO UPDATE SET otp_digest=excluded.otp_digest, expires_at=excluded.expires_at, attempts=0",
            (username, digest, int(time.time()) + OTP_SECONDS),
        )


def reset_password(identifier: str, code: str, new_password: str) -> bool:
    if len(new_password) < 10:
        raise ValueError("Password must contain at least 10 characters.")
    with _db() as connection:
        user = connection.execute("SELECT username FROM users WHERE username = ? OR email = ?", (identifier.strip(), identifier.strip().lower())).fetchone()
        if not user:
            return False
        otp = connection.execute("SELECT otp_digest,expires_at,attempts FROM password_otps WHERE username = ?", (user["username"],)).fetchone()
        if not otp or otp["expires_at"] < int(time.time()) or otp["attempts"] >= 5:
            connection.execute("DELETE FROM password_otps WHERE username = ?", (user["username"],))
            return False
        packed = otp["otp_digest"]
        valid = hmac.compare_digest(_password_digest(code, packed[:16]), packed[16:])
        if not valid:
            connection.execute("UPDATE password_otps SET attempts = attempts + 1 WHERE username = ?", (user["username"],))
            return False
        salt = secrets.token_bytes(16)
        connection.execute("UPDATE users SET password_salt=?, password_digest=? WHERE username=?", (salt, _password_digest(new_password, salt), user["username"]))
        connection.execute("DELETE FROM password_otps WHERE username = ?", (user["username"],))
        revoke_user_sessions(user["username"])
        return True


def verify_websocket_token(token: str) -> bool:
    return session_user(token) is not None
