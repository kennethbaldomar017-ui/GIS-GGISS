from uuid import uuid4

from sqlalchemy import event, inspect, select
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import NO_VALUE

from sqlalchemy.ext.asyncio import AsyncSession
from ..models import ActivityLog
from ..models.entities import (
    ActivityLogType, Alert, Child, HomeVisit, MalnutritionCase, Measurement,
    NutritionProgram, ProgramParticipant, ProgramSession, Purok, Referral,
)


_RESOURCE_NAMES = {
    "Child": "children",
    "Measurement": "measurements",
    "Referral": "referrals",
    "Alert": "alerts",
    "Report": "reports",
    "HomeVisit": "home_visits",
    "Household": "households",
    "Purok": "puroks",
    "Barangay": "barangays",
    "NutritionProgram": "nutrition_programs",
    "ProgramSession": "program_sessions",
    "ProgramParticipant": "program_participants",
    "User": "users",
    "CalendarEvent": "calendar_events",
    "CaseActionPlan": "case_action_plans",
    "MalnutritionCase": "malnutrition_cases",
    "CaseStatusHistory": "case_status_history",
    "BulkImportJob": "imports",
    "SystemSetting": "system_settings",
    "Message": "messages",
    "Notification": "notifications",
    "SecurityAlert": "security_alerts",
    "LocationAccuracy": "location_accuracy",
    "ProjectBudget": "project_budgets",
    "ActivityLog": "activity_logs",
}
_IGNORED_FIELDS = {"created_at", "updated_at", "last_login", "failed_login_attempts", "locked_until"}
_BARANGAY_RELATIONSHIPS = {
    "Household": ("purok",),
    "Measurement": ("child",),
    "Alert": ("child",),
    "Referral": ("child",),
    "HomeVisit": ("child",),
    "NutritionProgram": ("purok",),
    "ProgramSession": ("purok", "program"),
    "ProgramParticipant": ("child", "session"),
    "CalendarEvent": ("purok",),
    "CaseActionPlan": ("case",),
    "CaseStatusHistory": ("case",),
}
_EXPLICITLY_AUDITED = {
    "Child", "Referral", "NutritionProgram", "ProgramSession",
    "MalnutritionCase", "CaseActionPlan", "CaseStatusHistory",
}


