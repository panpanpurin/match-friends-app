from fastapi import APIRouter, status

from app.api.deps import AdminUser, CurrentUser, PageQuery, PathId, UserServiceDep
from app.schemas.common import Page
from app.schemas.user import UserOut

router = APIRouter(prefix="/users", tags=["users"])


@router.get("")
def list_users(params: PageQuery, user: CurrentUser, users: UserServiceDep) -> Page[UserOut]:
    items, total = users.search(user, params.search, params.limit, params.offset)
    return Page(items=[UserOut.model_validate(item) for item in items], total=total)


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(user_id: PathId, admin: AdminUser, users: UserServiceDep) -> None:
    users.delete(admin, user_id)
