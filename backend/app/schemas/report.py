from pydantic import BaseModel


class ReportOut(BaseModel):
    users: int
    preferences: int
    groups: int
    direct_messages: int
