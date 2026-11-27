"""Maintenance commands, run as `python -m app.cli COMMAND`:

- `create-admin NAME`: creates an administrator (asks for the password).
- `reset-two-factor NAME`: turns off two-step login for someone who lost their phone
  and recovery codes. Check who is asking first.
- `seed`: demo data for development.
"""

import argparse
import getpass
import os
import sys

from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_engine
from app.core.errors import AppError
from app.models import Group, User
from app.repositories.user_repository import UserRepository
from app.schemas.user import RegisterIn
from app.services.auth_service import AuthService
from app.services.preference_service import PreferenceService

DEMO_PASSWORD = "demo12345"  # noqa: S105 - development data only
DEMO_PREFERENCES = ["Action", "Anime", "Books", "Games", "Horror", "Music", "Romance"]
DEMO_USERS = {
    "alice": ["Anime", "Games", "Music"],
    "bob": ["Games", "Action", "Horror"],
    "carol": ["Books", "Romance", "Music"],
    "dave": ["Anime", "Games"],
}
DEMO_GROUPS = {
    "Game Night": ["Games", "Action"],
    "Book Club": ["Books", "Romance"],
    "Otaku Corner": ["Anime", "Games", "Music"],
    "Scary Movies": ["Horror"],
}


def create_admin(session: Session, username: str) -> None:
    password = os.environ.get("ADMIN_PASSWORD") or getpass.getpass("Password: ")
    data = RegisterIn(username=username, password=password)
    AuthService(session).register(data.username, data.password, is_admin=True)
    print(f"Admin '{username}' created.")


def reset_two_factor(session: Session, username: str) -> None:
    user = UserRepository(session).get_by_username(username)
    if user is None:
        sys.exit(f"No user named '{username}'.")
    user.totp_enabled = False
    user.totp_secret = None
    user.totp_last_step = None
    user.recovery_code_hashes = []
    user.token_version += 1
    session.commit()
    print(f"Two-step login turned off for '{user.username}'; their sessions were ended.")


def seed(session: Session) -> None:
    if get_settings().is_production:
        sys.exit("Refusing to create demo accounts in production.")
    if UserRepository(session).count():
        print("The database already has users, nothing to seed.")
        return

    preferences = {p.name: p for p in PreferenceService(session).replace_all(DEMO_PREFERENCES)}
    auth = AuthService(session)
    users: dict[str, User] = {}
    for username, liked in DEMO_USERS.items():
        users[username] = auth.register(username, DEMO_PASSWORD)
        users[username].preferences = [preferences[name] for name in liked]
    auth.register("admin", DEMO_PASSWORD, is_admin=True)
    for name, topics in DEMO_GROUPS.items():
        session.add(Group(name=name, preferences=[preferences[topic] for topic in topics]))
    session.commit()
    print(f"Created users admin, {', '.join(users)} (password: {DEMO_PASSWORD}).")


def main() -> None:
    parser = argparse.ArgumentParser(prog="app.cli")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("create-admin").add_argument("username")
    commands.add_parser("reset-two-factor").add_argument("username")
    commands.add_parser("seed")
    args = parser.parse_args()

    with Session(get_engine(), expire_on_commit=False) as session:
        try:
            if args.command == "create-admin":
                create_admin(session, args.username)
            elif args.command == "reset-two-factor":
                reset_two_factor(session, args.username)
            else:
                seed(session)
        except (AppError, ValidationError) as error:
            sys.exit(str(error))


if __name__ == "__main__":
    main()
