"""The 18 ViewSets of `api/views.py`, written as data plus hooks: fields (api/serializers.py), filters
(api/filters.py), ordering, lookups and the model behaviour each one runs.
"""

import datetime
import secrets

from sqlalchemy import func, select

from . import compat, core, drf, schema as m
from .clock import now
from .drf import (
    BooleanField,
    CharField,
    ChoiceField,
    DateField,
    DateTimeField,
    DurationField,
    EmailField,
    FieldError,
    FloatField,
    JSONField,
    PrimaryKeyField,
    SlugField,
    TagListField,
    TimeField,
    URLField,
    regex_validator,
)
from .settings import CAREGIVER_GROUP_NAME


class Filter:
    """A django-filter filter: kind is number, char, choice, bool, date, time, iso, child, user, tags."""

    def __init__(self, name, kind, column=None, op="exact", choices=None):
        self.name, self.kind, self.column, self.op, self.choices = name, kind, column or name, op, choices


class Resource:
    prefix = ""
    model = None
    app_label = "core"
    perm_model = ""  # the model name in permission codenames
    object_name = ""  # Model._meta.object_name, used by Http404
    event_name = None  # Model.model_name for webhook events (None: not watched)
    lookup = "pk"
    ordering = ()
    ordering_fields = ()
    filters = ()
    taggable = False
    ct_model = None
    methods_list = ("GET", "POST")
    methods_detail = ("GET", "PUT", "PATCH", "DELETE")
    actions = {}

    def fields(self, db, req):
        raise NotImplementedError

    def represent(self, db, row):
        raise NotImplementedError

    def base_query(self, db):
        return select(self.model)

    def clean(self, db, values, instance):
        """The model's clean(), on the values the instance would have."""

    def before_save(self, db, values, instance):
        """Model.save(): values it computes."""

    def validate(self, db, req, attrs, instance, partial):
        """The serializer's validate(); returns attrs."""
        values = self.merged(attrs, instance)
        self.clean(db, values, instance)
        return attrs

    def merged(self, attrs, instance):
        cols = {c.key: getattr(instance, c.key) for c in self.model.__table__.columns} if instance is not None else {}
        cols.update({k: v for k, v in attrs.items() if k != "tags"})
        return cols


# --- common field builders -------------------------------------------------------------------------------------------


def child_lookup(db):
    return lambda pk: db.get(m.CoreChild, pk)


def child_field(db, **kw):
    return PrimaryKeyField(child_lookup(db), **kw).bind("child")


def tags_field(db, req, ct_model):
    f = TagListField(required=False).bind("tags")
    f.ct_model = ct_model
    return f


def notes_field():
    return CharField(required=False, allow_blank=True, allow_null=True).bind("notes")


def represent_child_id(row):
    return row.child_id


DT = DateTimeField()
D = DateField()
DUR = DurationField()


# --- core entries ----------------------------------------------------------------------------------------------------


class CoreEntry(Resource):
    """CoreModelSerializer and TaggableSerializer."""

    taggable = True

    def ct(self, db):
        return core.content_type_id(db, "core", self.ct_model)

    def own_fields(self, db, req):
        return []

    def fields(self, db, req):
        fs = [drf.IntegerField(read_only=True).bind("id"), child_field(db)] + self.own_fields(db, req)
        if self.taggable:
            fs.append(tags_field(db, req, self.ct_model))
        return fs


DATE_FIELDS = {"date"}


class GrowthEntry(CoreEntry):
    value = ""
    ordering = ("-date",)

    def own_fields(self, db, req):
        return [
            FloatField().bind(self.value),
            DateField(required=False).bind("date"),
            notes_field(),
        ]

    @property
    def filters(self):
        return (Filter("child", "child"), Filter("date", "date"))

    def clean(self, db, values, instance):
        core.validate_date(values.get("date"), "date")

    def before_save(self, db, values, instance):
        if values.get("date") is None:
            values["date"] = core.localdate()

    def represent(self, db, row):
        return {
            "id": row.id,
            "child": row.child_id,
            self.value: getattr(row, self.value),
            "date": D.to_representation(row.date),
            "notes": row.notes,
            "tags": core.tag_names(db, self.ct(db), row.id),
        }


class BMI(GrowthEntry):
    prefix, model, perm_model, object_name, event_name, ct_model = "bmi", m.CoreBmi, "bmi", "BMI", "bmi", "bmi"
    value = "bmi"
    ordering_fields = ("child", "date")


