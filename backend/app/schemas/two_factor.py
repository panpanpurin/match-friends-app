from pydantic import BaseModel, Field

from app.schemas.user import UserOut


class TwoFactorCodeIn(BaseModel):
    """A 6-digit code from the authenticator app, or a recovery code."""

    code: str = Field(min_length=1, max_length=20)


class TwoFactorSetupIn(BaseModel):
    password: str = Field(max_length=128)


class TwoFactorDisableIn(TwoFactorCodeIn):
    password: str = Field(max_length=128)


class TwoFactorSetupOut(BaseModel):
    secret: str
    otpauth_uri: str
    qr_svg: str


class RecoveryCodesOut(BaseModel):
    recovery_codes: list[str]


class LoginOut(BaseModel):
    """`user` is null while the second step is still needed."""

    two_factor_required: bool
    user: UserOut | None
