---
when: phase=port|fix, mode=api, area=query|routing
level: should
check: review
evidence: examples/api-django-to-fastapi-babybuddy/port/app/drf.py
---
# DRF lists, filters and ordering to SQLAlchemy queries

Lists are where clients page, filter and sort; every quirk below changes a count or an order. Sample: Baby Buddy
(`examples/api-django-to-fastapi-babybuddy`), port log entries 3, 12 and 13.

| id | Django REST framework, django-filter | FastAPI port | Why |
|---|---|---|---|
| lists.01 | `LimitOffsetPagination` | `{count, next, previous, results}`; a bad `limit` is the default, a bad `offset` 0; `next` and `previous` absolute from the request's `Host`, query keys sorted (`replace_query_param`), `previous` without `offset` once it would be 0 or less | A client follows `next` as given; the host is the one the client used. |
| lists.02 | `OrderingFilter` | drop the terms not in `ordering_fields`; none left means the view's `ordering`; an `ordering_fields` written as a string is iterated letter by letter | Baby Buddy's `NoteViewSet.ordering_fields = "time"` accepts no term at all. |
| lists.03 | `order_by("child")` on a foreign key | order by the related model's `Meta.ordering` (`Child`: last name, first name) | Django expands a relation to its target's default order. |
| lists.04 | `DjangoFilterBackend` with a `FilterSet` | validate every filter, answer all bad ones at once (`{name: [msg]}`, 400): "Enter a number.", "Enter a valid date/time.", "Select a valid choice. That choice is not one of the available choices."; an unreadable boolean is no filter; `tags=a,b` is a join without `distinct` | A row with two matching tags is listed twice, and `count` says so. |
| lists.05 | the view's `ordering` replaces `Meta.ordering` | sort only by the view's terms; ties keep the database's order | Adding `id` as a tie-breaker changes pages the original serves. |

Calibrated: djangorestframework 3.18.2, django-filter 25.2, SQLAlchemy 2.1.