class HeadCircumference(GrowthEntry):
    prefix, model = "head-circumference", m.CoreHeadcircumference
    perm_model = ct_model = "headcircumference"
    object_name, event_name = "HeadCircumference", "head_circumference"
    value = "head_circumference"
    ordering_fields = ("date", "head_circumference")


class Height(GrowthEntry):
    prefix, model, perm_model, object_name, event_name, ct_model = "height", m.CoreHeight, "height", "Height", "height", "height"
    value = "height"
    ordering_fields = ("date", "height")


class Weight(GrowthEntry):
    prefix, model, perm_model, object_name, event_name, ct_model = "weight", m.CoreWeight, "weight", "Weight", "weight", "weight"
    value = "weight"
    ordering_fields = ("date", "weight")


def time_filters():
    return (
        Filter("child", "child"),
        Filter("date", "iso", "time"),
        Filter("date_max", "iso", "time", "lte"),
        Filter("date_min", "iso", "time", "gte"),
    )


def start_end_filters():
    return (
        Filter("child", "child"),
        Filter("end", "iso"),
        Filter("end_max", "iso", "end", "lte"),
        Filter("end_min", "iso", "end", "gte"),
        Filter("start", "iso"),
        Filter("start_max", "iso", "start", "lte"),
        Filter("start_min", "iso", "start", "gte"),
    )


TAGS_FILTER = Filter("tags", "tags")


class DiaperChange(CoreEntry):
    prefix, model, perm_model, object_name, event_name = "changes", m.CoreDiaperchange, "diaperchange", "DiaperChange", "diaperchange"
    ct_model = "diaperchange"
    ordering, ordering_fields = ("-time",), ("amount", "time")
    COLORS = ["black", "brown", "gray", "green", "orange", "red", "white", "yellow"]

    @property
    def filters(self):
        return time_filters() + (
            TAGS_FILTER,
            Filter("amount", "number"),
            Filter("color", "choice", choices=self.COLORS),
            Filter("solid", "bool"),
            Filter("wet", "bool"),
        )

    def own_fields(self, db, req):
        return [
            DateTimeField(required=False).bind("time"),
            BooleanField().bind("wet"),
            BooleanField().bind("solid"),
            ChoiceField(self.COLORS, allow_blank=True, required=False).bind("color"),
            FloatField(required=False, allow_null=True).bind("amount"),
            notes_field(),
        ]

    def clean(self, db, values, instance):
        core.validate_time(values.get("time"), "time")

    def before_save(self, db, values, instance):
        values.setdefault("color", "")
        if values.get("time") is None:
            values["time"] = now()

    def represent(self, db, row):
        return {
            "id": row.id,
            "child": row.child_id,
            "time": DT.to_representation(row.time),
            "wet": row.wet,
            "solid": row.solid,
            "color": row.color,
            "amount": row.amount,
            "notes": row.notes,
            "tags": core.tag_names(db, self.ct(db), row.id),
        }


class TimedEntry(CoreEntry):
    """CoreModelWithDurationSerializer: start and end, or a timer instead."""

    ordering = ("-end",)
    ordering_fields = ("duration", "end", "start")
    url_name = ""
    label = ""
    end_must_be_past = True

    @property
    def filters(self):
        return start_end_filters() + ((TAGS_FILTER,) if self.taggable else ())

    def fields(self, db, req):
        fs = [
            drf.IntegerField(read_only=True).bind("id"),
            PrimaryKeyField(child_lookup(db), allow_null=True, required=False).bind("child"),
            DateTimeField(required=False).bind("start"),
            DateTimeField(required=False).bind("end"),
            PrimaryKeyField(lambda pk: db.get(m.CoreTimer, pk), allow_null=True, required=False, write_only=True).bind(
                "timer"
            ),
        ] + self.extra_fields(db, req)
        if self.taggable:
            fs.append(tags_field(db, req, self.ct_model))
        return fs

    def extra_fields(self, db, req):
        return [notes_field()]

    def validate(self, db, req, attrs, instance, partial):
        timer = None
        if "timer" in attrs:
            timer = attrs.pop("timer")
            if timer is None:
                raise drf.ValidationError({"timer": ["This field may not be null."]})
            if not timer_consumable_by(req, timer):
                raise drf.PermissionDenied("You do not have permission to consume timers.")
            if timer.child_id:
                attrs["child"] = db.get(m.CoreChild, timer.child_id)
            attrs["start"] = timer.start
            attrs["end"] = now()
        if not partial:
            errors = {}
            for f in ("child", "start", "end"):
                if f not in attrs or not attrs[f]:
                    errors[f] = ["This field is required."]
            if errors:
                raise drf.ValidationError(errors)
        values = self.merged(_ids(attrs), instance)
        self.clean(db, values, instance)
        attrs["_timer"] = timer
        return attrs

    def clean(self, db, values, instance):
        core.validate_time(values.get("start"), "start")
        if self.end_must_be_past:
            core.validate_time(values.get("end"), "end")
        core.validate_duration(values.get("start"), values.get("end"))
        core.validate_unique_period(
            db, self.model, values.get("child_id"), values.get("start"), values.get("end"),
            instance.id if instance is not None else None, self.url_name, self.label,
        )

    def before_save(self, db, values, instance):
        if values.get("start") and values.get("end"):
            values["duration"] = core.duration_of(values["start"], values["end"])

    def common(self, db, row):
        return {
            "id": row.id,
            "child": row.child_id,
            "start": DT.to_representation(row.start),
            "end": DT.to_representation(row.end),
            "duration": DUR.to_representation(row.duration),
        }


