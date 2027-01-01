# app/core/error_handlers.py
from fastapi import Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from app.core.exceptions import (
    AccessDeniedError,
    UnprocessableEntityError,
    NotFoundError,
    DatabaseConflictError,
    UnauthorizedError,
)
from pydantic import ValidationError

async def custom_validation_exception_handler(
    request: Request, exc: RequestValidationError | ValidationError
):
    field_errors = []

    for error in exc.errors():
        field_name = error["loc"][-1] if error["loc"] else "unknown"
        field_errors.append({"field": str(field_name), "message": error["msg"]})

    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "status": "fail",
            "message": "Request validation failed",
            "errors": field_errors,
        },
    )

async def unprocessable_entity_handler(
    request: Request, exc: UnprocessableEntityError
):
    field_errors = [
        {"field": field, "message": msg} for field, msg in exc.field_errors.items()
    ]

    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "status": "fail",
            "message": exc.message,
            "errors": field_errors,
        },
    )

async def not_found_exception_handler(request: Request, exc: NotFoundError):
    return JSONResponse(
        status_code=status.HTTP_404_NOT_FOUND,
        content={
            "status": "fail",
            "message": exc.message,
            "error_code": "RESOURCE_NOT_FOUND"
        },
    )

async def conflict_exception_handler(request: Request, exc: DatabaseConflictError):
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content={
            "status": "fail",
            "message": exc.message,
            "error_code": "DATA_CONFLICT"
        },
    )

async def access_denied_exception_handler(request: Request, exc: AccessDeniedError):
    return JSONResponse(
        status_code=status.HTTP_403_FORBIDDEN,
        content={
            "status": "fail",
            "message": exc.message,
            "detail": exc.message,
            "error_code": "ACCESS_FORBIDDEN",
        },
    )

async def unauthorized_exception_handler(request: Request, exc: UnauthorizedError):
    return JSONResponse(
        status_code=status.HTTP_401_UNAUTHORIZED,
        content={
            "status": "fail",
            "message": exc.message,
            "error_code": "AUTHENTICATION_REQUIRED",
        },
    )

def register_exception_handlers(app):
    """Utility function to register all custom handlers to the app instance."""
    app.add_exception_handler(RequestValidationError, custom_validation_exception_handler)
    app.add_exception_handler(UnprocessableEntityError, unprocessable_entity_handler)
    app.add_exception_handler(NotFoundError, not_found_exception_handler)
    app.add_exception_handler(ValidationError, custom_validation_exception_handler)
    app.add_exception_handler(DatabaseConflictError, conflict_exception_handler)
    app.add_exception_handler(AccessDeniedError, access_denied_exception_handler)
    app.add_exception_handler(UnauthorizedError, unauthorized_exception_handler)