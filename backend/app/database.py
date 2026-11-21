from collections.abc import AsyncGenerator
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase
from .config import get_settings


class Base(DeclarativeBase):
    pass


settings = get_settings()
engine = create_async_engine(settings.database_url, echo=False, future=True)
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        yield session


async def init_db() -> None:
    from . import models  # noqa: F401

    async with engine.connect() as conn:
        sqlite = conn.dialect.name == "sqlite"
        if sqlite:
            await conn.exec_driver_sql("PRAGMA foreign_keys=OFF")
            await conn.commit()
        try:
            async with conn.begin():
                await conn.run_sync(Base.metadata.create_all)
                await conn.run_sync(_make_measurement_scores_nullable)
                await conn.run_sync(_ensure_program_participant_attended_at)
                await conn.run_sync(_ensure_message_recipient_barangay_id)
                await conn.run_sync(_ensure_user_onboarding_columns)
        finally:
            if sqlite:
                await conn.exec_driver_sql("PRAGMA foreign_keys=ON")
                await conn.commit()


def _make_measurement_scores_nullable(connection) -> None:
    """One-time schema migration: e-OPT categories have no numeric Z-scores."""
    from sqlalchemy import MetaData, inspect
    from sqlalchemy.schema import CreateTable
    from .models import Measurement

    inspector = inspect(connection)
    if not inspector.has_table("measurements"):
        return
    columns = {column["name"]: column for column in inspector.get_columns("measurements")}
    score_columns = ("waz", "haz", "whz")
    audit_columns = ("measurement_position", "has_bilateral_edema")
    scores_are_nullable = all(columns.get(name, {}).get("nullable", True) for name in score_columns)
    audit_columns_exist = all(name in columns for name in audit_columns)
    if scores_are_nullable and audit_columns_exist:
        return

    if connection.dialect.name == "postgresql":
        for name in score_columns:
            connection.exec_driver_sql(f"ALTER TABLE measurements ALTER COLUMN {name} DROP NOT NULL")
        if "measurement_position" not in columns:
            connection.exec_driver_sql(
                "ALTER TABLE measurements ADD COLUMN measurement_position VARCHAR(20) NOT NULL DEFAULT 'standing'"
            )
        if "has_bilateral_edema" not in columns:
            connection.exec_driver_sql(
                "ALTER TABLE measurements ADD COLUMN has_bilateral_edema BOOLEAN NOT NULL DEFAULT FALSE"
            )
        return

    if connection.dialect.name != "sqlite":
        raise RuntimeError(
            "The e-OPT migration needs a nullable-score migration for this database dialect."
        )

    old_names = [column["name"] for column in inspector.get_columns("measurements")]
    migration_metadata = MetaData()
    # Clone the directly referenced tables into the migration metadata so
    # SQLAlchemy can resolve the Measurement foreign-key targets while
    # compiling the temporary table's CREATE statement.
    for foreign_key in Measurement.__table__.foreign_keys:
        foreign_key.column.table.to_metadata(migration_metadata)
    temporary = Measurement.__table__.to_metadata(
        migration_metadata,
        name="measurements_eopt_migration",
    )
    connection.exec_driver_sql(str(CreateTable(temporary).compile(dialect=connection.dialect)))
    common_names = [name for name in old_names if name in temporary.c]
    quoted = ", ".join(f'"{name}"' for name in common_names)
    connection.exec_driver_sql(
        f"INSERT INTO measurements_eopt_migration ({quoted}) SELECT {quoted} FROM measurements"
    )
    connection.exec_driver_sql("DROP TABLE measurements")
    connection.exec_driver_sql(
        "ALTER TABLE measurements_eopt_migration RENAME TO measurements"
    )
    for index in Measurement.__table__.indexes:
        index.create(connection, checkfirst=True)


def _ensure_program_participant_attended_at(connection) -> None:
    """Add an explicit check-in timestamp so old auto-attended rows become pending."""
    from sqlalchemy import inspect

    inspector = inspect(connection)
    if not inspector.has_table("program_participants"):
        return
    columns = {column["name"] for column in inspector.get_columns("program_participants")}
    if "attended_at" in columns:
        return
    if connection.dialect.name == "postgresql":
        connection.exec_driver_sql(
            "ALTER TABLE program_participants ADD COLUMN attended_at TIMESTAMP WITH TIME ZONE"
        )
    elif connection.dialect.name == "sqlite":
        connection.exec_driver_sql(
            "ALTER TABLE program_participants ADD COLUMN attended_at DATETIME"
        )
    else:
        raise RuntimeError("Program attendance timestamps need a migration for this database dialect.")


def _ensure_message_recipient_barangay_id(connection) -> None:
    """Add a separate barangay target for messages; recipient_id targets users."""
    from sqlalchemy import inspect

    inspector = inspect(connection)
    if not inspector.has_table("messages"):
        return
    columns = {column["name"] for column in inspector.get_columns("messages")}
    if "recipient_barangay_id" in columns:
        return

    if connection.dialect.name == "postgresql":
        connection.exec_driver_sql(
            "ALTER TABLE messages ADD COLUMN recipient_barangay_id UUID REFERENCES barangays(id)"
        )
    elif connection.dialect.name == "sqlite":
        connection.exec_driver_sql(
            "ALTER TABLE messages ADD COLUMN recipient_barangay_id CHAR(32) REFERENCES barangays(id)"
        )
    else:
        raise RuntimeError("Message barangay recipients need a migration for this database dialect.")


def _ensure_user_onboarding_columns(connection) -> None:
    """Add profile and first-login credential state to existing user tables."""
    from sqlalchemy import inspect

    inspector = inspect(connection)
    if not inspector.has_table("users"):
        return
    columns = {column["name"] for column in inspector.get_columns("users")}
    column_definitions = {
        "first_name": "VARCHAR(100)",
        "last_name": "VARCHAR(100)",
        "phone_number": "VARCHAR(40)",
        "address": "VARCHAR(255)",
        "must_change_password": "BOOLEAN NOT NULL DEFAULT FALSE",
        "profile_completed": "BOOLEAN NOT NULL DEFAULT TRUE",
    }
    for name, definition in column_definitions.items():
        if name not in columns:
            connection.exec_driver_sql(f"ALTER TABLE users ADD COLUMN {name} {definition}")
