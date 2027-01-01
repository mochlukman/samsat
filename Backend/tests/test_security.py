from app.core.security import hash_password, is_password_hash, verify_password


def test_hash_password_returns_bcrypt_hash():
    password = "s3cret"
    hashed = hash_password(password)

    assert hashed != password
    assert is_password_hash(hashed)
    assert verify_password(password, hashed)


def test_hash_password_with_long_input_still_verifies():
    password = "a" * 100
    hashed = hash_password(password)

    assert is_password_hash(hashed)
    assert verify_password(password, hashed)
    assert not verify_password("wrong", hashed)
