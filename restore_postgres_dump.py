#!/usr/bin/env python3
"""Safely restore a PostgreSQL custom-format dump into this Compose project."""

from __future__ import annotations

import argparse
import subprocess
import sys
from datetime import datetime
from pathlib import Path
from typing import IO


PROJECT_ROOT = Path(__file__).resolve().parent
APP_SERVICES = {"backend", "bot", "client-bot"}
RESTORE_COMMAND = (
    'pg_restore --clean --if-exists --no-owner --no-acl '
    '--exit-on-error --single-transaction '
    '-U "$POSTGRES_USER" -d "$POSTGRES_DB"'
)
BACKUP_COMMAND = 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc'


def run_compose(
    args: list[str],
    *,
    stdin: IO[bytes] | None = None,
    stdout: int | IO[bytes] | None = None,
    capture_output: bool = False,
) -> subprocess.CompletedProcess[str] | subprocess.CompletedProcess[bytes] | None:
    try:
        return subprocess.run(
            ["docker", "compose", *args],
            cwd=PROJECT_ROOT,
            stdin=stdin,
            stdout=subprocess.PIPE if capture_output else stdout,
            stderr=subprocess.PIPE if capture_output else None,
            text=capture_output,
            check=False,
        )
    except FileNotFoundError:
        print("Docker CLI was not found. Install/start Docker Desktop and retry.", file=sys.stderr)
        return None


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Back up the local Compose database, then restore a custom-format PostgreSQL dump."
    )
    parser.add_argument("dump", type=Path, help="Path to the .dump file")
    parser.add_argument(
        "--replace",
        action="store_true",
        help="Allow replacing objects in the local Compose database",
    )
    args = parser.parse_args()

    dump_path = args.dump.expanduser().resolve()
    if not dump_path.is_file():
        print(f"Dump file not found: {dump_path}", file=sys.stderr)
        return 2

    if not args.replace:
        print(
            "Restore replaces objects in the local Compose database. "
            "Re-run with --replace after confirming the target.",
            file=sys.stderr,
        )
        return 2

    if not sys.stdin.isatty():
        print("Run this command in an interactive terminal to confirm the restore.", file=sys.stderr)
        return 2

    print(f"Dump: {dump_path} ({dump_path.stat().st_size:,} bytes)")
    try:
        confirmation = input(
            "This replaces data in the local Compose database. Type RESTORE to continue: "
        )
    except EOFError:
        print("\nConfirmation was not received; cancelled.", file=sys.stderr)
        return 2
    if confirmation != "RESTORE":
        print("Cancelled; database was not changed.")
        return 1

    running = run_compose(["ps", "--services", "--status", "running"], capture_output=True)
    if running is None or running.returncode != 0:
        if running is not None and running.stderr:
            print(running.stderr, file=sys.stderr)
        return 1

    running_services = set(running.stdout.splitlines())
    active_apps = sorted(running_services & APP_SERVICES)
    if active_apps:
        print(
            "Stop application services before restoring to prevent writes during import:\n"
            "  docker compose stop " + " ".join(active_apps),
            file=sys.stderr,
        )
        return 1
    if "db" not in running_services:
        print("PostgreSQL is not running. Start it with: docker compose up -d db", file=sys.stderr)
        return 1

    with dump_path.open("rb") as dump_file:
        validation = run_compose(
            ["exec", "-T", "db", "pg_restore", "--list"],
            stdin=dump_file,
            stdout=subprocess.DEVNULL,
        )
    if validation is None or validation.returncode != 0:
        print("The dump could not be validated by pg_restore; database was not changed.", file=sys.stderr)
        return 1

    backup_dir = Path.home() / "millex-db-backups"
    backup_dir.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    backup_path = backup_dir / f"before-restore-{timestamp}.dump"
    try:
        with backup_path.open("xb") as backup_file:
            backup_result = run_compose(
                ["exec", "-T", "db", "sh", "-c", BACKUP_COMMAND],
                stdout=backup_file,
            )
    except OSError as error:
        print(f"Could not create pre-restore backup: {error}", file=sys.stderr)
        return 1

    if backup_result is None or backup_result.returncode != 0 or backup_path.stat().st_size == 0:
        print("Pre-restore database backup failed; restore was not started.", file=sys.stderr)
        return 1
    print(f"Pre-restore backup saved to: {backup_path}")

    with dump_path.open("rb") as dump_file:
        restore_result = run_compose(
            ["exec", "-T", "db", "sh", "-c", RESTORE_COMMAND],
            stdin=dump_file,
        )

    if restore_result is None or restore_result.returncode != 0:
        print(
            "Restore failed. The pre-restore backup is preserved at "
            f"{backup_path}. Do not start the app until the database state is checked.",
            file=sys.stderr,
        )
        return 1

    print("Restore completed successfully.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
