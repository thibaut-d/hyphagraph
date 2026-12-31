"""
Authentication schemas for request/response validation.
"""
from uuid import UUID
from datetime import datetime
from typing import Literal
from pydantic import EmailStr, Field, model_validator
from app.schemas.base import Schema

EmailLanguage = Literal["en", "fr"]


class UserRegister(Schema):
    """Schema for user registration."""
    email: EmailStr
    password: str = Field(min_length=8, description="Password must be at least 8 characters")
    password_confirmation: str = Field(min_length=8, description="Must match password")
    language: EmailLanguage = Field(default="en", description="Language of the email sent")

    @model_validator(mode="after")
    def passwords_match(self) -> "UserRegister":
        if self.password != self.password_confirmation:
            raise ValueError("Passwords do not match")
        return self


class UserLogin(Schema):
    """Schema for user login (alternative to OAuth2PasswordRequestForm)."""
    email: EmailStr
    password: str


class Token(Schema):
    """JWT token response."""
    access_token: str
    token_type: str = "bearer"


class TokenPair(Schema):
    """JWT token pair response (access + refresh)."""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class RefreshTokenRequest(Schema):
    """Request schema for refresh token endpoint."""
    refresh_token: str


class TokenData(Schema):
    """Token payload data."""
    user_id: UUID | None = None


class UserRead(Schema):
    """Schema for reading user information."""
    id: UUID
    email: str
    is_active: bool
    is_superuser: bool
    is_verified: bool
    created_at: datetime


class UserUpdate(Schema):
    """Schema for updating user information (admin use only)."""
    email: EmailStr | None = None
    password: str | None = Field(None, min_length=8)
    is_active: bool | None = None


class UserSelfUpdate(Schema):
    """Schema for user self-service profile update.

    Intentionally limited to email only — password changes require
    current-password verification via POST /auth/change-password, and
    is_active is an admin-only field.
    """
    email: EmailStr | None = None


class ChangePassword(Schema):
    """Schema for changing password."""
    current_password: str = Field(min_length=1, description="Current password for verification")
    new_password: str = Field(min_length=8, description="New password must be at least 8 characters")


class VerifyEmail(Schema):
    """Schema for email verification."""
    token: str = Field(min_length=1, description="Email verification token")


class ResendVerificationEmail(Schema):
    """Schema for resending verification email."""
    email: EmailStr = Field(description="Email address to resend verification to")
    language: EmailLanguage = Field(default="en", description="Language of the email sent")


class RequestPasswordReset(Schema):
    """Schema for requesting password reset."""
    email: EmailStr = Field(description="Email address to send password reset link")
    language: EmailLanguage = Field(default="en", description="Language of the email sent")


class ResetPassword(Schema):
    """Schema for resetting password with token."""
    token: str = Field(min_length=1, description="Password reset token")
    new_password: str = Field(min_length=8, description="New password must be at least 8 characters")
