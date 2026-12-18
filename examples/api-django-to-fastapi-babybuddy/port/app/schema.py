"""The database schema of the port: every table of the original Baby Buddy database, with the original's names for tables,
columns, indexes and constraints, so the port can serve a database the original made (and the original one the port
made). Written from the original's schema (sqlacodegen 5.0.0 over a database built by the original's own migrations at
the pinned commit), then kept by hand. Only `django_migrations`, the original's migration bookkeeping, is left out: the
port's migrations are Alembic's (`migrations/`).
"""

from typing import Optional
import datetime
import uuid

from sqlalchemy import Boolean, CheckConstraint, Date, DateTime, Double, ForeignKeyConstraint, Identity, Index, Integer, PrimaryKeyConstraint, SmallInteger, String, Text, Time, UniqueConstraint, Uuid
from sqlalchemy.dialects.postgresql import INET, INTERVAL, JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

class Base(DeclarativeBase):
    pass


class AuthGroup(Base):
    __tablename__ = 'auth_group'
    __table_args__ = (
        PrimaryKeyConstraint('id', name='auth_group_pkey'),
        UniqueConstraint('name', name='auth_group_name_key'),
        Index('auth_group_name_a6ea08ec_like', 'name', postgresql_ops={'name': 'varchar_pattern_ops'})
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(150), nullable=False)


class AuthUser(Base):
    __tablename__ = 'auth_user'
    __table_args__ = (
        PrimaryKeyConstraint('id', name='auth_user_pkey'),
        UniqueConstraint('username', name='auth_user_username_key'),
        Index('auth_user_username_6821ab7c_like', 'username', postgresql_ops={'username': 'varchar_pattern_ops'})
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    password: Mapped[str] = mapped_column(String(128), nullable=False)
    is_superuser: Mapped[bool] = mapped_column(Boolean, nullable=False)
    username: Mapped[str] = mapped_column(String(150), nullable=False)
    first_name: Mapped[str] = mapped_column(String(150), nullable=False)
    last_name: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str] = mapped_column(String(254), nullable=False)
    is_staff: Mapped[bool] = mapped_column(Boolean, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False)
    date_joined: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    last_login: Mapped[Optional[datetime.datetime]] = mapped_column(DateTime(True))


