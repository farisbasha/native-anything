"""Baby Buddy's model behaviour (core/models.py, babybuddy/models.py, webhooks/signals.py): the clean() checks with
their messages, the values save() computes, taggit's tag handling and the webhook outbox.
"""

import datetime
import random
import uuid

from sqlalchemy import delete, func, select

from . import compat, schema as m
from .clock import localdate, now
from .drf import ModelValidationError, PermissionDenied

# core.utils.COLORS, the palette of a new tag's random colour
COLORS = [
    "#ff0000", "#00ff00", "#0000ff", "#ff00ff", "#ffff00", "#00ffff", "#ff7f7f", "#7fff7f", "#7f7fff",
    "#ff7fff", "#ffff7f", "#7fffff", "#7f0000", "#007f00", "#00007f", "#7f007f", "#7f7f00", "#007f7f",
]


def random_color():
    return random.choice(COLORS)


# --- validation (core/models.py) -------------------------------------------------------------------------------------


def validate_date(value, field):
    if value and value > localdate():
        raise ModelValidationError({field: "Date can not be in the future."})


def validate_time(value, field):
    if value and value > now():
        raise ModelValidationError({field: "Date/time can not be in the future."})


def validate_duration(start, end, max_duration=datetime.timedelta(hours=24)):
    if start and end:
        s, e = start.astimezone(datetime.timezone.utc), end.astimezone(datetime.timezone.utc)
        if s > e:
            raise ModelValidationError("Start time must come before end time.")
        if e - s > max_duration:
            raise ModelValidationError("Duration too long.")


def _time_p(dt):
    """Django's "P" format: "1:30 p.m.", "6 a.m.", "midnight", "noon"."""
    if dt.minute == 0 and dt.hour == 0:
        return "midnight"
    if dt.minute == 0 and dt.hour == 12:
        return "noon"
    h = dt.hour % 12 or 12
    f = str(h) if dt.minute == 0 else "%d:%02d" % (h, dt.minute)
    return "%s %s" % (f, "a.m." if dt.hour < 12 else "p.m.")


def _short_datetime(dt):
    """SHORT_DATETIME_FORMAT of the en locale, "m/d/Y P", in the active time zone (UTC)."""
    dt = dt.astimezone(datetime.timezone.utc)
    return "%s %s" % (dt.strftime("%m/%d/%Y"), _time_p(dt))


def validate_unique_period(db, model, child_id, start, end, own_id, url_name, label):
    """Another entry of the same child that overlaps start..end (the first by the model's ordering)."""
    if not (start and end):
        return
    q = select(model).where(model.child_id == child_id, model.start < end, model.end > start)
    if own_id:
        q = q.where(model.id != own_id)
    conflicting = db.scalars(q.order_by(model.start.desc()).limit(1)).first()
    if conflicting is None:
        return
    link = '<a href="/%s/%d/">%s (%s - %s)</a>' % (
        url_name,
        conflicting.id,
        label,
        _short_datetime(conflicting.start),
        _short_datetime(conflicting.end),
    )
    raise ModelValidationError(
        "Another entry intersects the specified time period. Conflicting entry: %s" % link
    )


def duration_of(start, end):
    utc = datetime.timezone.utc
    return end.astimezone(utc) - start.astimezone(utc)


# --- settings stored with django-dbsettings --------------------------------------------------------------------------


def nap_bounds(db):
    rows = dict(
        db.execute(
            select(m.DbsettingsSetting.attribute_name, m.DbsettingsSetting.value).where(
                m.DbsettingsSetting.module_name == "core.models", m.DbsettingsSetting.class_name == "Sleep"
            )
        ).all()
    )
    lo = compat.parse_time(rows.get("nap_start_min", "06:00:00")) or datetime.time(6)
    hi = compat.parse_time(rows.get("nap_start_max", "18:00:00")) or datetime.time(18)
    return lo, hi


# --- tags (taggit with core.Tag and core.Tagged) ---------------------------------------------------------------------


def content_type_id(db, app_label, model):
    return db.scalar(
        select(m.DjangoContentType.id).where(
            m.DjangoContentType.app_label == app_label, m.DjangoContentType.model == model
        )
    )


def tag_names(db, ct_id, object_id):
    """`[tag.name for tag in instance.tags.all()]`: an instance's tag manager orders by the through row's pk, the order
    the tags were added in (taggit _TaggableManager.__init__), not by Tag's own Meta.ordering."""
    q = (
        select(m.CoreTag.name)
        .join(m.CoreTagged, m.CoreTagged.tag_id == m.CoreTag.id)
        .where(m.CoreTagged.content_type_id == ct_id, m.CoreTagged.object_id == object_id)
        .order_by(m.CoreTagged.id)
    )
    return list(db.scalars(q).all())


