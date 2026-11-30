from fastapi import APIRouter

from app.api.deps import AdminUser, PageQuery, ReportServiceDep, UserServiceDep
from app.schemas.common import Page
from app.schemas.report import ReportOut
from app.schemas.user import AdminUserOut

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/report")
def get_report(_: AdminUser, reports: ReportServiceDep) -> ReportOut:
    return reports.generate()


@router.get("/users")
def list_all_users(params: PageQuery, _: AdminUser, users: UserServiceDep) -> Page[AdminUserOut]:
    """Every account, including the admin's own and people the admin blocked."""
    items, total = users.search_all(params.search, params.limit, params.offset)
    return Page(items=[AdminUserOut.model_validate(item) for item in items], total=total)