def _ids(attrs):
    out = dict(attrs)
    if "child" in out:
        c = out.pop("child")
        out["child_id"] = c.id if c is not None else None
    return out


class Feeding(TimedEntry):
    prefix, model, perm_model, object_name, event_name, ct_model = "feedings", m.CoreFeeding, "feeding", "Feeding", "feeding", "feeding"
    ordering_fields = ("amount", "duration", "end", "start")
    url_name, label = "feedings", "Feeding"
    end_must_be_past = False
    TYPES = ["breast milk", "formula", "fortified breast milk", "solid food"]
    METHODS = ["bottle", "left breast", "right breast", "both breasts", "parent fed", "self fed"]

    @property
    def filters(self):
        return start_end_filters() + (
            TAGS_FILTER,
            Filter("method", "choice", choices=self.METHODS),
            Filter("type", "choice", choices=self.TYPES),
        )

    def extra_fields(self, db, req):
        return [
            ChoiceField(self.TYPES).bind("type"),
            ChoiceField(self.METHODS).bind("method"),
            FloatField(required=False, allow_null=True).bind("amount"),
            notes_field(),
        ]

    def represent(self, db, row):
        d = self.common(db, row)
        d.update(
            type=row.type, method=row.method, amount=row.amount, notes=row.notes,
            tags=core.tag_names(db, self.ct(db), row.id),
        )
        return d


class Pumping(TimedEntry):
    prefix, model, perm_model, object_name, event_name, ct_model = "pumping", m.CorePumping, "pumping", "Pumping", "pumping", "pumping"
    url_name, label = "pumping", "Pumping"
    end_must_be_past = False

    @property
    def filters(self):
        return start_end_filters()

    def extra_fields(self, db, req):
        return [FloatField().bind("amount"), notes_field()]

    def represent(self, db, row):
        d = self.common(db, row)
        d = {"id": d["id"], "child": d["child"], "amount": row.amount, "start": d["start"], "end": d["end"],
             "duration": d["duration"]}
        d.update(notes=row.notes, tags=core.tag_names(db, self.ct(db), row.id))
        return d


class Sleep(TimedEntry):
    prefix, model, perm_model, object_name, event_name, ct_model = "sleep", m.CoreSleep, "sleep", "Sleep", "sleep", "sleep"
    url_name, label = "sleep", "Sleep"

    def extra_fields(self, db, req):
        return [BooleanField(allow_null=True, default=None, required=False).bind("nap"), notes_field()]

    def before_save(self, db, values, instance):
        if values.get("nap") is None:
            lo, hi = core.nap_bounds(db)
            values["nap"] = lo <= values["start"].astimezone(datetime.timezone.utc).time() <= hi
        super().before_save(db, values, instance)

    def represent(self, db, row):
        d = self.common(db, row)
        d.update(nap=row.nap, notes=row.notes, tags=core.tag_names(db, self.ct(db), row.id))
        return d


