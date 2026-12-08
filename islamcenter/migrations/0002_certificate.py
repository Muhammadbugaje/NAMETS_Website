from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('islamcenter', '0001_initial'),
    ]

    operations = [
        migrations.CreateModel(
            name='Certificate',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                ('user', models.ForeignKey(on_delete=models.CASCADE, related_name='islam_certificates', to='auth.user')),
                ('learning_path', models.ForeignKey(on_delete=models.CASCADE, related_name='certificates', to='islamcenter.learningpath')),
                ('title', models.CharField(max_length=200)),
                ('description', models.TextField(blank=True)),
                ('issued_at', models.DateTimeField(auto_now_add=True)),
                ('verification_code', models.CharField(max_length=64, unique=True)),
                ('is_published', models.BooleanField(default=False)),
                ('requirements_met', models.JSONField(default=dict)),
            ],
            options={
                'ordering': ['-issued_at'],
            },
        ),
    ]