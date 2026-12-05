"""Add the live-DB columns restored in BUG-DRIFT-01, only when missing.

The live production database already has these columns (they were dropped
from this repo, not from the DB), so a plain AddField fails there with
"column already exists" and breaks every deploy's `migrate`.

AddFieldIfMissing is a normal AddField for the migration state (so sqlite
table rebuilds see the full state, exactly like the original migration) but
skips the database step when the column is already present, and only drops
the column on reverse when it exists.
"""
from django.db import migrations, models


class AddFieldIfMissing(migrations.AddField):
    def database_forwards(self, app_label, schema_editor, from_state, to_state):
        to_model = to_state.apps.get_model(app_label, self.model_name)
        field = to_model._meta.get_field(self.name)
        with schema_editor.connection.cursor() as cursor:
            existing = {
                c.name for c in
                schema_editor.connection.introspection.get_table_description(
                    cursor, to_model._meta.db_table)}
        if field.column in existing:
            return
        super().database_forwards(app_label, schema_editor, from_state, to_state)

    def database_backwards(self, app_label, schema_editor, from_state, to_state):
        to_model = to_state.apps.get_model(app_label, self.model_name)
        field = to_model._meta.get_field(self.name)
        with schema_editor.connection.cursor() as cursor:
            existing = {
                c.name for c in
                schema_editor.connection.introspection.get_table_description(
                    cursor, to_model._meta.db_table)}
        if field.column not in existing:
            return
        super().database_backwards(app_label, schema_editor, from_state, to_state)


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0005_alter_user_managers'),
    ]

    operations = [
        AddFieldIfMissing(
            model_name='user', name='email_verified',
            field=models.BooleanField(default=False)),
        AddFieldIfMissing(
            model_name='user', name='kind',
            field=models.CharField(
                max_length=10, default='student', db_index=True,
                choices=[('exco', 'Exco / office holder'),
                         ('student', 'Student member'),
                         ('tutor', 'Tutor'), ('alumni', 'Alumni')])),
        AddFieldIfMissing(
            model_name='user', name='last_seen_at',
            field=models.DateTimeField(null=True, blank=True)),
        AddFieldIfMissing(
            model_name='user', name='level',
            field=models.CharField(max_length=10, blank=True)),
        AddFieldIfMissing(
            model_name='user', name='prefs',
            field=models.JSONField(default=dict, blank=True)),
    ]