class TummyTime(TimedEntry):
    prefix, model, perm_model, object_name, event_name, ct_model = "tummy-times", m.CoreTummytime, "tummytime", "TummyTime", "tummytime", "tummytime"
    ordering = ("-start",)
    url_name, label = "tummy-time", "Tummy Time"

    def extra_fields(self, db, req):
        return [CharField(max_length=255, allow_blank=True, required=False).bind("milestone"), notes_field()]

    def before_save(self, db, values, instance):
        values.setdefault("milestone", "")
        super().before_save(db, values, instance)

    def represent(self, db, row):
        d = self.common(db, row)
        d.update(milestone=row.milestone, notes=row.notes, tags=core.tag_names(db, self.ct(db), row.id))
        return d


class Medication(CoreEntry):
    prefix, model, perm_model, object_name, event_name, ct_model = "medication", m.CoreMedication, "medication", "Medication", "medication", "medication"
    ordering, ordering_fields = ("-time",), ("time", "name", "dosage")
    UNITS = ["mg", "ml", "tablets", "drops"]

    @property
    def filters(self):
        return time_filters() + (
            TAGS_FILTER,
            Filter("dosage_unit", "choice", choices=self.UNITS),
            Filter("name", "char"),
        )

    def own_fields(self, db, req):
        return [
            CharField(max_length=255).bind("name"),
            FloatField(required=False, allow_null=True).bind("dosage"),
            ChoiceField(self.UNITS, allow_blank=True, required=False).bind("dosage_unit"),
            DateTimeField(required=False).bind("time"),
            DurationField(required=False, allow_null=True).bind("next_dose_interval"),
            notes_field(),
        ]

    def clean(self, db, values, instance):
        core.validate_time(values.get("time"), "time")

    def before_save(self, db, values, instance):
        values.setdefault("dosage_unit", "")
        if values.get("time") is None:
            values["time"] = now()

    def represent(self, db, row):
        return {
            "id": row.id,
            "child": row.child_id,
            "name": row.name,
            "dosage": row.dosage,
            "dosage_unit": row.dosage_unit,
            "time": DT.to_representation(row.time),
            "next_dose_interval": DUR.to_representation(row.next_dose_interval),
            "notes": row.notes,
            "tags": core.tag_names(db, self.ct(db), row.id),
        }


class Note(CoreEntry):
    prefix, model, perm_model, object_name, event_name, ct_model = "notes", m.CoreNote, "note", "Note", "note", "note"
    ordering = ("-time",)
    # NoteViewSet.ordering_fields is the string "time": DRF iterates it letter by letter
    ordering_fields = ("t", "i", "m", "e")

    @property
    def filters(self):
        return time_filters() + (TAGS_FILTER,)

    def own_fields(self, db, req):
        return [
            CharField().bind("note"),
            drf.Field(required=False, allow_null=True).bind("image"),
            DateTimeField(required=False).bind("time"),
        ]

    def before_save(self, db, values, instance):
        if values.get("time") is None:
            values["time"] = now()
        if not values.get("image"):
            values["image"] = ""  # an empty FileField is stored as '', even with null=True

    def represent(self, db, row):
        return {
            "id": row.id,
            "child": row.child_id,
            "note": row.note,
            "image": None,
            "time": DT.to_representation(row.time),
            "tags": core.tag_names(db, self.ct(db), row.id),
        }


class Temperature(CoreEntry):
    prefix, model, perm_model, object_name, event_name, ct_model = "temperature", m.CoreTemperature, "temperature", "Temperature", "temperature", "temperature"
    ordering, ordering_fields = ("-time",), ("temperature", "time")

    @property
    def filters(self):
        return time_filters() + (TAGS_FILTER,)

    def own_fields(self, db, req):
        return [FloatField().bind("temperature"), DateTimeField(required=False).bind("time"), notes_field()]

    def clean(self, db, values, instance):
        core.validate_time(values.get("time"), "time")

    def before_save(self, db, values, instance):
        if values.get("time") is None:
            values["time"] = now()

    def represent(self, db, row):
        return {
            "id": row.id,
            "child": row.child_id,
            "temperature": row.temperature,
            "time": DT.to_representation(row.time),
            "notes": row.notes,
            "tags": core.tag_names(db, self.ct(db), row.id),
        }


def timer_consumable_by(req, timer):
    from .auth import has_perm

    return timer.user_id == req.user.id or has_perm(req, "core.delete_timer")


