"""Process configuration, read once at startup."""

import os
from collections.abc import Mapping
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    internal_token: str
    bind_host: str = "127.0.0.1"
    port: int = 8081
    dev: bool = False

    @classmethod
    def from_env(cls, env: Mapping[str, str] = os.environ) -> "Settings":
        dev = env.get("LEI_DEV") == "1"
        token = env.get("INTERNAL_TOKEN", "")
        if not token:
            if not dev:
                raise SystemExit(
                    "INTERNAL_TOKEN is not set. See apps/backend/.env.example "
                    "(LEI_DEV=1 allows a local run without it)."
                )
            token = "dev"
        return cls(
            internal_token=token,
            bind_host=env.get("BIND_HOST", cls.bind_host),
            port=int(env.get("PORT", cls.port)),
            dev=dev,
        )
