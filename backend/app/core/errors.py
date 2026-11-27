"""Domain errors. `code` is stable: the frontend uses it to pick a translated message."""

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy.exc import DataError, IntegrityError


class AppError(Exception):
    status_code = 400
    headers: dict[str, str] | None = None

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


class TooManyRequestsError(AppError):
    status_code = 429

    def __init__(self, code: str, message: str, retry_after: int) -> None:
        super().__init__(code, message)
        self.headers = {"Retry-After": str(retry_after)}


class UnauthorizedError(AppError):
    status_code = 401


class ForbiddenError(AppError):
    status_code = 403


class NotFoundError(AppError):
    status_code = 404


class ConflictError(AppError):
    status_code = 409


def _response(
    status_code: int, code: str, message: str, headers: dict[str, str] | None = None
) -> JSONResponse:
    content = {"code": code, "message": message}
    return JSONResponse(status_code=status_code, content=content, headers=headers)


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    def handle_app_error(_: Request, error: AppError) -> JSONResponse:
        return _response(error.status_code, error.code, error.message, error.headers)

    # Safety nets for races and unstorable input (such as NUL bytes in text).
    @app.exception_handler(IntegrityError)
    def handle_integrity_error(_: Request, __: IntegrityError) -> JSONResponse:
        return _response(409, "conflict", "The data changed in the meantime, try again.")

    @app.exception_handler(DataError)
    def handle_data_error(_: Request, __: DataError) -> JSONResponse:
        return _response(422, "invalid_data", "The submitted data is not valid.")