class AxesAccessattempt(Base):
    __tablename__ = 'axes_accessattempt'
    __table_args__ = (
        CheckConstraint('failures_since_start >= 0', name='axes_accessattempt_failures_since_start_check'),
        PrimaryKeyConstraint('id', name='axes_accessattempt_pkey'),
        UniqueConstraint('username', 'ip_address', 'user_agent', name='axes_accessattempt_username_ip_address_user_agent_8ea22282_uniq'),
        Index('axes_accessattempt_ip_address_10922d9c', 'ip_address'),
        Index('axes_accessattempt_user_agent_ad89678b', 'user_agent'),
        Index('axes_accessattempt_user_agent_ad89678b_like', 'user_agent', postgresql_ops={'user_agent': 'varchar_pattern_ops'}),
        Index('axes_accessattempt_username_3f2d4ca0', 'username'),
        Index('axes_accessattempt_username_3f2d4ca0_like', 'username', postgresql_ops={'username': 'varchar_pattern_ops'})
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    user_agent: Mapped[str] = mapped_column(String(255), nullable=False)
    http_accept: Mapped[str] = mapped_column(String(1025), nullable=False)
    path_info: Mapped[str] = mapped_column(String(255), nullable=False)
    attempt_time: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    get_data: Mapped[str] = mapped_column(Text, nullable=False)
    post_data: Mapped[str] = mapped_column(Text, nullable=False)
    failures_since_start: Mapped[int] = mapped_column(Integer, nullable=False)
    ip_address: Mapped[Optional[object]] = mapped_column(INET)
    username: Mapped[Optional[str]] = mapped_column(String(255))


class AxesAccessfailurelog(Base):
    __tablename__ = 'axes_accessfailurelog'
    __table_args__ = (
        PrimaryKeyConstraint('id', name='axes_accessfailurelog_pkey'),
        Index('axes_accessfailurelog_ip_address_2e9f5a7f', 'ip_address'),
        Index('axes_accessfailurelog_user_agent_ea145dda', 'user_agent'),
        Index('axes_accessfailurelog_user_agent_ea145dda_like', 'user_agent', postgresql_ops={'user_agent': 'varchar_pattern_ops'}),
        Index('axes_accessfailurelog_username_a8b7e8a4', 'username'),
        Index('axes_accessfailurelog_username_a8b7e8a4_like', 'username', postgresql_ops={'username': 'varchar_pattern_ops'})
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    user_agent: Mapped[str] = mapped_column(String(255), nullable=False)
    http_accept: Mapped[str] = mapped_column(String(1025), nullable=False)
    path_info: Mapped[str] = mapped_column(String(255), nullable=False)
    attempt_time: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    locked_out: Mapped[bool] = mapped_column(Boolean, nullable=False)
    ip_address: Mapped[Optional[object]] = mapped_column(INET)
    username: Mapped[Optional[str]] = mapped_column(String(255))


class AxesAccesslog(Base):
    __tablename__ = 'axes_accesslog'
    __table_args__ = (
        PrimaryKeyConstraint('id', name='axes_accesslog_pkey'),
        Index('axes_accesslog_ip_address_86b417e5', 'ip_address'),
        Index('axes_accesslog_user_agent_0e659004', 'user_agent'),
        Index('axes_accesslog_user_agent_0e659004_like', 'user_agent', postgresql_ops={'user_agent': 'varchar_pattern_ops'}),
        Index('axes_accesslog_username_df93064b', 'username'),
        Index('axes_accesslog_username_df93064b_like', 'username', postgresql_ops={'username': 'varchar_pattern_ops'})
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    user_agent: Mapped[str] = mapped_column(String(255), nullable=False)
    http_accept: Mapped[str] = mapped_column(String(1025), nullable=False)
    path_info: Mapped[str] = mapped_column(String(255), nullable=False)
    attempt_time: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    session_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    ip_address: Mapped[Optional[object]] = mapped_column(INET)
    username: Mapped[Optional[str]] = mapped_column(String(255))
    logout_time: Mapped[Optional[datetime.datetime]] = mapped_column(DateTime(True))


class CacheDefault(Base):
    __tablename__ = 'cache_default'
    __table_args__ = (
        PrimaryKeyConstraint('cache_key', name='cache_default_pkey'),
        Index('cache_default_expires', 'expires')
    )

    cache_key: Mapped[str] = mapped_column(String(255), primary_key=True)
    value: Mapped[str] = mapped_column(Text, nullable=False)
    expires: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)


class CoreChild(Base):
    __tablename__ = 'core_child'
    __table_args__ = (
        PrimaryKeyConstraint('id', name='core_child_pkey'),
        UniqueConstraint('slug', name='core_child_slug_key'),
        Index('core_child_slug_13813870_like', 'slug', postgresql_ops={'slug': 'varchar_pattern_ops'})
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    first_name: Mapped[str] = mapped_column(String(255), nullable=False)
    last_name: Mapped[str] = mapped_column(String(255), nullable=False)
    birth_date: Mapped[datetime.date] = mapped_column(Date, nullable=False)
    slug: Mapped[str] = mapped_column(String(100), nullable=False)
    picture: Mapped[Optional[str]] = mapped_column(String(100))
    birth_time: Mapped[Optional[datetime.time]] = mapped_column(Time)
    due_date: Mapped[Optional[datetime.date]] = mapped_column(Date)


class CoreHeightpercentile(Base):
    __tablename__ = 'core_heightpercentile'
    __table_args__ = (
        PrimaryKeyConstraint('id', name='core_heightpercentile_pkey'),
        UniqueConstraint('age_in_days', 'sex', name='unique_age_sex_height')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    age_in_days: Mapped[datetime.timedelta] = mapped_column(INTERVAL, nullable=False)
    p3_height: Mapped[float] = mapped_column(Double(53), nullable=False)
    p15_height: Mapped[float] = mapped_column(Double(53), nullable=False)
    p50_height: Mapped[float] = mapped_column(Double(53), nullable=False)
    p85_height: Mapped[float] = mapped_column(Double(53), nullable=False)
    p97_height: Mapped[float] = mapped_column(Double(53), nullable=False)
    sex: Mapped[str] = mapped_column(String(255), nullable=False)


class CoreTag(Base):
    __tablename__ = 'core_tag'
    __table_args__ = (
        PrimaryKeyConstraint('id', name='core_tag_pkey'),
        UniqueConstraint('name', name='core_tag_name_key'),
        UniqueConstraint('slug', name='core_tag_slug_key'),
        Index('core_tag_name_5f34f44c_like', 'name', postgresql_ops={'name': 'varchar_pattern_ops'}),
        Index('core_tag_slug_466bcce3_like', 'slug', postgresql_ops={'slug': 'varchar_pattern_ops'})
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    slug: Mapped[str] = mapped_column(String(100), nullable=False)
    color: Mapped[str] = mapped_column(String(32), nullable=False)
    last_used: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)


class CoreWeightpercentile(Base):
    __tablename__ = 'core_weightpercentile'
    __table_args__ = (
        PrimaryKeyConstraint('id', name='core_weightpercentile_pkey'),
        UniqueConstraint('age_in_days', 'sex', name='unique_age_sex')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    age_in_days: Mapped[datetime.timedelta] = mapped_column(INTERVAL, nullable=False)
    p3_weight: Mapped[float] = mapped_column(Double(53), nullable=False)
    p15_weight: Mapped[float] = mapped_column(Double(53), nullable=False)
    p50_weight: Mapped[float] = mapped_column(Double(53), nullable=False)
    p85_weight: Mapped[float] = mapped_column(Double(53), nullable=False)
    p97_weight: Mapped[float] = mapped_column(Double(53), nullable=False)
    sex: Mapped[str] = mapped_column(String(255), nullable=False)


class DbsettingsSetting(Base):
    __tablename__ = 'dbsettings_setting'
    __table_args__ = (
        PrimaryKeyConstraint('id', name='dbsettings_setting_pkey'),
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    module_name: Mapped[str] = mapped_column(String(255), nullable=False)
    class_name: Mapped[str] = mapped_column(String(255), nullable=False)
    attribute_name: Mapped[str] = mapped_column(String(255), nullable=False)
    value: Mapped[str] = mapped_column(String(255), nullable=False)


class DjangoContentType(Base):
    __tablename__ = 'django_content_type'
    __table_args__ = (
        PrimaryKeyConstraint('id', name='django_content_type_pkey'),
        UniqueConstraint('app_label', 'model', name='django_content_type_app_label_model_76bd3d3b_uniq')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    app_label: Mapped[str] = mapped_column(String(100), nullable=False)
    model: Mapped[str] = mapped_column(String(100), nullable=False)


class DjangoSession(Base):
    __tablename__ = 'django_session'
    __table_args__ = (
        PrimaryKeyConstraint('session_key', name='django_session_pkey'),
        Index('django_session_expire_date_a5c62663', 'expire_date'),
        Index('django_session_session_key_c0390e0f_like', 'session_key', postgresql_ops={'session_key': 'varchar_pattern_ops'})
    )

    session_key: Mapped[str] = mapped_column(String(40), primary_key=True)
    session_data: Mapped[str] = mapped_column(Text, nullable=False)
    expire_date: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)


class WebhooksWebhookendpoint(Base):
    __tablename__ = 'webhooks_webhookendpoint'
    __table_args__ = (
        PrimaryKeyConstraint('id', name='webhooks_webhookendpoint_pkey'),
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    url: Mapped[str] = mapped_column(String(1000), nullable=False)
    secret: Mapped[str] = mapped_column(String(255), nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False)
    created: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    last_delivery: Mapped[Optional[datetime.datetime]] = mapped_column(DateTime(True))


class AuthPermission(Base):
    __tablename__ = 'auth_permission'
    __table_args__ = (
        ForeignKeyConstraint(['content_type_id'], ['django_content_type.id'], deferrable=True, initially='DEFERRED', name='auth_permission_content_type_id_2f476e4b_fk_django_co'),
        PrimaryKeyConstraint('id', name='auth_permission_pkey'),
        UniqueConstraint('content_type_id', 'codename', name='auth_permission_content_type_id_codename_01ab375a_uniq'),
        Index('auth_permission_content_type_id_2f476e4b', 'content_type_id')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    content_type_id: Mapped[int] = mapped_column(Integer, nullable=False)
    codename: Mapped[str] = mapped_column(String(100), nullable=False)


class AuthUserGroups(Base):
    __tablename__ = 'auth_user_groups'
    __table_args__ = (
        ForeignKeyConstraint(['group_id'], ['auth_group.id'], deferrable=True, initially='DEFERRED', name='auth_user_groups_group_id_97559544_fk_auth_group_id'),
        ForeignKeyConstraint(['user_id'], ['auth_user.id'], deferrable=True, initially='DEFERRED', name='auth_user_groups_user_id_6a12ed8b_fk_auth_user_id'),
        PrimaryKeyConstraint('id', name='auth_user_groups_pkey'),
        UniqueConstraint('user_id', 'group_id', name='auth_user_groups_user_id_group_id_94350c0c_uniq'),
        Index('auth_user_groups_group_id_97559544', 'group_id'),
        Index('auth_user_groups_user_id_6a12ed8b', 'user_id')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, nullable=False)
    group_id: Mapped[int] = mapped_column(Integer, nullable=False)


class AuthtokenToken(Base):
    __tablename__ = 'authtoken_token'
    __table_args__ = (
        ForeignKeyConstraint(['user_id'], ['auth_user.id'], deferrable=True, initially='DEFERRED', name='authtoken_token_user_id_35299eff_fk_auth_user_id'),
        PrimaryKeyConstraint('key', name='authtoken_token_pkey'),
        UniqueConstraint('user_id', name='authtoken_token_user_id_key'),
        Index('authtoken_token_key_10f0b77e_like', 'key', postgresql_ops={'key': 'varchar_pattern_ops'})
    )

    key: Mapped[str] = mapped_column(String(40), primary_key=True)
    created: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    user_id: Mapped[int] = mapped_column(Integer, nullable=False)


class BabybuddySettings(Base):
    __tablename__ = 'babybuddy_settings'
    __table_args__ = (
        CheckConstraint('pagination_count >= 0', name='babybuddy_settings_pagination_count_check'),
        ForeignKeyConstraint(['user_id'], ['auth_user.id'], deferrable=True, initially='DEFERRED', name='babybuddy_settings_user_id_87606280_fk_auth_user_id'),
        PrimaryKeyConstraint('id', name='babybuddy_settings_pkey'),
        UniqueConstraint('user_id', name='babybuddy_settings_user_id_key')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, nullable=False)
    language: Mapped[str] = mapped_column(String(255), nullable=False)
    timezone: Mapped[str] = mapped_column(String(100), nullable=False)
    dashboard_hide_empty: Mapped[bool] = mapped_column(Boolean, nullable=False)
    pagination_count: Mapped[int] = mapped_column(Integer, nullable=False)
    dashboard_refresh_rate: Mapped[Optional[datetime.timedelta]] = mapped_column(INTERVAL)
    dashboard_hide_age: Mapped[Optional[datetime.timedelta]] = mapped_column(INTERVAL)
    access_expires: Mapped[Optional[datetime.datetime]] = mapped_column(DateTime(True))


class CoreAppdata(Base):
    __tablename__ = 'core_appdata'
    __table_args__ = (
        ForeignKeyConstraint(['child_id'], ['core_child.id'], deferrable=True, initially='DEFERRED', name='core_appdata_child_id_99d31de6_fk_core_child_id'),
        PrimaryKeyConstraint('id', name='core_appdata_pkey'),
        UniqueConstraint('child_id', 'app', 'key', name='unique_app_data_key'),
        Index('core_appdata_app_81c3cf85', 'app'),
        Index('core_appdata_app_81c3cf85_like', 'app', postgresql_ops={'app': 'varchar_pattern_ops'}),
        Index('core_appdata_child_id_99d31de6', 'child_id'),
        Index('core_appdata_key_94af654b', 'key'),
        Index('core_appdata_key_94af654b_like', 'key', postgresql_ops={'key': 'varchar_pattern_ops'})
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    app: Mapped[str] = mapped_column(String(100), nullable=False)
    key: Mapped[str] = mapped_column(String(255), nullable=False)
    value: Mapped[object] = mapped_column(JSONB, nullable=False)
    created: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    updated: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    child_id: Mapped[int] = mapped_column(Integer, nullable=False)


class CoreBmi(Base):
    __tablename__ = 'core_bmi'
    __table_args__ = (
        ForeignKeyConstraint(['child_id'], ['core_child.id'], deferrable=True, initially='DEFERRED', name='core_bmi_child_id_b4545db4_fk_core_child_id'),
        PrimaryKeyConstraint('id', name='core_bmi_pkey'),
        Index('core_bmi_child_id_b4545db4', 'child_id')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    bmi: Mapped[float] = mapped_column(Double(53), nullable=False)
    date: Mapped[datetime.date] = mapped_column(Date, nullable=False)
    child_id: Mapped[int] = mapped_column(Integer, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text)


class CoreDiaperchange(Base):
    __tablename__ = 'core_diaperchange'
    __table_args__ = (
        ForeignKeyConstraint(['child_id'], ['core_child.id'], deferrable=True, initially='DEFERRED', name='core_diaperchange_child_id_188db51b_fk_core_child_id'),
        PrimaryKeyConstraint('id', name='core_diaperchange_pkey'),
        Index('core_diaper_child_i_ea84f1_idx', 'child_id', 'time'),
        Index('core_diaperchange_child_id_188db51b', 'child_id')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    time: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    wet: Mapped[bool] = mapped_column(Boolean, nullable=False)
    solid: Mapped[bool] = mapped_column(Boolean, nullable=False)
    color: Mapped[str] = mapped_column(String(255), nullable=False)
    child_id: Mapped[int] = mapped_column(Integer, nullable=False)
    amount: Mapped[Optional[float]] = mapped_column(Double(53))
    notes: Mapped[Optional[str]] = mapped_column(Text)


class CoreFeeding(Base):
    __tablename__ = 'core_feeding'
    __table_args__ = (
        ForeignKeyConstraint(['child_id'], ['core_child.id'], deferrable=True, initially='DEFERRED', name='core_feeding_child_id_3d6de167_fk_core_child_id'),
        PrimaryKeyConstraint('id', name='core_feeding_pkey'),
        Index('core_feedin_child_i_ae9867_idx', 'child_id', 'start'),
        Index('core_feeding_child_id_3d6de167', 'child_id')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    start: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    end: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    type: Mapped[str] = mapped_column(String(255), nullable=False)
    method: Mapped[str] = mapped_column(String(255), nullable=False)
    child_id: Mapped[int] = mapped_column(Integer, nullable=False)
    duration: Mapped[Optional[datetime.timedelta]] = mapped_column(INTERVAL)
    amount: Mapped[Optional[float]] = mapped_column(Double(53))
    notes: Mapped[Optional[str]] = mapped_column(Text)


class CoreHeadcircumference(Base):
    __tablename__ = 'core_headcircumference'
    __table_args__ = (
        ForeignKeyConstraint(['child_id'], ['core_child.id'], deferrable=True, initially='DEFERRED', name='core_headcircumference_child_id_1865d1f1_fk_core_child_id'),
        PrimaryKeyConstraint('id', name='core_headcircumference_pkey'),
        Index('core_headcircumference_child_id_1865d1f1', 'child_id')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    head_circumference: Mapped[float] = mapped_column(Double(53), nullable=False)
    date: Mapped[datetime.date] = mapped_column(Date, nullable=False)
    child_id: Mapped[int] = mapped_column(Integer, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text)


class CoreHeight(Base):
    __tablename__ = 'core_height'
    __table_args__ = (
        ForeignKeyConstraint(['child_id'], ['core_child.id'], deferrable=True, initially='DEFERRED', name='core_height_child_id_150d2160_fk_core_child_id'),
        PrimaryKeyConstraint('id', name='core_height_pkey'),
        Index('core_height_child_id_150d2160', 'child_id')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    height: Mapped[float] = mapped_column(Double(53), nullable=False)
    date: Mapped[datetime.date] = mapped_column(Date, nullable=False)
    child_id: Mapped[int] = mapped_column(Integer, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text)


class CoreMedication(Base):
    __tablename__ = 'core_medication'
    __table_args__ = (
        ForeignKeyConstraint(['child_id'], ['core_child.id'], deferrable=True, initially='DEFERRED', name='core_medication_child_id_a9e29c6f_fk_core_child_id'),
        PrimaryKeyConstraint('id', name='core_medication_pkey'),
        Index('core_medication_child_id_a9e29c6f', 'child_id'),
        Index('core_medication_name_9481cc5f', 'name'),
        Index('core_medication_name_9481cc5f_like', 'name', postgresql_ops={'name': 'varchar_pattern_ops'}),
        Index('core_medication_time_800ab6fa', 'time')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    dosage_unit: Mapped[str] = mapped_column(String(20), nullable=False)
    time: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    child_id: Mapped[int] = mapped_column(Integer, nullable=False)
    dosage: Mapped[Optional[float]] = mapped_column(Double(53))
    next_dose_interval: Mapped[Optional[datetime.timedelta]] = mapped_column(INTERVAL)
    notes: Mapped[Optional[str]] = mapped_column(Text)


class CoreNote(Base):
    __tablename__ = 'core_note'
    __table_args__ = (
        ForeignKeyConstraint(['child_id'], ['core_child.id'], deferrable=True, initially='DEFERRED', name='core_note_child_id_5d68ed81_fk_core_child_id'),
        PrimaryKeyConstraint('id', name='core_note_pkey'),
        Index('core_note_child_id_5d68ed81', 'child_id')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    note: Mapped[str] = mapped_column(Text, nullable=False)
    time: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    child_id: Mapped[int] = mapped_column(Integer, nullable=False)
    image: Mapped[Optional[str]] = mapped_column(String(100))


class CorePumping(Base):
    __tablename__ = 'core_pumping'
    __table_args__ = (
        ForeignKeyConstraint(['child_id'], ['core_child.id'], deferrable=True, initially='DEFERRED', name='core_pumping_child_id_88568896_fk_core_child_id'),
        PrimaryKeyConstraint('id', name='core_pumping_pkey'),
        Index('core_pumpin_child_i_5afcd2_idx', 'child_id', 'start'),
        Index('core_pumping_child_id_88568896', 'child_id')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    amount: Mapped[float] = mapped_column(Double(53), nullable=False)
    child_id: Mapped[int] = mapped_column(Integer, nullable=False)
    start: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    end: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    duration: Mapped[Optional[datetime.timedelta]] = mapped_column(INTERVAL)


class CoreSleep(Base):
    __tablename__ = 'core_sleep'
    __table_args__ = (
        ForeignKeyConstraint(['child_id'], ['core_child.id'], deferrable=True, initially='DEFERRED', name='core_sleep_child_id_f63ed3ef_fk_core_child_id'),
        PrimaryKeyConstraint('id', name='core_sleep_pkey'),
        Index('core_sleep_child_i_0c4c31_idx', 'child_id', 'start'),
        Index('core_sleep_child_id_f63ed3ef', 'child_id')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    start: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    end: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    child_id: Mapped[int] = mapped_column(Integer, nullable=False)
    nap: Mapped[bool] = mapped_column(Boolean, nullable=False)
    duration: Mapped[Optional[datetime.timedelta]] = mapped_column(INTERVAL)
    notes: Mapped[Optional[str]] = mapped_column(Text)


class CoreTagged(Base):
    __tablename__ = 'core_tagged'
    __table_args__ = (
        ForeignKeyConstraint(['content_type_id'], ['django_content_type.id'], deferrable=True, initially='DEFERRED', name='core_tagged_content_type_id_009def07_fk_django_content_type_id'),
        ForeignKeyConstraint(['tag_id'], ['core_tag.id'], deferrable=True, initially='DEFERRED', name='core_tagged_tag_id_c62bddc2_fk_core_tag_id'),
        PrimaryKeyConstraint('id', name='core_tagged_pkey'),
        Index('core_tagged_content_type_id_009def07', 'content_type_id'),
        Index('core_tagged_object_id_a5804ef5', 'object_id'),
        Index('core_tagged_tag_id_c62bddc2', 'tag_id')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    object_id: Mapped[int] = mapped_column(Integer, nullable=False)
    content_type_id: Mapped[int] = mapped_column(Integer, nullable=False)
    tag_id: Mapped[int] = mapped_column(Integer, nullable=False)


class CoreTemperature(Base):
    __tablename__ = 'core_temperature'
    __table_args__ = (
        ForeignKeyConstraint(['child_id'], ['core_child.id'], deferrable=True, initially='DEFERRED', name='core_temperature_child_id_cc2e92dc_fk_core_child_id'),
        PrimaryKeyConstraint('id', name='core_temperature_pkey'),
        Index('core_temperature_child_id_cc2e92dc', 'child_id')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    temperature: Mapped[float] = mapped_column(Double(53), nullable=False)
    time: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    child_id: Mapped[int] = mapped_column(Integer, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text)


class CoreTimer(Base):
    __tablename__ = 'core_timer'
    __table_args__ = (
        ForeignKeyConstraint(['child_id'], ['core_child.id'], deferrable=True, initially='DEFERRED', name='core_timer_child_id_8f2216f0_fk_core_child_id'),
        ForeignKeyConstraint(['user_id'], ['auth_user.id'], deferrable=True, initially='DEFERRED', name='core_timer_user_id_c07f16b8_fk_auth_user_id'),
        PrimaryKeyConstraint('id', name='core_timer_pkey'),
        Index('core_timer_child_id_8f2216f0', 'child_id'),
        Index('core_timer_user_id_c07f16b8', 'user_id')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    start: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False)
    user_id: Mapped[int] = mapped_column(Integer, nullable=False)
    name: Mapped[Optional[str]] = mapped_column(String(255))
    child_id: Mapped[Optional[int]] = mapped_column(Integer)


class CoreTummytime(Base):
    __tablename__ = 'core_tummytime'
    __table_args__ = (
        ForeignKeyConstraint(['child_id'], ['core_child.id'], deferrable=True, initially='DEFERRED', name='core_tummytime_child_id_ebab8909_fk_core_child_id'),
        PrimaryKeyConstraint('id', name='core_tummytime_pkey'),
        Index('core_tummyt_child_i_5f8496_idx', 'child_id', 'start'),
        Index('core_tummytime_child_id_ebab8909', 'child_id')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    start: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    end: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    milestone: Mapped[str] = mapped_column(String(255), nullable=False)
    child_id: Mapped[int] = mapped_column(Integer, nullable=False)
    duration: Mapped[Optional[datetime.timedelta]] = mapped_column(INTERVAL)
    notes: Mapped[Optional[str]] = mapped_column(Text)


class CoreWeight(Base):
    __tablename__ = 'core_weight'
    __table_args__ = (
        ForeignKeyConstraint(['child_id'], ['core_child.id'], deferrable=True, initially='DEFERRED', name='core_weight_child_id_5c558c78_fk_core_child_id'),
        PrimaryKeyConstraint('id', name='core_weight_pkey'),
        Index('core_weight_child_id_5c558c78', 'child_id')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    weight: Mapped[float] = mapped_column(Double(53), nullable=False)
    date: Mapped[datetime.date] = mapped_column(Date, nullable=False)
    child_id: Mapped[int] = mapped_column(Integer, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text)


class DjangoAdminLog(Base):
    __tablename__ = 'django_admin_log'
    __table_args__ = (
        CheckConstraint('action_flag >= 0', name='django_admin_log_action_flag_check'),
        ForeignKeyConstraint(['content_type_id'], ['django_content_type.id'], deferrable=True, initially='DEFERRED', name='django_admin_log_content_type_id_c4bce8eb_fk_django_co'),
        ForeignKeyConstraint(['user_id'], ['auth_user.id'], deferrable=True, initially='DEFERRED', name='django_admin_log_user_id_c564eba6_fk_auth_user_id'),
        PrimaryKeyConstraint('id', name='django_admin_log_pkey'),
        Index('django_admin_log_content_type_id_c4bce8eb', 'content_type_id'),
        Index('django_admin_log_user_id_c564eba6', 'user_id')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    action_time: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    object_repr: Mapped[str] = mapped_column(String(200), nullable=False)
    action_flag: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    change_message: Mapped[str] = mapped_column(Text, nullable=False)
    user_id: Mapped[int] = mapped_column(Integer, nullable=False)
    object_id: Mapped[Optional[str]] = mapped_column(Text)
    content_type_id: Mapped[Optional[int]] = mapped_column(Integer)


class WebhooksWebhookevent(Base):
    __tablename__ = 'webhooks_webhookevent'
    __table_args__ = (
        CheckConstraint('attempts >= 0', name='webhooks_webhookevent_attempts_check'),
        ForeignKeyConstraint(['endpoint_id'], ['webhooks_webhookendpoint.id'], deferrable=True, initially='DEFERRED', name='webhooks_webhookeven_endpoint_id_a612e0ab_fk_webhooks_'),
        PrimaryKeyConstraint('id', name='webhooks_webhookevent_pkey'),
        UniqueConstraint('event_id', name='webhooks_webhookevent_event_id_key'),
        Index('webhooks_webhookevent_endpoint_id_a612e0ab', 'endpoint_id'),
        Index('webhooks_webhookevent_next_attempt_9ccbccf7', 'next_attempt')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    event_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False)
    type: Mapped[str] = mapped_column(String(255), nullable=False)
    object_id: Mapped[str] = mapped_column(String(255), nullable=False)
    created: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    attempts: Mapped[int] = mapped_column(Integer, nullable=False)
    last_error: Mapped[str] = mapped_column(String(255), nullable=False)
    endpoint_id: Mapped[int] = mapped_column(Integer, nullable=False)
    next_attempt: Mapped[Optional[datetime.datetime]] = mapped_column(DateTime(True))


class AuthGroupPermissions(Base):
    __tablename__ = 'auth_group_permissions'
    __table_args__ = (
        ForeignKeyConstraint(['group_id'], ['auth_group.id'], deferrable=True, initially='DEFERRED', name='auth_group_permissions_group_id_b120cbf9_fk_auth_group_id'),
        ForeignKeyConstraint(['permission_id'], ['auth_permission.id'], deferrable=True, initially='DEFERRED', name='auth_group_permissio_permission_id_84c5c92e_fk_auth_perm'),
        PrimaryKeyConstraint('id', name='auth_group_permissions_pkey'),
        UniqueConstraint('group_id', 'permission_id', name='auth_group_permissions_group_id_permission_id_0cd325b0_uniq'),
        Index('auth_group_permissions_group_id_b120cbf9', 'group_id'),
        Index('auth_group_permissions_permission_id_84c5c92e', 'permission_id')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    group_id: Mapped[int] = mapped_column(Integer, nullable=False)
    permission_id: Mapped[int] = mapped_column(Integer, nullable=False)


class AuthUserUserPermissions(Base):
    __tablename__ = 'auth_user_user_permissions'
    __table_args__ = (
        ForeignKeyConstraint(['permission_id'], ['auth_permission.id'], deferrable=True, initially='DEFERRED', name='auth_user_user_permi_permission_id_1fbb5f2c_fk_auth_perm'),
        ForeignKeyConstraint(['user_id'], ['auth_user.id'], deferrable=True, initially='DEFERRED', name='auth_user_user_permissions_user_id_a95ead1b_fk_auth_user_id'),
        PrimaryKeyConstraint('id', name='auth_user_user_permissions_pkey'),
        UniqueConstraint('user_id', 'permission_id', name='auth_user_user_permissions_user_id_permission_id_14a6b632_uniq'),
        Index('auth_user_user_permissions_permission_id_1fbb5f2c', 'permission_id'),
        Index('auth_user_user_permissions_user_id_a95ead1b', 'user_id')
    )

    id: Mapped[int] = mapped_column(Integer, Identity(start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(Integer, nullable=False)
    permission_id: Mapped[int] = mapped_column(Integer, nullable=False)
