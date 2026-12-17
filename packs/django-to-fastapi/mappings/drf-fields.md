---
when: phase=port|fix, mode=api, area=validation
level: should
check: review
evidence: examples/api-django-to-fastapi-babybuddy/port/app/drf.py
---
# DRF serializers and taggit to explicit field parsing

`ModelSerializer` builds fields from the model; write them out with the same options. Messages come from DRF's
`default_error_messages`. Sample: Baby Buddy (`examples/api-django-to-fastapi-babybuddy`), port log entries 11 and 15.

| id | Django REST framework | FastAPI port | Why |
|---|---|---|---|
| fields.01 | model field with `default`, `blank` or `null` | not required; `blank` is `allow_blank`, `null` `allow_null`; `editable=False` and `auto_now` are read-only | A missing field is "This field is required." only where DRF says so. |
| fields.02 | field messages | copy them from `rest_framework/fields.py` and `relations.py`: "A valid number is required.", "\"x\" is not a valid choice.", "Date has wrong format. Use one of these formats instead: YYYY-MM-DD.", "Invalid pk \"9\" - object does not exist." | Clients show them. |
| fields.03 | model validators next to DRF's | run both, in DRF's order: an explicit `validators=` list first, then DRF's own (a bad URL can be reported twice) | The original's list of messages is the answer. |
| fields.04 | unique fields and `UniqueConstraint` | "<Model> with this <field> already exists."; a constraint over several fields is `non_field_errors`: "The fields a, b must make a unique set." | `ModelSerializer` builds both validators. |
| fields.05 | Django's date parsing | `parse_datetime` tries `datetime.fromisoformat` first, so `2026-06-12` is midnight; a naive value is in the current time zone | DRF reuses `django.utils.dateparse`. |
| tags.01 | `instance.tags.all()` (django-taggit) | order by the through row's id | taggit's instance manager ignores the tag model's `Meta.ordering`. |
| tags.02 | `tags.set(names)` | create missing tags in the order named (each draws its default, here a random colour), remove the unnamed ones, add the new ones; saving a through row updates the tag's `last_used` | Order decides which tag gets which colour. |

Calibrated: djangorestframework 3.18.2, django-taggit 6.1.0.
