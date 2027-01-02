"""Notifications on phones, through Firebase Cloud Messaging.

The app joins topics ("announcements", "events"); the server speaks to a topic.
So no list of phones is kept here, and nothing about a member is sent to Google.

Needs one environment variable, FIREBASE_SERVICE_ACCOUNT: the whole JSON key that
the Firebase console gives under Project settings, Service accounts. Without it
every function here does nothing. The key must never be in the repository.
"""
import json
import logging
import os
import sys
import threading
import time

import jwt
import requests
from django.db import connection, transaction

logger = logging.getLogger(__name__)

TOPICS = ('announcements', 'events')
_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging'
_GOOGLE = 'https://oauth2.googleapis.com/token'
_pass = {'for': None, 'token': '', 'until': 0.0}
_lock = threading.Lock()


def _account():
    raw = os.environ.get('FIREBASE_SERVICE_ACCOUNT', '').strip()
    if not raw:
        return None
    try:
        account = json.loads(raw)
        account['project_id'], account['client_email'], account['private_key']
        return account
    except (ValueError, KeyError, TypeError):
        logger.error('FIREBASE_SERVICE_ACCOUNT is not a complete service account key')
        return None


def _token(account):
    """Google gives a pass for an hour; the same one is used until it is nearly over."""
    with _lock:
        now = time.time()
        if _pass['for'] == account['client_email'] and _pass['until'] > now + 60:
            return _pass['token']
        claim = jwt.encode(
            {'iss': account['client_email'], 'scope': _SCOPE, 'aud': _GOOGLE, 'iat': int(now), 'exp': int(now) + 3600},
            account['private_key'], algorithm='RS256')
        answer = requests.post(_GOOGLE, timeout=15, data={
            'grant_type': 'urn:ietf:params:oauth:grant-type:jwt-bearer', 'assertion': claim})
        answer.raise_for_status()
        answer = answer.json()
        _pass.update({'for': account['client_email'], 'token': answer['access_token'],
                      'until': now + int(answer.get('expires_in', 3600))})
        return _pass['token']


def send(topic, title, body, path):
    """Speak to everyone who joined a topic. True when Google took the message."""
    account = _account()
    if account is None or topic not in TOPICS:
        return False
    answer = requests.post(
        f"https://fcm.googleapis.com/v1/projects/{account['project_id']}/messages:send",
        headers={'Authorization': f'Bearer {_token(account)}'}, timeout=15,
        json={'message': {
            'topic': topic,
            'notification': {'title': title[:120], 'body': body[:240]},
            'data': {'path': path},
            'android': {'priority': 'high', 'ttl': '86400s', 'notification': {'color': '#0f3d2e'}},
            'apns': {'payload': {'aps': {'sound': 'default'}}},
        }})
    if answer.status_code != 200:
        logger.error('Firebase refused a message to %s: %s %s', topic, answer.status_code, answer.text[:300])
        return False
    return True


def _allowed():
    """The executives can silence notifications for everyone, as on the website."""
    from core.models import SiteSettings
    site = SiteSettings.objects.first()
    return site is None or site.browser_notifications_enabled


def send_soon(topic, title, body, path):
    """After the change is saved, and without holding up the page that saved it."""
    if _account() is None:
        return

    def work():
        try:
            if _allowed():
                send(topic, title, body, path)
        except Exception:
            logger.exception('A phone notification was not sent: %s', title)

    def apart():
        try:
            work()
        finally:
            connection.close()

    transaction.on_commit(work if 'test' in sys.argv else lambda: threading.Thread(target=apart, daemon=False).start())
