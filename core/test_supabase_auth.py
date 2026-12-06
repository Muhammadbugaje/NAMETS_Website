"""Phase 5: Supabase JWT verification tests (local RSA keypair, no network)."""
import base64

import jwt
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from django.core.cache import cache
from django.test import TestCase, override_settings

from core.supabase_auth import (
    JWKS_CACHE_KEY, SupabaseJWTAuth, user_for_claims, verify_supabase_jwt,
)

ISSUER = 'https://example.supabase.co/auth/v1'
AUD = 'authenticated'


def _b64(n):
    raw = n.to_bytes((n.bit_length() + 7) // 8, 'big')
    return base64.urlsafe_b64encode(raw).rstrip(b'=').decode()


class _Keys:
    private = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public = private.public_key().public_numbers()
    jwks = {'keys': [{
        'kty': 'RSA', 'kid': 'test-key', 'alg': 'RS256', 'use': 'sig',
        'n': _b64(public.n), 'e': _b64(public.e),
    }]}
    pem = private.private_bytes(
        serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8,
        serialization.NoEncryption(),
    )


KEYS = _Keys()


def make_token(**overrides):
    claims = {
        'sub': '11111111-1111-1111-1111-111111111111',
        'email': 'jwt@b.co',
        'email_verified': True,
        'aud': AUD,
        'iss': ISSUER,
        'exp': 4102444800,  # 2100
    }
    claims.update(overrides)
    return jwt.encode(claims, KEYS.pem, algorithm='RS256',
                      headers={'kid': 'test-key'})


@override_settings(SUPABASE_JWKS_URL=ISSUER + '/.well-known/jwks.json',
                   SUPABASE_JWT_ISSUER=ISSUER,
                   SUPABASE_JWT_AUD=AUD)
class SupabaseJWTVerifyTests(TestCase):
    def setUp(self):
        cache.clear()
        cache.set(JWKS_CACHE_KEY, KEYS.jwks, 3600)

    def test_valid_token_returns_claims(self):
        claims = verify_supabase_jwt(make_token())
        self.assertEqual(claims['email'], 'jwt@b.co')

    def test_small_iat_skew_is_accepted(self):
        """Supabase may issue a token a second or two "in the future" for us."""
        import time
        claims = verify_supabase_jwt(make_token(iat=int(time.time()) + 5))
        self.assertEqual(claims['email'], 'jwt@b.co')

    def test_expired_token_rejected(self):
        with self.assertRaises(jwt.ExpiredSignatureError):
            verify_supabase_jwt(make_token(exp=1))

    def test_wrong_audience_rejected(self):
        with self.assertRaises(jwt.InvalidAudienceError):
            verify_supabase_jwt(make_token(aud='other'))

    def test_wrong_issuer_rejected(self):
        with self.assertRaises(jwt.InvalidIssuerError):
            verify_supabase_jwt(make_token(iss='https://evil.example/auth/v1'))

    def test_tampered_signature_rejected(self):
        good = make_token()
        tampered = good[:-3] + ('aaa' if not good.endswith('aaa') else 'bbb')
        with self.assertRaises(jwt.InvalidTokenError):
            verify_supabase_jwt(tampered)

    def test_unknown_kid_rejected(self):
        token = jwt.encode({'sub': 'x', 'aud': AUD, 'iss': ISSUER,
                            'exp': 4102444800},
                           KEYS.pem, algorithm='RS256',
                           headers={'kid': 'nope'})
        # Force-refetch is attempted for an unknown kid; keep it offline.
        with self.settings(SUPABASE_JWKS_URL=''):
            with self.assertRaises(jwt.InvalidTokenError):
                verify_supabase_jwt(token)

    def test_unconfigured_jwks_rejected(self):
        cache.clear()
        with self.settings(SUPABASE_JWKS_URL=''):
            with self.assertRaises(jwt.InvalidTokenError):
                verify_supabase_jwt(make_token())


@override_settings(SUPABASE_JWKS_URL=ISSUER + '/.well-known/jwks.json',
                   SUPABASE_JWT_ISSUER=ISSUER,
                   SUPABASE_JWT_AUD=AUD)
class SupabaseUserMappingTests(TestCase):
    def setUp(self):
        cache.clear()
        cache.set(JWKS_CACHE_KEY, KEYS.jwks, 3600)

    def test_first_login_creates_student(self):
        from django.contrib.auth import get_user_model
        u = user_for_claims({'email': 'new@b.co', 'email_verified': True})
        self.assertIsNotNone(u)
        self.assertEqual(u.kind, 'student')
        self.assertFalse(u.is_staff)
        self.assertFalse(u.has_usable_password())
        self.assertEqual(get_user_model().objects.filter(
            email='new@b.co').count(), 1)

    def test_existing_exco_linked_when_verified(self):
        from django.contrib.auth import get_user_model
        U = get_user_model()
        exco = U.objects.create_user(email='exco@b.co', password='x',
                                     kind='exco', is_staff=True)
        u = user_for_claims({'email': 'exco@b.co', 'email_verified': True})
        self.assertEqual(u.pk, exco.pk)
        self.assertEqual(u.kind, 'exco')

    def test_unverified_never_links_privileged(self):
        from django.contrib.auth import get_user_model
        U = get_user_model()
        U.objects.create_user(email='boss@b.co', password='x',
                              kind='exco', is_staff=True)
        self.assertIsNone(
            user_for_claims({'email': 'boss@b.co', 'email_verified': False}))

    def test_unverified_links_plain_student(self):
        from django.contrib.auth import get_user_model
        U = get_user_model()
        student = U.objects.create_user(email='stu@b.co', password='x')
        u = user_for_claims({'email': 'stu@b.co', 'email_verified': False})
        self.assertEqual(u.pk, student.pk)

    def test_missing_email_rejected(self):
        self.assertIsNone(user_for_claims({'sub': 'x'}))

    def test_bearer_auth_returns_user(self):
        auth = SupabaseJWTAuth()
        u = auth.authenticate(None, make_token())
        self.assertIsNotNone(u)
        self.assertEqual(u.email, 'jwt@b.co')

    def test_bearer_auth_rejects_garbage(self):
        auth = SupabaseJWTAuth()
        self.assertIsNone(auth.authenticate(None, 'not-a-jwt'))

    def test_bearer_auth_binds_request_user(self):
        """Regression: Ninja puts the result in request.auth, while every
        endpoint reads request.user, which stays AnonymousUser without a
        session - a valid token used to blow up with
        "Field 'id' expected a number but got AnonymousUser"."""
        from django.test import RequestFactory
        request = RequestFactory().get('/api/v1/me')
        auth = SupabaseJWTAuth()
        u = auth.authenticate(request, make_token())
        self.assertIsNotNone(u)
        self.assertEqual(request.user.pk, u.pk)
        self.assertTrue(request.user.is_authenticated)

    def test_me_endpoint_with_bearer_token(self):
        """End to end: a verified Supabase token reaches /api/v1/me."""
        self.client.raise_request_exception = False
        r = self.client.get('/api/v1/me',
                            HTTP_AUTHORIZATION='Bearer ' + make_token())
        self.assertEqual(r.status_code, 200, r.content[:400])
        self.assertEqual(r.json()['email'], 'jwt@b.co')


class SupabaseJWKSResilienceTests(TestCase):
    """A slow/unreachable JWKS endpoint must not 401 the whole deployment."""

    def setUp(self):
        import tempfile
        cache.clear()
        self.dir = tempfile.mkdtemp()
        self.path = self.dir + '/jwks.json'

    def test_network_success_is_written_to_disk(self):
        import json
        from unittest import mock
        fake = mock.Mock()
        fake.json.return_value = KEYS.jwks
        fake.raise_for_status.return_value = None
        with mock.patch('core.supabase_auth.requests.get', return_value=fake):
            with override_settings(SUPABASE_JWKS_FILE=self.path):
                from core.supabase_auth import get_jwks
                self.assertEqual(get_jwks(), KEYS.jwks)
        with open(self.path) as fh:
            self.assertEqual(json.load(fh), KEYS.jwks)

    def test_network_failure_falls_back_to_disk_copy(self):
        import json
        import requests as rq
        from unittest import mock
        with open(self.path, 'w') as fh:
            json.dump(KEYS.jwks, fh)
        with mock.patch('core.supabase_auth.requests.get',
                        side_effect=rq.RequestException('offline')):
            with override_settings(SUPABASE_JWKS_FILE=self.path):
                from core.supabase_auth import get_jwks
                self.assertEqual(get_jwks(), KEYS.jwks)

    def test_network_failure_without_disk_copy_raises(self):
        import requests as rq
        from unittest import mock
        with mock.patch('core.supabase_auth.requests.get',
                        side_effect=rq.RequestException('offline')):
            with override_settings(SUPABASE_JWKS_FILE=self.path):
                from core.supabase_auth import get_jwks
                with self.assertRaises(rq.RequestException):
                    get_jwks()
