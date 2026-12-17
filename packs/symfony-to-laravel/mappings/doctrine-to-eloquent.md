---
when: phase=port|fix, area=data
level: must
check: G9
evidence: examples/symfony-demo/PORT-LOG.md
---
# Doctrine entities to Eloquent, same schema

| id | Doctrine | Laravel | Why |
|---|---|---|---|
| orm.01 | `#[ORM\Table(name: ...)]` | the same table names in the migration and `$table` on the model | The original's data loads as it is. |
| orm.02 | an index for every foreign key column | `->index()` on each `foreignId` | Laravel's SQLite schema creates none; the proof compares indexes by columns and uniqueness. |
| orm.03 | `onDelete: CASCADE` on the join table only | `->cascadeOnDelete()` there, nothing elsewhere | Foreign keys are compared with their `ON DELETE` action. |
| orm.04 | DBAL does not enforce foreign keys on SQLite; the application deletes children itself | `foreign_key_constraints => false`, delete comments and tag links before the post | Same deletes, same behaviour on a missing parent. |
| orm.05 | `Types::JSON` roles, `datetime_immutable` | `text` column; `immutable_datetime` cast storing `Y-m-d H:i:s` | Same affinity and the same stored text. |
| orm.06 | fixtures and the committed `data/database.sqlite` | a seeder that inserts the original's rows with their ids | New rows get the same ids (`comment_151` in links and mails). |
| orm.07 | `#[ORM\OrderBy]` on an association | `orderBy()` on the relation | Comments newest first, tags by name, on every page. |
| orm.08 | a check of "the same schema" | compare `pragma_table_info` (type affinity, not-null, primary key, default), `pragma_index_list`, `pragma_foreign_key_list` | Declared type names and index names are not enforced by SQLite; the rest is. |
