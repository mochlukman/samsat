def normalize_kdgroup(value: str) -> str:
    return value.strip().lower()


def normalize_kdgroup_optional(value: str | None) -> str | None:
    if value is None:
        return None
    return normalize_kdgroup(value)

