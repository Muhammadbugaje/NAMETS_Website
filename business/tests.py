from django.test import TestCase


class GuestLookupLegacyRedirectTests(TestCase):
    def test_legacy_guest_lookup_url_redirects_to_lookup(self):
        response = self.client.get('/business/guest-lookup/?lookup_type=order&code=ABC')
        self.assertEqual(response.status_code, 301)
        self.assertEqual(response['Location'], '/business/lookup/?lookup_type=order&code=ABC')

    def test_lookup_page_renders(self):
        response = self.client.get('/business/lookup/')
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Order Lookup')