class Timer(CoreEntry):
    prefix, model, perm_model, object_name, event_name, ct_model = "timers", m.CoreTimer, "timer", "Timer", "timer", "timer"
    taggable = False
    ordering, ordering_fields = ("-start",), ("duration", "end", "start")
    actions = {"restart": ("PATCH",)}

    @property
    def filters(self):
        # TimerFilter names `end` filters, but a timer has no end column: django-filter would fail on them at
        # class creation if they were real; they are declared on StartEndFieldFilter and filter `end` (see below).
        return start_end_filters() + (Filter("name", "char"), Filter("user", "user"))

    def fields(self, db, req):
        return [
            drf.IntegerField(read_only=True).bind("id"),
            PrimaryKeyField(child_lookup(db), allow_null=True, required=False).bind("child"),
            CharField(max_length=255, allow_blank=True, allow_null=True, required=False).bind("name"),
            DateTimeField(required=False).bind("start"),
            PrimaryKeyField(lambda pk: db.get(m.AuthUser, pk), allow_null=True, required=False).bind("user"),
        ]

    def validate(self, db, req, attrs, instance, partial):
        values = self.merged(_ids(attrs), instance)
        core.validate_time(values.get("start"), "start")
        from .auth import has_perm

        if instance is None:
            if attrs.get("user") is None:
                attrs["user"] = req.user
        elif "user" in attrs:
            attrs["user"] = attrs["user"] or req.user
            if attrs["user"].id != instance.user_id and not has_perm(req, "core.delete_timer"):
                raise drf.PermissionDenied("You do not have permission to change the user of a timer.")
        return attrs

    def before_save(self, db, values, instance):
        values["name"] = values.get("name") or None
        if values.get("start") is None:
            values["start"] = now()
        values.setdefault("active", True)

    def represent(self, db, row):
        return {
            "id": row.id,
            "child": row.child_id,
            "name": row.name,
            "start": DT.to_representation(row.start),
            "duration": DUR.to_representation(now() - row.start),
            "user": row.user_id,
        }


class AppData(CoreEntry):
    prefix, model, perm_model, object_name, event_name, ct_model = "app-data", m.CoreAppdata, "appdata", "AppData", "app_data", "appdata"
    taggable = False
    ordering, ordering_fields = ("child", "app", "key"), ("app", "key", "updated")
    MAX_VALUE_SIZE = 64 * 1024

    @property
    def filters(self):
        return (
            Filter("app", "char"),
            Filter("child", "child"),
            Filter("key", "char"),
            Filter("updated_max", "iso", "updated", "lte"),
            Filter("updated_min", "iso", "updated", "gte"),
        )

    def own_fields(self, db, req):
        return [
            SlugField(max_length=100).bind("app"),
            SlugField(max_length=255).bind("key"),
            JSONField().bind("value"),
        ]

    def validate(self, db, req, attrs, instance, partial):
        # UniqueTogetherValidator (from the model's UniqueConstraint), then the model's clean()
        child = attrs["child"].id if "child" in attrs else (instance.child_id if instance else None)
        app = attrs.get("app", instance.app if instance else None)
        key = attrs.get("key", instance.key if instance else None)
        if not partial or any(k in attrs for k in ("child", "app", "key")):
            missing = [f for f, v in (("child", child), ("app", app), ("key", key)) if v is None and instance is None]
            if missing:
                raise drf.ValidationError({f: ["This field is required."] for f in missing})
            q = select(m.CoreAppdata.id).where(
                m.CoreAppdata.child_id == child, m.CoreAppdata.app == app, m.CoreAppdata.key == key
            )
            if instance is not None:
                q = q.where(m.CoreAppdata.id != instance.id)
            if db.scalar(q) is not None:
                raise drf.ValidationError({"non_field_errors": ["The fields child, app, key must make a unique set."]})
        value = attrs.get("value", instance.value if instance else None)
        if value is None:
            raise drf.ValidationError({"value": ["This field may not be null."]})
        encoded = __import__("json").dumps(value, ensure_ascii=False, separators=(",", ":"))
        try:
            size = len(encoded.encode("utf-8"))
        except UnicodeEncodeError:
            raise drf.ValidationError({"value": ["Value must contain valid Unicode."]})
        if size > self.MAX_VALUE_SIZE:
            raise drf.ValidationError(
                {"value": ["Value is %d bytes as JSON. The limit is %d bytes." % (size, self.MAX_VALUE_SIZE)]}
            )
        return attrs

    def before_save(self, db, values, instance):
        t = now()
        if instance is None:
            values["created"] = t
        values["updated"] = t

    def represent(self, db, row):
        return {
            "id": row.id,
            "child": row.child_id,
            "app": row.app,
            "key": row.key,
            "value": row.value,
            "created": DT.to_representation(row.created),
            "updated": DT.to_representation(row.updated),
        }


