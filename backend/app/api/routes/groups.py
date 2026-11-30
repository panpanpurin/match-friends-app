from fastapi import APIRouter, status

from app.api.deps import (
    AdminUser,
    CurrentUser,
    GroupPageQuery,
    GroupServiceDep,
    MessageQuery,
    MessageServiceDep,
    PathId,
)
from app.models import GroupMessage
from app.schemas.common import Page
from app.schemas.group import GroupDetailOut, GroupIn, GroupOut
from app.schemas.message import GroupMessageOut, MessageIn

router = APIRouter(prefix="/groups", tags=["groups"])


@router.get("")
def list_groups(
    params: GroupPageQuery, user: CurrentUser, groups: GroupServiceDep
) -> Page[GroupOut]:
    items, total = groups.search(
        user, params.search, params.preference_id, params.limit, params.offset
    )
    return Page(items=items, total=total)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_group(data: GroupIn, admin: AdminUser, groups: GroupServiceDep) -> GroupOut:
    return groups.create(admin, data.name, data.preference_ids)


@router.get("/{group_id}")
def get_group(group_id: PathId, user: CurrentUser, groups: GroupServiceDep) -> GroupDetailOut:
    return groups.detail(user, group_id)


@router.put("/{group_id}")
def update_group(
    group_id: PathId, data: GroupIn, admin: AdminUser, groups: GroupServiceDep
) -> GroupOut:
    return groups.update(admin, group_id, data.name, data.preference_ids)


@router.delete("/{group_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_group(group_id: PathId, _: AdminUser, groups: GroupServiceDep) -> None:
    groups.delete(group_id)


@router.put("/{group_id}/members/me", status_code=status.HTTP_204_NO_CONTENT)
def join_group(group_id: PathId, user: CurrentUser, groups: GroupServiceDep) -> None:
    groups.join(user, group_id)


@router.delete("/{group_id}/members/me", status_code=status.HTTP_204_NO_CONTENT)
def leave_group(group_id: PathId, user: CurrentUser, groups: GroupServiceDep) -> None:
    groups.leave(user, group_id)


@router.get("/{group_id}/messages", response_model=list[GroupMessageOut])
def list_group_messages(
    group_id: PathId, params: MessageQuery, user: CurrentUser, messages: MessageServiceDep
) -> list[GroupMessage]:
    return messages.list_group(user, group_id, params.limit, params.before_id)


@router.post(
    "/{group_id}/messages", status_code=status.HTTP_201_CREATED, response_model=GroupMessageOut
)
def send_group_message(
    group_id: PathId, data: MessageIn, user: CurrentUser, messages: MessageServiceDep
) -> GroupMessage:
    return messages.send_group(user, group_id, data.body)
