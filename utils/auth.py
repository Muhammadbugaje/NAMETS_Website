import hmac

from django.conf import settings
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed


class N8NAuthentication(BaseAuthentication):
    def authenticate(self, request):
        token = request.headers.get('X-N8N-Token') or ''
        expected = settings.N8N_API_TOKEN or ''
        # S-13: constant-time comparison; also fail closed when unset.
        if not token or not expected or not hmac.compare_digest(
                token.encode(), expected.encode()):
            raise AuthenticationFailed('Invalid or missing token')
        return (None, None)  # No user, just authenticated