# --- children, tags --------------------------------------------------------------------------------------------------


class Child(Resource):
    prefix, model, perm_model, object_name, event_name = "children", m.CoreChild, "child", "Child", "child"
    lookup = "slug"
    ordering = ("-birth_date", "-birth_time")
    ordering_fields = ("birth_date", "birth_time", "first_name", "last_name", "slug")

    @property
    def filters(self):
        return (
            Filter("id", "number"),
            Filter("first_name", "char"),
            Filter("last_name", "char"),
            Filter("slug", "char"),
            Filter("birth_date", "date"),
            Filter("birth_time", "time"),
        )

    def fields(self, db, req):
        return [
            drf.IntegerField(read_only=True).bind("id"),
            CharField(max_length=255).bind("first_name"),
            CharField(max_length=255, allow_blank=True, required=False).bind("last_name"),
            DateField().bind("birth_date"),
            TimeField(required=False, allow_null=True).bind("birth_time"),
            DateField(required=False, allow_null=True).bind("due_date"),
            CharField(read_only=True).bind("slug"),
            drf.Field(required=False, allow_null=True).bind("picture"),
        ]

    def validate(self, db, req, attrs, instance, partial):
        return attrs

    def before_save(self, db, values, instance):
        values.setdefault("last_name", "")
        if not values.get("picture"):
            values["picture"] = ""  # an empty FileField is stored as '', even with null=True
        first, last = values.get("first_name"), values.get("last_name")
        name = first if not last else "%s %s" % (first, last)
        values["slug"] = compat.slugify(name, allow_unicode=True)

    def represent(self, db, row):
        return {
            "id": row.id,
            "first_name": row.first_name,
            "last_name": row.last_name,
            "birth_date": D.to_representation(row.birth_date),
            "birth_time": None if row.birth_time is None else row.birth_time.isoformat(),
            "due_date": D.to_representation(row.due_date),
            "slug": row.slug,
            "picture": None,
        }


class Tag(Resource):
    prefix, model, perm_model, object_name = "tags", m.CoreTag, "tag", "Tag"
    lookup = "slug"
    ordering = ("name",)
    ordering_fields = ("last_used", "name", "slug")

    @property
    def filters(self):
        return (Filter("last_used", "iso"), Filter("name", "char"))

    def fields(self, db, req):
        name = CharField(max_length=100).bind("name")

        def unique_name(value):
            q = select(m.CoreTag.id).where(m.CoreTag.name == value)
            if req.instance is not None:
                q = q.where(m.CoreTag.id != req.instance.id)
            if db.scalar(q) is not None:
                raise FieldError("Tag with this name already exists.")
            return value

        name.extra_validate = unique_name
        color = CharField(max_length=32, required=False).bind("color")
        color.validators.insert(0, regex_validator(r"^#[0-9a-fA-F]{6}$"))
        return [CharField(read_only=True).bind("slug"), name, color, DateTimeField(read_only=True).bind("last_used")]

    def validate(self, db, req, attrs, instance, partial):
        return attrs

    def before_save(self, db, values, instance):
        if instance is None:
            values["slug"] = core.tag_slug(db, values["name"])
            if values.get("color") is None:
                values["color"] = core.random_color()
            values["last_used"] = now()

    def represent(self, db, row):
        return {
            "slug": row.slug,
            "name": row.name,
            "color": row.color,
            "last_used": DT.to_representation(row.last_used),
        }


# --- caregivers, webhook endpoints, profile --------------------------------------------------------------------------

USERNAME_MESSAGE = "Enter a valid username. This value may contain only letters, numbers, and @/./+/-/_ characters."


def normalize_email(email):
    try:
        name, domain = email.strip().rsplit("@", 1)
    except ValueError:
        return email
    return name + "@" + domain.lower()


