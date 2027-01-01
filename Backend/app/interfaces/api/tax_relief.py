from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.infrastructure.repositories.tax_relief_repository_impl import (
    TaxReliefRepositoryImpl,
)
from app.schemas.tax_relief_schema import (
    TaxReliefProgramCreate,
    TaxReliefProgramResponse,
    TaxReliefProgramUpdate,
    TaxReliefRuleCreate,
    TaxReliefRuleResponse,
    TaxReliefRuleUpdate,
)
from app.usecases.tax_relief_usecase import TaxReliefUseCase


router = APIRouter(prefix="/api/v1/tax-relief", tags=["Tax Relief"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db)):
    return TaxReliefUseCase(TaxReliefRepositoryImpl(db))


@router.get("/programs", response_model=list[TaxReliefProgramResponse])
def get_programs(
    active: bool | None = Query(default=None),
    uc: TaxReliefUseCase = Depends(get_usecase),
):
    return uc.get_programs(active)


@router.post(
    "/programs",
    response_model=TaxReliefProgramResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_program(
    payload: TaxReliefProgramCreate,
    uc: TaxReliefUseCase = Depends(get_usecase),
):
    return uc.create_program(payload.model_dump())


@router.get("/programs/{program_id}", response_model=TaxReliefProgramResponse)
def get_program(program_id: int, uc: TaxReliefUseCase = Depends(get_usecase)):
    program = uc.get_program(program_id)
    if program is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Program not found")
    return program


@router.put("/programs/{program_id}", response_model=TaxReliefProgramResponse)
def update_program(
    program_id: int,
    payload: TaxReliefProgramUpdate,
    uc: TaxReliefUseCase = Depends(get_usecase),
):
    try:
        program = uc.update_program(program_id, payload.model_dump(exclude_unset=True))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    if program is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Program not found")
    return program


@router.delete("/programs/{program_id}")
def delete_program(
    program_id: int,
    updated_by: str | None = Query(default=None, max_length=50),
    uc: TaxReliefUseCase = Depends(get_usecase),
):
    if not uc.deactivate_program(program_id, updated_by):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Program not found")
    return {"message": "Program deactivated"}


@router.post(
    "/programs/{program_id}/rules",
    response_model=TaxReliefRuleResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_rule(
    program_id: int,
    payload: TaxReliefRuleCreate,
    uc: TaxReliefUseCase = Depends(get_usecase),
):
    rule = uc.create_rule(program_id, payload.model_dump())
    if rule is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Program not found")
    return rule


@router.get("/rules/{rule_id}", response_model=TaxReliefRuleResponse)
def get_rule(rule_id: int, uc: TaxReliefUseCase = Depends(get_usecase)):
    rule = uc.get_rule(rule_id)
    if rule is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rule not found")
    return rule


@router.put("/rules/{rule_id}", response_model=TaxReliefRuleResponse)
def update_rule(
    rule_id: int,
    payload: TaxReliefRuleUpdate,
    uc: TaxReliefUseCase = Depends(get_usecase),
):
    try:
        rule = uc.update_rule(rule_id, payload.model_dump(exclude_unset=True))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    if rule is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rule not found")
    return rule


@router.delete("/rules/{rule_id}")
def delete_rule(
    rule_id: int,
    updated_by: str | None = Query(default=None, max_length=50),
    uc: TaxReliefUseCase = Depends(get_usecase),
):
    if not uc.deactivate_rule(rule_id, updated_by):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rule not found")
    return {"message": "Rule deactivated"}