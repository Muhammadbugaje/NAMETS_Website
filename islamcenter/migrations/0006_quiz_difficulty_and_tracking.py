from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('islamcenter', '0005_prophetworldsetting')]

    operations = [
        # Chapter difficulty so each lesson quiz can serve the right
        # number of questions (easy=10, medium=15, hard=25).
        migrations.AddField(
            model_name='islamquiz',
            name='difficulty',
            field=models.CharField(
                choices=[('easy', 'Easy'), ('medium', 'Medium'), ('hard', 'Hard')],
                default='medium', max_length=8,
            ),
        ),
        # Record which question IDs were asked in each attempt so retakes
        # can serve new questions with little to no repetition.
        migrations.AddField(
            model_name='islamquizattempt',
            name='question_ids',
            field=models.JSONField(default=list, blank=True),
        ),
    ]