@event.listens_for(Session, "before_flush")
def _audit_database_changes(session: Session, flush_context, instances) -> None:
    """Capture successful authenticated ORM writes across API workflows."""
    actor = session.info.get("activity_actor")
    if not actor:
        return
    user_id, actor_barangay_id = actor
    explicit = session.info.get("explicit_activity_resources", set())

    changes = (
        (session.new, "CREATE"),
        (session.dirty, "UPDATE"),
        (session.deleted, "DELETE"),
    )
    for collection, verb in changes:
        for obj in list(collection):
            if isinstance(obj, ActivityLog):
                continue
            model_name = type(obj).__name__
            # These workflows write a more descriptive event themselves.
            if model_name in _EXPLICITLY_AUDITED:
                continue
            resource_type = _RESOURCE_NAMES.get(model_name, model_name.lower())
            object_id = getattr(obj, "id", None)
            if verb == "CREATE" and object_id is None and hasattr(obj, "id"):
                object_id = uuid4()
                obj.id = object_id
            resource_id = str(object_id) if object_id is not None else None
            if resource_id and (resource_type, resource_id) in explicit:
                continue
            if verb == "UPDATE":
                state = inspect(obj)
                changed_fields = [
                    attr.key for attr in state.attrs
                    if attr.key not in _IGNORED_FIELDS and attr.history.has_changes()
                ]
                if not changed_fields:
                    continue
            elif verb == "CREATE":
                changed_fields = []
            else:
                changed_fields = []

            barangay_id = getattr(obj, "barangay_id", None)
            if barangay_id is None:
                state = inspect(obj)
                for relationship_name in _BARANGAY_RELATIONSHIPS.get(model_name, ()):
                    relationship_state = state.attrs[relationship_name]
                    related = relationship_state.loaded_value
                    if related is NO_VALUE or related is None:
                        continue
                    barangay_id = getattr(related, "barangay_id", None)
                    if barangay_id is None:
                        related_state = inspect(related)
                        loaded_purok = related_state.attrs["purok"].loaded_value if "purok" in related_state.attrs else NO_VALUE
                        if loaded_purok is not NO_VALUE and loaded_purok is not None:
                            barangay_id = getattr(loaded_purok, "barangay_id", None)
                    if barangay_id is not None:
                        break
            # Superadmin actions have no actor barangay. Look up the record's
            # owning barangay when its relationship was not already loaded.
            if barangay_id is None and actor_barangay_id is None:
                lookup = {
                    "Household": ("purok_id", "puroks", "barangay_id"),
                    "Measurement": ("child_id", "children", "barangay_id"),
                    "Alert": ("child_id", "children", "barangay_id"),
                    "Referral": ("child_id", "children", "barangay_id"),
                    "HomeVisit": ("child_id", "children", "barangay_id"),
                    "NutritionProgram": ("purok_id", "puroks", "barangay_id"),
                    "ProgramSession": ("purok_id", "puroks", "barangay_id"),
                    "ProgramParticipant": ("child_id", "children", "barangay_id"),
                    "CalendarEvent": ("purok_id", "puroks", "barangay_id"),
                    "CaseActionPlan": ("case_id", "malnutrition_cases", "barangay_id"),
                    "CaseStatusHistory": ("case_id", "malnutrition_cases", "barangay_id"),
                }.get(model_name)
                if lookup:
                    foreign_key, target_table, target_column = lookup
                    related_id = getattr(obj, foreign_key, None)
                    table = obj.metadata.tables[target_table]
                    if related_id is not None:
                        barangay_id = session.connection().execute(
                            select(table.c[target_column]).where(table.c.id == related_id)
                        ).scalar_one_or_none()
            barangay_id = barangay_id or actor_barangay_id
            session.add(ActivityLog(
                user_id=user_id,
                barangay_id=barangay_id,
                action_type=ActivityLogType.other,
                action=f"{verb}_{model_name.upper()}",
                resource_type=resource_type,
                resource_id=resource_id,
                details={"changed_fields": changed_fields} if changed_fields else {},
            ))


async def log_activity(db: AsyncSession, user_id, action: str, resource_type: str | None = None, resource_id: str | None = None, details: dict | None = None, ip_address: str | None = None):
    actor = db.sync_session.info.get("activity_actor")
    barangay_id = actor[1] if actor else None
    if barangay_id is None and resource_id:
        try:
            from uuid import UUID
            target_id = UUID(str(resource_id))
            resource_queries = {
                "children": select(Child.barangay_id).where(Child.id == target_id),
                "malnutrition_cases": select(MalnutritionCase.barangay_id).where(MalnutritionCase.id == target_id),
                "puroks": select(Purok.barangay_id).where(Purok.id == target_id),
                "alerts": select(Child.barangay_id).join(Alert, Alert.child_id == Child.id).where(Alert.id == target_id),
                "referrals": select(Child.barangay_id).join(Referral, Referral.child_id == Child.id).where(Referral.id == target_id),
                "measurements": select(Child.barangay_id).join(Measurement, Measurement.child_id == Child.id).where(Measurement.id == target_id),
                "home_visits": select(Child.barangay_id).join(HomeVisit, HomeVisit.child_id == Child.id).where(HomeVisit.id == target_id),
                "nutrition_programs": select(Purok.barangay_id).join(NutritionProgram, NutritionProgram.purok_id == Purok.id).where(NutritionProgram.id == target_id),
                "program_sessions": select(Purok.barangay_id).join(ProgramSession, ProgramSession.purok_id == Purok.id).where(ProgramSession.id == target_id),
                "program_participants": select(Child.barangay_id).join(ProgramParticipant, ProgramParticipant.child_id == Child.id).where(ProgramParticipant.id == target_id),
            }
            query = resource_queries.get(resource_type or "")
            if query is not None:
                barangay_id = await db.scalar(query)
        except (ValueError, TypeError):
            pass
    if resource_type and resource_id:
        db.sync_session.info.setdefault("explicit_activity_resources", set()).add((resource_type, str(resource_id)))
    db.add(ActivityLog(
        user_id=user_id,
        barangay_id=barangay_id,
        action_type=ActivityLogType.other,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        details=details or {},
        ip_address=ip_address,
    ))