class Caregiver(Resource):
    prefix, model, app_label, perm_model, object_name = "caregivers", m.AuthUser, "auth", "user", "User"
    ordering, ordering_fields = ("username",), ("username", "date_joined")
    methods_detail = ("GET", "PUT", "PATCH")

    @property
    def filters(self):
        return (Filter("is_active", "bool"),)

    def base_query(self, db):
        return (
            select(m.AuthUser)
            .join(m.AuthUserGroups, m.AuthUserGroups.user_id == m.AuthUser.id)
            .join(m.AuthGroup, m.AuthGroup.id == m.AuthUserGroups.group_id)
            .where(
                m.AuthGroup.name == CAREGIVER_GROUP_NAME,
                m.AuthUser.is_staff.is_(False),
                m.AuthUser.is_superuser.is_(False),
            )
        )

    def fields(self, db, req):
        username = CharField(max_length=150).bind("username")
        username.validators.insert(0, regex_validator(r"^[\w.@+-]+\Z", USERNAME_MESSAGE))

        def unique_username(value):
            q = select(m.AuthUser.id).where(m.AuthUser.username == value)
            if req.instance is not None:
                q = q.where(m.AuthUser.id != req.instance.id)
            if db.scalar(q) is not None:
                raise FieldError("A user with that username already exists.")
            return value

        username.extra_validate = unique_username
        return [
            drf.IntegerField(read_only=True).bind("id"),
            username,
            EmailField(max_length=254, allow_blank=True, required=False).bind("email"),
            CharField(max_length=150, allow_blank=True, required=False).bind("first_name"),
            CharField(max_length=150, allow_blank=True, required=False).bind("last_name"),
            BooleanField(required=False).bind("is_active"),
            DateTimeField(required=False, allow_null=True).bind("access_expires"),
        ]

    def validate(self, db, req, attrs, instance, partial):
        return attrs

    def represent(self, db, row):
        s = db.scalar(select(m.BabybuddySettings).where(m.BabybuddySettings.user_id == row.id))
        return {
            "id": row.id,
            "username": row.username,
            "email": row.email,
            "first_name": row.first_name,
            "last_name": row.last_name,
            "is_active": row.is_active,
            "access_expires": DT.to_representation(s.access_expires if s else None),
        }


def new_settings(user_id):
    """babybuddy.models.Settings with its defaults (the post_save signal of User)."""
    return m.BabybuddySettings(
        user_id=user_id,
        dashboard_refresh_rate=datetime.timedelta(minutes=1),
        dashboard_hide_empty=False,
        dashboard_hide_age=None,
        language="en-US",
        timezone="UTC",
        pagination_count=25,
        access_expires=None,
    )


def token_for(db, user_id):
    """Settings.api_key(): Token.objects.get_or_create(user=...)."""
    token = db.scalar(select(m.AuthtokenToken).where(m.AuthtokenToken.user_id == user_id))
    if token is None:
        token = m.AuthtokenToken(key=secrets.token_hex(20), created=now(), user_id=user_id)
        db.add(token)
        db.flush()
    return token


class WebhookEndpoint(Resource):
    prefix, model, app_label, perm_model, object_name = "webhook-endpoints", m.WebhooksWebhookendpoint, "webhooks", "webhookendpoint", "WebhookEndpoint"
    ordering, ordering_fields = ("name",), ("name", "created", "last_delivery")

    @property
    def filters(self):
        return (Filter("active", "bool"),)

    def fields(self, db, req):
        return [
            drf.IntegerField(read_only=True).bind("id"),
            CharField(max_length=255).bind("name"),
            URLField(max_length=1000, model_schemes=("http", "https")).bind("url"),
            CharField(max_length=255, min_length=16, write_only=True, required=False).bind("secret"),
            BooleanField(required=False).bind("active"),
            DateTimeField(read_only=True).bind("created"),
            DateTimeField(read_only=True).bind("last_delivery"),
        ]

    def validate(self, db, req, attrs, instance, partial):
        return attrs

    def before_save(self, db, values, instance):
        if instance is None:
            if not values.get("secret"):
                values["secret"] = secrets.token_urlsafe(32)
            values.setdefault("active", True)
            values["created"] = now()

    def represent(self, db, row):
        return {
            "id": row.id,
            "name": row.name,
            "url": row.url,
            "active": row.active,
            "created": DT.to_representation(row.created),
            "last_delivery": DT.to_representation(row.last_delivery),
        }


RESOURCES = [
    AppData(), BMI(), Caregiver(), DiaperChange(), Child(), Feeding(), HeadCircumference(), Height(), Medication(),
    Note(), Pumping(), Sleep(), Tag(), Temperature(), Timer(), TummyTime(), WebhookEndpoint(), Weight(),
]
