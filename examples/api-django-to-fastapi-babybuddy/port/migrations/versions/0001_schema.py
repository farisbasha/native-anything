"""The original's schema: every table, column, index and constraint of a database the original's Django migrations
build at the pinned commit, under the same names (generated with `alembic revision --autogenerate` from app/schema.py).

Revision ID: 0001
Revises: 
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '0001'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('auth_group',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('name', sa.String(length=150), nullable=False),
    sa.PrimaryKeyConstraint('id', name='auth_group_pkey'),
    sa.UniqueConstraint('name', name='auth_group_name_key')
    )
    op.create_index('auth_group_name_a6ea08ec_like', 'auth_group', ['name'], unique=False, postgresql_ops={'name': 'varchar_pattern_ops'})
    op.create_table('auth_user',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('password', sa.String(length=128), nullable=False),
    sa.Column('is_superuser', sa.Boolean(), nullable=False),
    sa.Column('username', sa.String(length=150), nullable=False),
    sa.Column('first_name', sa.String(length=150), nullable=False),
    sa.Column('last_name', sa.String(length=150), nullable=False),
    sa.Column('email', sa.String(length=254), nullable=False),
    sa.Column('is_staff', sa.Boolean(), nullable=False),
    sa.Column('is_active', sa.Boolean(), nullable=False),
    sa.Column('date_joined', sa.DateTime(timezone=True), nullable=False),
    sa.Column('last_login', sa.DateTime(timezone=True), nullable=True),
    sa.PrimaryKeyConstraint('id', name='auth_user_pkey'),
    sa.UniqueConstraint('username', name='auth_user_username_key')
    )
    op.create_index('auth_user_username_6821ab7c_like', 'auth_user', ['username'], unique=False, postgresql_ops={'username': 'varchar_pattern_ops'})
    op.create_table('axes_accessattempt',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('user_agent', sa.String(length=255), nullable=False),
    sa.Column('http_accept', sa.String(length=1025), nullable=False),
    sa.Column('path_info', sa.String(length=255), nullable=False),
    sa.Column('attempt_time', sa.DateTime(timezone=True), nullable=False),
    sa.Column('get_data', sa.Text(), nullable=False),
    sa.Column('post_data', sa.Text(), nullable=False),
    sa.Column('failures_since_start', sa.Integer(), nullable=False),
    sa.Column('ip_address', postgresql.INET(), nullable=True),
    sa.Column('username', sa.String(length=255), nullable=True),
    sa.CheckConstraint('failures_since_start >= 0', name='axes_accessattempt_failures_since_start_check'),
    sa.PrimaryKeyConstraint('id', name='axes_accessattempt_pkey'),
    sa.UniqueConstraint('username', 'ip_address', 'user_agent', name='axes_accessattempt_username_ip_address_user_agent_8ea22282_uniq')
    )
    op.create_index('axes_accessattempt_ip_address_10922d9c', 'axes_accessattempt', ['ip_address'], unique=False)
    op.create_index('axes_accessattempt_user_agent_ad89678b', 'axes_accessattempt', ['user_agent'], unique=False)
    op.create_index('axes_accessattempt_user_agent_ad89678b_like', 'axes_accessattempt', ['user_agent'], unique=False, postgresql_ops={'user_agent': 'varchar_pattern_ops'})
    op.create_index('axes_accessattempt_username_3f2d4ca0', 'axes_accessattempt', ['username'], unique=False)
    op.create_index('axes_accessattempt_username_3f2d4ca0_like', 'axes_accessattempt', ['username'], unique=False, postgresql_ops={'username': 'varchar_pattern_ops'})
    op.create_table('axes_accessfailurelog',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('user_agent', sa.String(length=255), nullable=False),
    sa.Column('http_accept', sa.String(length=1025), nullable=False),
    sa.Column('path_info', sa.String(length=255), nullable=False),
    sa.Column('attempt_time', sa.DateTime(timezone=True), nullable=False),
    sa.Column('locked_out', sa.Boolean(), nullable=False),
    sa.Column('ip_address', postgresql.INET(), nullable=True),
    sa.Column('username', sa.String(length=255), nullable=True),
    sa.PrimaryKeyConstraint('id', name='axes_accessfailurelog_pkey')
    )
    op.create_index('axes_accessfailurelog_ip_address_2e9f5a7f', 'axes_accessfailurelog', ['ip_address'], unique=False)
    op.create_index('axes_accessfailurelog_user_agent_ea145dda', 'axes_accessfailurelog', ['user_agent'], unique=False)
    op.create_index('axes_accessfailurelog_user_agent_ea145dda_like', 'axes_accessfailurelog', ['user_agent'], unique=False, postgresql_ops={'user_agent': 'varchar_pattern_ops'})
    op.create_index('axes_accessfailurelog_username_a8b7e8a4', 'axes_accessfailurelog', ['username'], unique=False)
    op.create_index('axes_accessfailurelog_username_a8b7e8a4_like', 'axes_accessfailurelog', ['username'], unique=False, postgresql_ops={'username': 'varchar_pattern_ops'})
    op.create_table('axes_accesslog',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('user_agent', sa.String(length=255), nullable=False),
    sa.Column('http_accept', sa.String(length=1025), nullable=False),
    sa.Column('path_info', sa.String(length=255), nullable=False),
    sa.Column('attempt_time', sa.DateTime(timezone=True), nullable=False),
    sa.Column('session_hash', sa.String(length=64), nullable=False),
    sa.Column('ip_address', postgresql.INET(), nullable=True),
    sa.Column('username', sa.String(length=255), nullable=True),
    sa.Column('logout_time', sa.DateTime(timezone=True), nullable=True),
    sa.PrimaryKeyConstraint('id', name='axes_accesslog_pkey')
    )
    op.create_index('axes_accesslog_ip_address_86b417e5', 'axes_accesslog', ['ip_address'], unique=False)
    op.create_index('axes_accesslog_user_agent_0e659004', 'axes_accesslog', ['user_agent'], unique=False)
    op.create_index('axes_accesslog_user_agent_0e659004_like', 'axes_accesslog', ['user_agent'], unique=False, postgresql_ops={'user_agent': 'varchar_pattern_ops'})
    op.create_index('axes_accesslog_username_df93064b', 'axes_accesslog', ['username'], unique=False)
    op.create_index('axes_accesslog_username_df93064b_like', 'axes_accesslog', ['username'], unique=False, postgresql_ops={'username': 'varchar_pattern_ops'})
    op.create_table('cache_default',
    sa.Column('cache_key', sa.String(length=255), nullable=False),
    sa.Column('value', sa.Text(), nullable=False),
    sa.Column('expires', sa.DateTime(timezone=True), nullable=False),
    sa.PrimaryKeyConstraint('cache_key', name='cache_default_pkey')
    )
    op.create_index('cache_default_expires', 'cache_default', ['expires'], unique=False)
    op.create_table('core_child',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('first_name', sa.String(length=255), nullable=False),
    sa.Column('last_name', sa.String(length=255), nullable=False),
    sa.Column('birth_date', sa.Date(), nullable=False),
    sa.Column('slug', sa.String(length=100), nullable=False),
    sa.Column('picture', sa.String(length=100), nullable=True),
    sa.Column('birth_time', sa.Time(), nullable=True),
    sa.Column('due_date', sa.Date(), nullable=True),
    sa.PrimaryKeyConstraint('id', name='core_child_pkey'),
    sa.UniqueConstraint('slug', name='core_child_slug_key')
    )
    op.create_index('core_child_slug_13813870_like', 'core_child', ['slug'], unique=False, postgresql_ops={'slug': 'varchar_pattern_ops'})
    op.create_table('core_heightpercentile',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('age_in_days', postgresql.INTERVAL(), nullable=False),
    sa.Column('p3_height', sa.Double(precision=53), nullable=False),
    sa.Column('p15_height', sa.Double(precision=53), nullable=False),
    sa.Column('p50_height', sa.Double(precision=53), nullable=False),
    sa.Column('p85_height', sa.Double(precision=53), nullable=False),
    sa.Column('p97_height', sa.Double(precision=53), nullable=False),
    sa.Column('sex', sa.String(length=255), nullable=False),
    sa.PrimaryKeyConstraint('id', name='core_heightpercentile_pkey'),
    sa.UniqueConstraint('age_in_days', 'sex', name='unique_age_sex_height')
    )
    op.create_table('core_tag',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('name', sa.String(length=100), nullable=False),
    sa.Column('slug', sa.String(length=100), nullable=False),
    sa.Column('color', sa.String(length=32), nullable=False),
    sa.Column('last_used', sa.DateTime(timezone=True), nullable=False),
    sa.PrimaryKeyConstraint('id', name='core_tag_pkey'),
    sa.UniqueConstraint('name', name='core_tag_name_key'),
    sa.UniqueConstraint('slug', name='core_tag_slug_key')
    )
    op.create_index('core_tag_name_5f34f44c_like', 'core_tag', ['name'], unique=False, postgresql_ops={'name': 'varchar_pattern_ops'})
    op.create_index('core_tag_slug_466bcce3_like', 'core_tag', ['slug'], unique=False, postgresql_ops={'slug': 'varchar_pattern_ops'})
    op.create_table('core_weightpercentile',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('age_in_days', postgresql.INTERVAL(), nullable=False),
    sa.Column('p3_weight', sa.Double(precision=53), nullable=False),
    sa.Column('p15_weight', sa.Double(precision=53), nullable=False),
    sa.Column('p50_weight', sa.Double(precision=53), nullable=False),
    sa.Column('p85_weight', sa.Double(precision=53), nullable=False),
    sa.Column('p97_weight', sa.Double(precision=53), nullable=False),
    sa.Column('sex', sa.String(length=255), nullable=False),
    sa.PrimaryKeyConstraint('id', name='core_weightpercentile_pkey'),
    sa.UniqueConstraint('age_in_days', 'sex', name='unique_age_sex')
    )
    op.create_table('dbsettings_setting',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('module_name', sa.String(length=255), nullable=False),
    sa.Column('class_name', sa.String(length=255), nullable=False),
    sa.Column('attribute_name', sa.String(length=255), nullable=False),
    sa.Column('value', sa.String(length=255), nullable=False),
    sa.PrimaryKeyConstraint('id', name='dbsettings_setting_pkey')
    )
    op.create_table('django_content_type',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('app_label', sa.String(length=100), nullable=False),
    sa.Column('model', sa.String(length=100), nullable=False),
    sa.PrimaryKeyConstraint('id', name='django_content_type_pkey'),
    sa.UniqueConstraint('app_label', 'model', name='django_content_type_app_label_model_76bd3d3b_uniq')
    )
    op.create_table('django_session',
    sa.Column('session_key', sa.String(length=40), nullable=False),
    sa.Column('session_data', sa.Text(), nullable=False),
    sa.Column('expire_date', sa.DateTime(timezone=True), nullable=False),
    sa.PrimaryKeyConstraint('session_key', name='django_session_pkey')
    )
    op.create_index('django_session_expire_date_a5c62663', 'django_session', ['expire_date'], unique=False)
    op.create_index('django_session_session_key_c0390e0f_like', 'django_session', ['session_key'], unique=False, postgresql_ops={'session_key': 'varchar_pattern_ops'})
    op.create_table('webhooks_webhookendpoint',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('name', sa.String(length=255), nullable=False),
    sa.Column('url', sa.String(length=1000), nullable=False),
    sa.Column('secret', sa.String(length=255), nullable=False),
    sa.Column('active', sa.Boolean(), nullable=False),
    sa.Column('created', sa.DateTime(timezone=True), nullable=False),
    sa.Column('last_delivery', sa.DateTime(timezone=True), nullable=True),
    sa.PrimaryKeyConstraint('id', name='webhooks_webhookendpoint_pkey')
    )
    op.create_table('auth_permission',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('name', sa.String(length=255), nullable=False),
    sa.Column('content_type_id', sa.Integer(), nullable=False),
    sa.Column('codename', sa.String(length=100), nullable=False),
    sa.ForeignKeyConstraint(['content_type_id'], ['django_content_type.id'], name='auth_permission_content_type_id_2f476e4b_fk_django_co', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='auth_permission_pkey'),
    sa.UniqueConstraint('content_type_id', 'codename', name='auth_permission_content_type_id_codename_01ab375a_uniq')
    )
    op.create_index('auth_permission_content_type_id_2f476e4b', 'auth_permission', ['content_type_id'], unique=False)
    op.create_table('auth_user_groups',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('group_id', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['group_id'], ['auth_group.id'], name='auth_user_groups_group_id_97559544_fk_auth_group_id', initially='DEFERRED', deferrable=True),
    sa.ForeignKeyConstraint(['user_id'], ['auth_user.id'], name='auth_user_groups_user_id_6a12ed8b_fk_auth_user_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='auth_user_groups_pkey'),
    sa.UniqueConstraint('user_id', 'group_id', name='auth_user_groups_user_id_group_id_94350c0c_uniq')
    )
    op.create_index('auth_user_groups_group_id_97559544', 'auth_user_groups', ['group_id'], unique=False)
    op.create_index('auth_user_groups_user_id_6a12ed8b', 'auth_user_groups', ['user_id'], unique=False)
    op.create_table('authtoken_token',
    sa.Column('key', sa.String(length=40), nullable=False),
    sa.Column('created', sa.DateTime(timezone=True), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['auth_user.id'], name='authtoken_token_user_id_35299eff_fk_auth_user_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('key', name='authtoken_token_pkey'),
    sa.UniqueConstraint('user_id', name='authtoken_token_user_id_key')
    )
    op.create_index('authtoken_token_key_10f0b77e_like', 'authtoken_token', ['key'], unique=False, postgresql_ops={'key': 'varchar_pattern_ops'})
    op.create_table('babybuddy_settings',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('language', sa.String(length=255), nullable=False),
    sa.Column('timezone', sa.String(length=100), nullable=False),
    sa.Column('dashboard_hide_empty', sa.Boolean(), nullable=False),
    sa.Column('pagination_count', sa.Integer(), nullable=False),
    sa.Column('dashboard_refresh_rate', postgresql.INTERVAL(), nullable=True),
    sa.Column('dashboard_hide_age', postgresql.INTERVAL(), nullable=True),
    sa.Column('access_expires', sa.DateTime(timezone=True), nullable=True),
    sa.CheckConstraint('pagination_count >= 0', name='babybuddy_settings_pagination_count_check'),
    sa.ForeignKeyConstraint(['user_id'], ['auth_user.id'], name='babybuddy_settings_user_id_87606280_fk_auth_user_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='babybuddy_settings_pkey'),
    sa.UniqueConstraint('user_id', name='babybuddy_settings_user_id_key')
    )
    op.create_table('core_appdata',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('app', sa.String(length=100), nullable=False),
    sa.Column('key', sa.String(length=255), nullable=False),
    sa.Column('value', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
    sa.Column('created', sa.DateTime(timezone=True), nullable=False),
    sa.Column('updated', sa.DateTime(timezone=True), nullable=False),
    sa.Column('child_id', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['child_id'], ['core_child.id'], name='core_appdata_child_id_99d31de6_fk_core_child_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='core_appdata_pkey'),
    sa.UniqueConstraint('child_id', 'app', 'key', name='unique_app_data_key')
    )
    op.create_index('core_appdata_app_81c3cf85', 'core_appdata', ['app'], unique=False)
    op.create_index('core_appdata_app_81c3cf85_like', 'core_appdata', ['app'], unique=False, postgresql_ops={'app': 'varchar_pattern_ops'})
    op.create_index('core_appdata_child_id_99d31de6', 'core_appdata', ['child_id'], unique=False)
    op.create_index('core_appdata_key_94af654b', 'core_appdata', ['key'], unique=False)
    op.create_index('core_appdata_key_94af654b_like', 'core_appdata', ['key'], unique=False, postgresql_ops={'key': 'varchar_pattern_ops'})
    op.create_table('core_bmi',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('bmi', sa.Double(precision=53), nullable=False),
    sa.Column('date', sa.Date(), nullable=False),
    sa.Column('child_id', sa.Integer(), nullable=False),
    sa.Column('notes', sa.Text(), nullable=True),
    sa.ForeignKeyConstraint(['child_id'], ['core_child.id'], name='core_bmi_child_id_b4545db4_fk_core_child_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='core_bmi_pkey')
    )
    op.create_index('core_bmi_child_id_b4545db4', 'core_bmi', ['child_id'], unique=False)
    op.create_table('core_diaperchange',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('time', sa.DateTime(timezone=True), nullable=False),
    sa.Column('wet', sa.Boolean(), nullable=False),
    sa.Column('solid', sa.Boolean(), nullable=False),
    sa.Column('color', sa.String(length=255), nullable=False),
    sa.Column('child_id', sa.Integer(), nullable=False),
    sa.Column('amount', sa.Double(precision=53), nullable=True),
    sa.Column('notes', sa.Text(), nullable=True),
    sa.ForeignKeyConstraint(['child_id'], ['core_child.id'], name='core_diaperchange_child_id_188db51b_fk_core_child_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='core_diaperchange_pkey')
    )
    op.create_index('core_diaper_child_i_ea84f1_idx', 'core_diaperchange', ['child_id', 'time'], unique=False)
    op.create_index('core_diaperchange_child_id_188db51b', 'core_diaperchange', ['child_id'], unique=False)
    op.create_table('core_feeding',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('start', sa.DateTime(timezone=True), nullable=False),
    sa.Column('end', sa.DateTime(timezone=True), nullable=False),
    sa.Column('type', sa.String(length=255), nullable=False),
    sa.Column('method', sa.String(length=255), nullable=False),
    sa.Column('child_id', sa.Integer(), nullable=False),
    sa.Column('duration', postgresql.INTERVAL(), nullable=True),
    sa.Column('amount', sa.Double(precision=53), nullable=True),
    sa.Column('notes', sa.Text(), nullable=True),
    sa.ForeignKeyConstraint(['child_id'], ['core_child.id'], name='core_feeding_child_id_3d6de167_fk_core_child_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='core_feeding_pkey')
    )
    op.create_index('core_feedin_child_i_ae9867_idx', 'core_feeding', ['child_id', 'start'], unique=False)
    op.create_index('core_feeding_child_id_3d6de167', 'core_feeding', ['child_id'], unique=False)
    op.create_table('core_headcircumference',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('head_circumference', sa.Double(precision=53), nullable=False),
    sa.Column('date', sa.Date(), nullable=False),
    sa.Column('child_id', sa.Integer(), nullable=False),
    sa.Column('notes', sa.Text(), nullable=True),
    sa.ForeignKeyConstraint(['child_id'], ['core_child.id'], name='core_headcircumference_child_id_1865d1f1_fk_core_child_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='core_headcircumference_pkey')
    )
    op.create_index('core_headcircumference_child_id_1865d1f1', 'core_headcircumference', ['child_id'], unique=False)
    op.create_table('core_height',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('height', sa.Double(precision=53), nullable=False),
    sa.Column('date', sa.Date(), nullable=False),
    sa.Column('child_id', sa.Integer(), nullable=False),
    sa.Column('notes', sa.Text(), nullable=True),
    sa.ForeignKeyConstraint(['child_id'], ['core_child.id'], name='core_height_child_id_150d2160_fk_core_child_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='core_height_pkey')
    )
    op.create_index('core_height_child_id_150d2160', 'core_height', ['child_id'], unique=False)
    op.create_table('core_medication',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('name', sa.String(length=255), nullable=False),
    sa.Column('dosage_unit', sa.String(length=20), nullable=False),
    sa.Column('time', sa.DateTime(timezone=True), nullable=False),
    sa.Column('child_id', sa.Integer(), nullable=False),
    sa.Column('dosage', sa.Double(precision=53), nullable=True),
    sa.Column('next_dose_interval', postgresql.INTERVAL(), nullable=True),
    sa.Column('notes', sa.Text(), nullable=True),
    sa.ForeignKeyConstraint(['child_id'], ['core_child.id'], name='core_medication_child_id_a9e29c6f_fk_core_child_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='core_medication_pkey')
    )
    op.create_index('core_medication_child_id_a9e29c6f', 'core_medication', ['child_id'], unique=False)
    op.create_index('core_medication_name_9481cc5f', 'core_medication', ['name'], unique=False)
    op.create_index('core_medication_name_9481cc5f_like', 'core_medication', ['name'], unique=False, postgresql_ops={'name': 'varchar_pattern_ops'})
    op.create_index('core_medication_time_800ab6fa', 'core_medication', ['time'], unique=False)
    op.create_table('core_note',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('note', sa.Text(), nullable=False),
    sa.Column('time', sa.DateTime(timezone=True), nullable=False),
    sa.Column('child_id', sa.Integer(), nullable=False),
    sa.Column('image', sa.String(length=100), nullable=True),
    sa.ForeignKeyConstraint(['child_id'], ['core_child.id'], name='core_note_child_id_5d68ed81_fk_core_child_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='core_note_pkey')
    )
    op.create_index('core_note_child_id_5d68ed81', 'core_note', ['child_id'], unique=False)
    op.create_table('core_pumping',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('amount', sa.Double(precision=53), nullable=False),
    sa.Column('child_id', sa.Integer(), nullable=False),
    sa.Column('start', sa.DateTime(timezone=True), nullable=False),
    sa.Column('end', sa.DateTime(timezone=True), nullable=False),
    sa.Column('notes', sa.Text(), nullable=True),
    sa.Column('duration', postgresql.INTERVAL(), nullable=True),
    sa.ForeignKeyConstraint(['child_id'], ['core_child.id'], name='core_pumping_child_id_88568896_fk_core_child_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='core_pumping_pkey')
    )
    op.create_index('core_pumpin_child_i_5afcd2_idx', 'core_pumping', ['child_id', 'start'], unique=False)
    op.create_index('core_pumping_child_id_88568896', 'core_pumping', ['child_id'], unique=False)
    op.create_table('core_sleep',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('start', sa.DateTime(timezone=True), nullable=False),
    sa.Column('end', sa.DateTime(timezone=True), nullable=False),
    sa.Column('child_id', sa.Integer(), nullable=False),
    sa.Column('nap', sa.Boolean(), nullable=False),
    sa.Column('duration', postgresql.INTERVAL(), nullable=True),
    sa.Column('notes', sa.Text(), nullable=True),
    sa.ForeignKeyConstraint(['child_id'], ['core_child.id'], name='core_sleep_child_id_f63ed3ef_fk_core_child_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='core_sleep_pkey')
    )
    op.create_index('core_sleep_child_i_0c4c31_idx', 'core_sleep', ['child_id', 'start'], unique=False)
    op.create_index('core_sleep_child_id_f63ed3ef', 'core_sleep', ['child_id'], unique=False)
    op.create_table('core_tagged',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('object_id', sa.Integer(), nullable=False),
    sa.Column('content_type_id', sa.Integer(), nullable=False),
    sa.Column('tag_id', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['content_type_id'], ['django_content_type.id'], name='core_tagged_content_type_id_009def07_fk_django_content_type_id', initially='DEFERRED', deferrable=True),
    sa.ForeignKeyConstraint(['tag_id'], ['core_tag.id'], name='core_tagged_tag_id_c62bddc2_fk_core_tag_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='core_tagged_pkey')
    )
    op.create_index('core_tagged_content_type_id_009def07', 'core_tagged', ['content_type_id'], unique=False)
    op.create_index('core_tagged_object_id_a5804ef5', 'core_tagged', ['object_id'], unique=False)
    op.create_index('core_tagged_tag_id_c62bddc2', 'core_tagged', ['tag_id'], unique=False)
    op.create_table('core_temperature',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('temperature', sa.Double(precision=53), nullable=False),
    sa.Column('time', sa.DateTime(timezone=True), nullable=False),
    sa.Column('child_id', sa.Integer(), nullable=False),
    sa.Column('notes', sa.Text(), nullable=True),
    sa.ForeignKeyConstraint(['child_id'], ['core_child.id'], name='core_temperature_child_id_cc2e92dc_fk_core_child_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='core_temperature_pkey')
    )
    op.create_index('core_temperature_child_id_cc2e92dc', 'core_temperature', ['child_id'], unique=False)
    op.create_table('core_timer',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('start', sa.DateTime(timezone=True), nullable=False),
    sa.Column('active', sa.Boolean(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('name', sa.String(length=255), nullable=True),
    sa.Column('child_id', sa.Integer(), nullable=True),
    sa.ForeignKeyConstraint(['child_id'], ['core_child.id'], name='core_timer_child_id_8f2216f0_fk_core_child_id', initially='DEFERRED', deferrable=True),
    sa.ForeignKeyConstraint(['user_id'], ['auth_user.id'], name='core_timer_user_id_c07f16b8_fk_auth_user_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='core_timer_pkey')
    )
    op.create_index('core_timer_child_id_8f2216f0', 'core_timer', ['child_id'], unique=False)
    op.create_index('core_timer_user_id_c07f16b8', 'core_timer', ['user_id'], unique=False)
    op.create_table('core_tummytime',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('start', sa.DateTime(timezone=True), nullable=False),
    sa.Column('end', sa.DateTime(timezone=True), nullable=False),
    sa.Column('milestone', sa.String(length=255), nullable=False),
    sa.Column('child_id', sa.Integer(), nullable=False),
    sa.Column('duration', postgresql.INTERVAL(), nullable=True),
    sa.Column('notes', sa.Text(), nullable=True),
    sa.ForeignKeyConstraint(['child_id'], ['core_child.id'], name='core_tummytime_child_id_ebab8909_fk_core_child_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='core_tummytime_pkey')
    )
    op.create_index('core_tummyt_child_i_5f8496_idx', 'core_tummytime', ['child_id', 'start'], unique=False)
    op.create_index('core_tummytime_child_id_ebab8909', 'core_tummytime', ['child_id'], unique=False)
    op.create_table('core_weight',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('weight', sa.Double(precision=53), nullable=False),
    sa.Column('date', sa.Date(), nullable=False),
    sa.Column('child_id', sa.Integer(), nullable=False),
    sa.Column('notes', sa.Text(), nullable=True),
    sa.ForeignKeyConstraint(['child_id'], ['core_child.id'], name='core_weight_child_id_5c558c78_fk_core_child_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='core_weight_pkey')
    )
    op.create_index('core_weight_child_id_5c558c78', 'core_weight', ['child_id'], unique=False)
    op.create_table('django_admin_log',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('action_time', sa.DateTime(timezone=True), nullable=False),
    sa.Column('object_repr', sa.String(length=200), nullable=False),
    sa.Column('action_flag', sa.SmallInteger(), nullable=False),
    sa.Column('change_message', sa.Text(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('object_id', sa.Text(), nullable=True),
    sa.Column('content_type_id', sa.Integer(), nullable=True),
    sa.CheckConstraint('action_flag >= 0', name='django_admin_log_action_flag_check'),
    sa.ForeignKeyConstraint(['content_type_id'], ['django_content_type.id'], name='django_admin_log_content_type_id_c4bce8eb_fk_django_co', initially='DEFERRED', deferrable=True),
    sa.ForeignKeyConstraint(['user_id'], ['auth_user.id'], name='django_admin_log_user_id_c564eba6_fk_auth_user_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='django_admin_log_pkey')
    )
    op.create_index('django_admin_log_content_type_id_c4bce8eb', 'django_admin_log', ['content_type_id'], unique=False)
    op.create_index('django_admin_log_user_id_c564eba6', 'django_admin_log', ['user_id'], unique=False)
    op.create_table('webhooks_webhookevent',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('event_id', sa.Uuid(), nullable=False),
    sa.Column('type', sa.String(length=255), nullable=False),
    sa.Column('object_id', sa.String(length=255), nullable=False),
    sa.Column('created', sa.DateTime(timezone=True), nullable=False),
    sa.Column('attempts', sa.Integer(), nullable=False),
    sa.Column('last_error', sa.String(length=255), nullable=False),
    sa.Column('endpoint_id', sa.Integer(), nullable=False),
    sa.Column('next_attempt', sa.DateTime(timezone=True), nullable=True),
    sa.CheckConstraint('attempts >= 0', name='webhooks_webhookevent_attempts_check'),
    sa.ForeignKeyConstraint(['endpoint_id'], ['webhooks_webhookendpoint.id'], name='webhooks_webhookeven_endpoint_id_a612e0ab_fk_webhooks_', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='webhooks_webhookevent_pkey'),
    sa.UniqueConstraint('event_id', name='webhooks_webhookevent_event_id_key')
    )
    op.create_index('webhooks_webhookevent_endpoint_id_a612e0ab', 'webhooks_webhookevent', ['endpoint_id'], unique=False)
    op.create_index('webhooks_webhookevent_next_attempt_9ccbccf7', 'webhooks_webhookevent', ['next_attempt'], unique=False)
    op.create_table('auth_group_permissions',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('group_id', sa.Integer(), nullable=False),
    sa.Column('permission_id', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['group_id'], ['auth_group.id'], name='auth_group_permissions_group_id_b120cbf9_fk_auth_group_id', initially='DEFERRED', deferrable=True),
    sa.ForeignKeyConstraint(['permission_id'], ['auth_permission.id'], name='auth_group_permissio_permission_id_84c5c92e_fk_auth_perm', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='auth_group_permissions_pkey'),
    sa.UniqueConstraint('group_id', 'permission_id', name='auth_group_permissions_group_id_permission_id_0cd325b0_uniq')
    )
    op.create_index('auth_group_permissions_group_id_b120cbf9', 'auth_group_permissions', ['group_id'], unique=False)
    op.create_index('auth_group_permissions_permission_id_84c5c92e', 'auth_group_permissions', ['permission_id'], unique=False)
    op.create_table('auth_user_user_permissions',
    sa.Column('id', sa.Integer(), sa.Identity(always=False, start=1, increment=1, minvalue=1, maxvalue=2147483647, cycle=False, cache=1), autoincrement=True, nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('permission_id', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['permission_id'], ['auth_permission.id'], name='auth_user_user_permi_permission_id_1fbb5f2c_fk_auth_perm', initially='DEFERRED', deferrable=True),
    sa.ForeignKeyConstraint(['user_id'], ['auth_user.id'], name='auth_user_user_permissions_user_id_a95ead1b_fk_auth_user_id', initially='DEFERRED', deferrable=True),
    sa.PrimaryKeyConstraint('id', name='auth_user_user_permissions_pkey'),
    sa.UniqueConstraint('user_id', 'permission_id', name='auth_user_user_permissions_user_id_permission_id_14a6b632_uniq')
    )
    op.create_index('auth_user_user_permissions_permission_id_1fbb5f2c', 'auth_user_user_permissions', ['permission_id'], unique=False)
    op.create_index('auth_user_user_permissions_user_id_a95ead1b', 'auth_user_user_permissions', ['user_id'], unique=False)


def downgrade():
    op.drop_index('auth_user_user_permissions_user_id_a95ead1b', table_name='auth_user_user_permissions')
    op.drop_index('auth_user_user_permissions_permission_id_1fbb5f2c', table_name='auth_user_user_permissions')
    op.drop_table('auth_user_user_permissions')
    op.drop_index('auth_group_permissions_permission_id_84c5c92e', table_name='auth_group_permissions')
    op.drop_index('auth_group_permissions_group_id_b120cbf9', table_name='auth_group_permissions')
    op.drop_table('auth_group_permissions')
    op.drop_index('webhooks_webhookevent_next_attempt_9ccbccf7', table_name='webhooks_webhookevent')
    op.drop_index('webhooks_webhookevent_endpoint_id_a612e0ab', table_name='webhooks_webhookevent')
    op.drop_table('webhooks_webhookevent')
    op.drop_index('django_admin_log_user_id_c564eba6', table_name='django_admin_log')
    op.drop_index('django_admin_log_content_type_id_c4bce8eb', table_name='django_admin_log')
    op.drop_table('django_admin_log')
    op.drop_index('core_weight_child_id_5c558c78', table_name='core_weight')
    op.drop_table('core_weight')
    op.drop_index('core_tummytime_child_id_ebab8909', table_name='core_tummytime')
    op.drop_index('core_tummyt_child_i_5f8496_idx', table_name='core_tummytime')
    op.drop_table('core_tummytime')
    op.drop_index('core_timer_user_id_c07f16b8', table_name='core_timer')
    op.drop_index('core_timer_child_id_8f2216f0', table_name='core_timer')
    op.drop_table('core_timer')
    op.drop_index('core_temperature_child_id_cc2e92dc', table_name='core_temperature')
    op.drop_table('core_temperature')
    op.drop_index('core_tagged_tag_id_c62bddc2', table_name='core_tagged')
    op.drop_index('core_tagged_object_id_a5804ef5', table_name='core_tagged')
    op.drop_index('core_tagged_content_type_id_009def07', table_name='core_tagged')
    op.drop_table('core_tagged')
    op.drop_index('core_sleep_child_id_f63ed3ef', table_name='core_sleep')
    op.drop_index('core_sleep_child_i_0c4c31_idx', table_name='core_sleep')
    op.drop_table('core_sleep')
    op.drop_index('core_pumping_child_id_88568896', table_name='core_pumping')
    op.drop_index('core_pumpin_child_i_5afcd2_idx', table_name='core_pumping')
    op.drop_table('core_pumping')
    op.drop_index('core_note_child_id_5d68ed81', table_name='core_note')
    op.drop_table('core_note')
    op.drop_index('core_medication_time_800ab6fa', table_name='core_medication')
    op.drop_index('core_medication_name_9481cc5f_like', table_name='core_medication', postgresql_ops={'name': 'varchar_pattern_ops'})
    op.drop_index('core_medication_name_9481cc5f', table_name='core_medication')
    op.drop_index('core_medication_child_id_a9e29c6f', table_name='core_medication')
    op.drop_table('core_medication')
    op.drop_index('core_height_child_id_150d2160', table_name='core_height')
    op.drop_table('core_height')
    op.drop_index('core_headcircumference_child_id_1865d1f1', table_name='core_headcircumference')
    op.drop_table('core_headcircumference')
    op.drop_index('core_feeding_child_id_3d6de167', table_name='core_feeding')
    op.drop_index('core_feedin_child_i_ae9867_idx', table_name='core_feeding')
    op.drop_table('core_feeding')
    op.drop_index('core_diaperchange_child_id_188db51b', table_name='core_diaperchange')
    op.drop_index('core_diaper_child_i_ea84f1_idx', table_name='core_diaperchange')
    op.drop_table('core_diaperchange')
    op.drop_index('core_bmi_child_id_b4545db4', table_name='core_bmi')
    op.drop_table('core_bmi')
    op.drop_index('core_appdata_key_94af654b_like', table_name='core_appdata', postgresql_ops={'key': 'varchar_pattern_ops'})
    op.drop_index('core_appdata_key_94af654b', table_name='core_appdata')
    op.drop_index('core_appdata_child_id_99d31de6', table_name='core_appdata')
    op.drop_index('core_appdata_app_81c3cf85_like', table_name='core_appdata', postgresql_ops={'app': 'varchar_pattern_ops'})
    op.drop_index('core_appdata_app_81c3cf85', table_name='core_appdata')
    op.drop_table('core_appdata')
    op.drop_table('babybuddy_settings')
    op.drop_index('authtoken_token_key_10f0b77e_like', table_name='authtoken_token', postgresql_ops={'key': 'varchar_pattern_ops'})
    op.drop_table('authtoken_token')
    op.drop_index('auth_user_groups_user_id_6a12ed8b', table_name='auth_user_groups')
    op.drop_index('auth_user_groups_group_id_97559544', table_name='auth_user_groups')
    op.drop_table('auth_user_groups')
    op.drop_index('auth_permission_content_type_id_2f476e4b', table_name='auth_permission')
    op.drop_table('auth_permission')
    op.drop_table('webhooks_webhookendpoint')
    op.drop_index('django_session_session_key_c0390e0f_like', table_name='django_session', postgresql_ops={'session_key': 'varchar_pattern_ops'})
    op.drop_index('django_session_expire_date_a5c62663', table_name='django_session')
    op.drop_table('django_session')
    op.drop_table('django_content_type')
    op.drop_table('dbsettings_setting')
    op.drop_table('core_weightpercentile')
    op.drop_index('core_tag_slug_466bcce3_like', table_name='core_tag', postgresql_ops={'slug': 'varchar_pattern_ops'})
    op.drop_index('core_tag_name_5f34f44c_like', table_name='core_tag', postgresql_ops={'name': 'varchar_pattern_ops'})
    op.drop_table('core_tag')
    op.drop_table('core_heightpercentile')
    op.drop_index('core_child_slug_13813870_like', table_name='core_child', postgresql_ops={'slug': 'varchar_pattern_ops'})
    op.drop_table('core_child')
    op.drop_index('cache_default_expires', table_name='cache_default')
    op.drop_table('cache_default')
    op.drop_index('axes_accesslog_username_df93064b_like', table_name='axes_accesslog', postgresql_ops={'username': 'varchar_pattern_ops'})
    op.drop_index('axes_accesslog_username_df93064b', table_name='axes_accesslog')
    op.drop_index('axes_accesslog_user_agent_0e659004_like', table_name='axes_accesslog', postgresql_ops={'user_agent': 'varchar_pattern_ops'})
    op.drop_index('axes_accesslog_user_agent_0e659004', table_name='axes_accesslog')
    op.drop_index('axes_accesslog_ip_address_86b417e5', table_name='axes_accesslog')
    op.drop_table('axes_accesslog')
    op.drop_index('axes_accessfailurelog_username_a8b7e8a4_like', table_name='axes_accessfailurelog', postgresql_ops={'username': 'varchar_pattern_ops'})
    op.drop_index('axes_accessfailurelog_username_a8b7e8a4', table_name='axes_accessfailurelog')
    op.drop_index('axes_accessfailurelog_user_agent_ea145dda_like', table_name='axes_accessfailurelog', postgresql_ops={'user_agent': 'varchar_pattern_ops'})
    op.drop_index('axes_accessfailurelog_user_agent_ea145dda', table_name='axes_accessfailurelog')
    op.drop_index('axes_accessfailurelog_ip_address_2e9f5a7f', table_name='axes_accessfailurelog')
    op.drop_table('axes_accessfailurelog')
    op.drop_index('axes_accessattempt_username_3f2d4ca0_like', table_name='axes_accessattempt', postgresql_ops={'username': 'varchar_pattern_ops'})
    op.drop_index('axes_accessattempt_username_3f2d4ca0', table_name='axes_accessattempt')
    op.drop_index('axes_accessattempt_user_agent_ad89678b_like', table_name='axes_accessattempt', postgresql_ops={'user_agent': 'varchar_pattern_ops'})
    op.drop_index('axes_accessattempt_user_agent_ad89678b', table_name='axes_accessattempt')
    op.drop_index('axes_accessattempt_ip_address_10922d9c', table_name='axes_accessattempt')
    op.drop_table('axes_accessattempt')
    op.drop_index('auth_user_username_6821ab7c_like', table_name='auth_user', postgresql_ops={'username': 'varchar_pattern_ops'})
    op.drop_table('auth_user')
    op.drop_index('auth_group_name_a6ea08ec_like', table_name='auth_group', postgresql_ops={'name': 'varchar_pattern_ops'})
    op.drop_table('auth_group')
