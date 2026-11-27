from fastapi import APIRouter

from app.api.deps import AdminUser, ReportServiceDep
from app.schemas.report import ReportOut

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/report")
def get_report(_: AdminUser, reports: ReportServiceDep) -> ReportOut:
    return reports.generate()
