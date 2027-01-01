from typing import List

from app.core.security import is_password_hash, verify_password
from app.domain.entities.user import User
from app.usecases.user_usecase import UserUseCase


class FakeUserRepository:
    def __init__(self) -> None:
        self._users: dict[int, User] = {}
        self._next_id = 1

    def get_all(self) -> List[User]:
        return list(self._users.values())

    def get_by_id(self, user_id: int) -> User | None:
        return self._users.get(user_id)

    def create(self, user: User) -> User:
        user_id = self._next_id
        self._next_id += 1
        created = User(
            id=user_id,
            username=user.username,
            email=user.email,
            password_hash=user.password_hash,
            full_name=user.full_name,
            is_active=user.is_active,
        )
        self._users[user_id] = created
        return created

    def update(self, user_id: int, user: User) -> User | None:
        if user_id not in self._users:
            return None
        updated = User(
            id=user_id,
            username=user.username,
            email=user.email,
            password_hash=user.password_hash,
            full_name=user.full_name,
            is_active=user.is_active,
        )
        self._users[user_id] = updated
        return updated

    def delete(self, user_id: int) -> bool:
        return self._users.pop(user_id, None) is not None


def test_create_user_hashes_password_and_sets_active():
    repo = FakeUserRepository()
    usecase = UserUseCase(repo)

    created = usecase.create_user(
        username="demo",
        email="demo@example.com",
        password="secret",
        full_name="Demo User",
    )

    assert created.id == 1
    assert created.is_active is True
    assert is_password_hash(created.password_hash)
    assert verify_password("secret", created.password_hash)


def test_update_and_delete_user():
    repo = FakeUserRepository()
    usecase = UserUseCase(repo)
    created = usecase.create_user(
        username="demo",
        email="demo@example.com",
        password="secret",
        full_name=None,
    )

    updated = usecase.update_user(
        created.id,
        User(
            id=created.id,
            username="updated",
            email="updated@example.com",
            password_hash=created.password_hash,
            full_name="Updated",
            is_active=True,
        ),
    )

    assert updated is not None
    assert updated.username == "updated"

    assert usecase.delete_user(created.id) is True
    assert usecase.get_user(created.id) is None