def check_tag_assignment(db, req, names, current=()):
    """core.models.Tag.check_assignment_permissions."""
    from .auth import has_perm

    if set(names) == set(current):
        return
    if req.user is None or not has_perm(req, "core.change_tag"):
        raise PermissionDenied("You do not have permission to change tags.")
    existing = set(db.scalars(select(m.CoreTag.name).where(m.CoreTag.name.in_(list(names)))).all())
    if set(names) - existing and not has_perm(req, "core.add_tag"):
        raise PermissionDenied("You do not have permission to create tags.")


def tag_slug(db, name, exclude_id=None):
    """taggit TagBase.save: slugify the name; on a clash, add _1, _2 ..."""
    slug = compat.slugify(name, allow_unicode=False)
    base, i = slug, 1
    while True:
        q = select(m.CoreTag.id).where(m.CoreTag.slug == slug)
        if exclude_id:
            q = q.where(m.CoreTag.id != exclude_id)
        if db.scalar(q) is None:
            return slug
        slug = "%s_%d" % (base, i)
        i += 1


def create_tag(db, name, color=None):
    tag = m.CoreTag(name=name, slug=tag_slug(db, name), color=color or random_color(), last_used=now())
    db.add(tag)
    db.flush()
    return tag


def _tag_instances(db, names):
    """taggit _to_tag_model_instances: tags in the order named, each missing one created on the way (its random
    colour is drawn then), duplicates dropped."""
    out, seen = [], set()
    existing = {t.name: t for t in db.scalars(select(m.CoreTag).where(m.CoreTag.name.in_(list(names)))).all()}
    for name in names:
        tag = existing.get(name)
        if tag is None:
            tag = db.scalar(select(m.CoreTag).where(m.CoreTag.name == name))
            if tag is None:
                tag = create_tag(db, name)
            existing[name] = tag
        if tag.id not in seen:
            seen.add(tag.id)
            out.append(tag)
    return out


def set_tags(db, ct_id, object_id, names):
    """_TaggableManager.set(names): the named tags, the ones no longer named removed, the new ones added."""
    objs = _tag_instances(db, list(names))
    old = set(
        db.scalars(
            select(m.CoreTag.name)
            .join(m.CoreTagged, m.CoreTagged.tag_id == m.CoreTag.id)
            .where(m.CoreTagged.content_type_id == ct_id, m.CoreTagged.object_id == object_id)
        ).all()
    )
    new_objs = []
    for tag in objs:
        if tag.name in old:
            old.remove(tag.name)
        else:
            new_objs.append(tag)
    if old:
        gone = select(m.CoreTag.id).where(m.CoreTag.name.in_(list(old)))
        db.execute(
            delete(m.CoreTagged).where(
                m.CoreTagged.content_type_id == ct_id,
                m.CoreTagged.object_id == object_id,
                m.CoreTagged.tag_id.in_(gone),
            )
        )
    for tag in new_objs:
        if db.scalar(
            select(m.CoreTagged.id).where(
                m.CoreTagged.tag_id == tag.id,
                m.CoreTagged.content_type_id == ct_id,
                m.CoreTagged.object_id == object_id,
            )
        ) is None:
            tag.last_used = now()  # core.Tagged.save_base saves the tag first
            db.flush()
            db.add(m.CoreTagged(tag_id=tag.id, content_type_id=ct_id, object_id=object_id))
            db.flush()


def delete_tagged(db, ct_id, object_id):
    db.execute(
        delete(m.CoreTagged).where(m.CoreTagged.content_type_id == ct_id, m.CoreTagged.object_id == object_id)
    )


# --- webhook outbox (webhooks/signals.py) ----------------------------------------------------------------------------


def record_event(db, model_name, object_id, verb):
    endpoints = db.scalars(
        select(m.WebhooksWebhookendpoint.id)
        .where(m.WebhooksWebhookendpoint.active.is_(True))
        .order_by(m.WebhooksWebhookendpoint.name)
    ).all()
    t = now()
    for endpoint_id in endpoints:
        db.add(
            m.WebhooksWebhookevent(
                endpoint_id=endpoint_id,
                event_id=uuid.uuid4(),
                type="%s.%s" % (model_name, verb),
                object_id=str(object_id),
                created=t,
                attempts=0,
                next_attempt=t,
                last_error="",
            )
        )
    db.flush()
