"""Jaccard similarity between a user's preferences and those of other users or groups,
computed in the database so ranking and pagination never load every candidate."""

from sqlalchemy import Column, ColumnElement, Float, Subquery, Table, cast, func, select

from app.models import user_preferences


def preference_overlap(link: Table, owner: Column[int], viewer_id: int) -> Subquery:
    """One row per owner (user or group) that has preferences: how many it has in total
    and how many of them the viewer shares. Owners with no preferences have no row."""
    mine = select(user_preferences.c.preference_id).where(user_preferences.c.user_id == viewer_id)
    return (
        select(
            owner.label("owner_id"),
            func.count().label("total"),
            func.count().filter(link.c.preference_id.in_(mine)).label("shared"),
        )
        .group_by(owner)
        .subquery()
    )


def jaccard(overlap: Subquery, viewer_id: int) -> ColumnElement[float]:
    """Shared preferences over all distinct preferences of both sides, from 0 to 1.
    Use after an outer join on `overlap`, so owners with no preferences score 0."""
    mine_count = (
        select(func.count())
        .select_from(user_preferences)
        .where(user_preferences.c.user_id == viewer_id)
        .scalar_subquery()
    )
    shared = func.coalesce(overlap.c.shared, 0)
    union = mine_count + func.coalesce(overlap.c.total, 0) - shared
    # NULLIF turns an empty union (nobody has preferences) into NULL instead of dividing by zero.
    return func.coalesce(cast(shared, Float) / func.nullif(cast(union, Float), 0), 0.0)
