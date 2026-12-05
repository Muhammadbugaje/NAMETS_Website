"""Add the SiteSettings branding/hero columns restored in BUG-DRIFT-01.

The live production database already has these columns, so a plain AddField
fails there with "column already exists" and breaks every deploy's
`migrate`. AddFieldIfMissing keeps the exact original migration state but
skips the database step when the column is already present.
"""
import core.validators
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
        ('core', '0014_rename_cta_url_heroslide_primary_button_url_and_more'),
    ]

    operations = [
        AddFieldIfMissing(
            model_name='sitesettings', name='default_accent',
            field=models.CharField(
                max_length=10, default='emerald',
                choices=[('emerald', 'Emerald'), ('gold', 'Gold'),
                         ('sapphire', 'Sapphire')])),
        AddFieldIfMissing(
            model_name='sitesettings', name='default_theme',
            field=models.CharField(
                max_length=6, default='auto',
                choices=[('auto', 'Follow the device'), ('light', 'Light'),
                         ('dark', 'Dark')])),
        AddFieldIfMissing(
            model_name='sitesettings', name='hero_glass_headline',
            field=models.CharField(
                max_length=120, blank=True,
                default='Faith, knowledge and service')),
        AddFieldIfMissing(
            model_name='sitesettings', name='hero_glass_text',
            field=models.CharField(
                max_length=300, blank=True,
                default='NAMETS brings Muslim students together to learn, serve and grow in deen and dunya.')),
        AddFieldIfMissing(
            model_name='sitesettings', name='hero_image_a',
            field=models.ImageField(
                upload_to='hero/glass/', blank=True,
                help_text='Left picture (optional; falls back to your first slide).')),
        AddFieldIfMissing(
            model_name='sitesettings', name='hero_image_b',
            field=models.ImageField(
                upload_to='hero/glass/', blank=True,
                help_text='Right picture (optional; falls back to your second slide).')),
        AddFieldIfMissing(
            model_name='sitesettings', name='hero_style',
            field=models.CharField(
                max_length=8, default='slides',
                choices=[('slides', 'Option 1 — photo slides'),
                         ('glass', 'Option 2 — glass hero with two pictures')])),
        AddFieldIfMissing(
            model_name='sitesettings', name='islamic_pattern',
            field=models.BooleanField(
                default=True,
                help_text='Show the geometric Islamic pattern in page backgrounds and headers.')),
        AddFieldIfMissing(
            model_name='sitesettings', name='logo',
            field=models.FileField(
                upload_to='branding/', blank=True,
                help_text='SVG, PNG, JPG or WebP, up to 1 MB. Leave empty to use the built-in NAMETS emblem.',
                validators=[core.validators.validate_logo])),
        AddFieldIfMissing(
            model_name='sitesettings', name='print_footer',
            field=models.CharField(
                max_length=200, blank=True,
                default='National Association of Muslim Engineering and Technology Students')),
        AddFieldIfMissing(
            model_name='sitesettings', name='print_motto',
            field=models.CharField(
                max_length=160, blank=True,
                default='Technology for Creative Islamic Life')),
        AddFieldIfMissing(
            model_name='sitesettings', name='show_bismillah',
            field=models.BooleanField(default=True)),
        AddFieldIfMissing(
            model_name='sitesettings', name='watermark_enabled',
            field=models.BooleanField(
                default=True,
                help_text='Show the logo faintly behind printed pages and downloaded PDFs.')),
        AddFieldIfMissing(
            model_name='sitesettings', name='watermark_opacity',
            field=models.PositiveSmallIntegerField(
                default=8, help_text='Percent, 3 to 30.')),
    ]
