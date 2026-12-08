from django.core.management.base import BaseCommand

from islamcenter.importers import audit_provenance


class Command(BaseCommand):
    help = 'Fail if published Islam Center content has no traceable source.'

    def handle(self, *args, **opts):
        result = audit_provenance()
        for problem in result['problems']:
            self.stdout.write(self.style.WARNING(str(problem)))
        if result['count']:
            self.stderr.write(self.style.ERROR(
                f"{result['count']} provenance problem(s) found."))
        else:
            self.stdout.write(self.style.SUCCESS('Provenance clean.'))
