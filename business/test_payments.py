"""Payments, orders and free claims: the December 2026 audit, items 1.1-1.4, 2.1-2.3."""
import hashlib
import hmac
import json
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client, TestCase, override_settings

from academics.models import IslamiyyaRegistration, IslamiyyaSettings
from business.models import (
    BankAccount, Booking, BookingListing, FormPurchase, FreeClaim, PaymentAttempt,
    SellableForm, ShopItem, ShopOrder, Transaction,
)

SECRET = 'test-secret'
BUYER = {'buyer_name': 'Aisha Bello', 'buyer_email': 'aisha@example.org', 'buyer_phone': '08012345678'}
SENT = 'business.payments.send_templated_email'


@override_settings(PAYSTACK_PUBLIC_KEY='pk', PAYSTACK_SECRET_KEY=SECRET)
class PaymentBase(TestCase):
    def setUp(self):
        cache.clear()
        self.item = ShopItem.objects.create(
            name='Lab coat', price=5000, quantity_in_stock=10, available_quantity=10,
            is_active=True, is_public=True)

    def order(self, quantity=1):
        """Order through the real page, so this browser owns it."""
        r = self.client.post(f'/business/shop/{self.item.pk}/', {**BUYER, 'quantity': quantity})
        self.assertEqual(r.status_code, 302, r.content[:200])
        return ShopOrder.objects.latest('pk')

    def checkout(self, order):
        r = self.client.get(f'/business/shop/checkout/{order.pk}/')
        self.assertEqual(r.status_code, 200)
        return r.context['reference']

    def webhook(self, reference, kobo, currency='NGN'):
        body = json.dumps({'event': 'charge.success', 'data': {
            'reference': reference, 'amount': kobo, 'currency': currency}})
        return Client().post(
            '/business/webhook/paystack/', body, content_type='application/json',
            headers={'x-paystack-signature': hmac.new(
                SECRET.encode(), body.encode(), hashlib.sha512).hexdigest()})


class AmountTests(PaymentBase):
    def assertReview(self, order, reference, stock=10):
        order.refresh_from_db()
        self.item.refresh_from_db()
        self.assertEqual(order.status, 'pending')
        self.assertEqual(self.item.available_quantity, stock)
        self.assertEqual(PaymentAttempt.objects.get(reference=reference).status, 'review')

    def test_one_naira_does_not_buy_a_5000_naira_order(self):
        order = self.order()
        ref = self.checkout(order)
        self.assertEqual(self.webhook(ref, 100).status_code, 200)
        self.assertReview(order, ref)

    def test_other_currency_needs_review(self):
        order = self.order()
        ref = self.checkout(order)
        self.webhook(ref, 500000, 'USD')
        self.assertReview(order, ref)

    def test_return_page_checks_the_amount_too(self):
        order = self.order()
        ref = self.checkout(order)
        with mock.patch('business.views._verify_paystack_reference',
                        return_value={'amount': 100, 'currency': 'NGN'}):
            r = self.client.get(f'/business/payment/callback/?reference={ref}', follow=True)
        self.assertContains(r, 'needs a quick check')
        self.assertReview(order, ref)

    @mock.patch(SENT)
    def test_full_payment_completes_once(self, sent):
        order = self.order(2)
        ref = self.checkout(order)
        self.webhook(ref, 1000000)
        self.webhook(ref, 1000000)
        with mock.patch('business.views._verify_paystack_reference',
                        return_value={'amount': 1000000, 'currency': 'NGN'}):
            r = self.client.get(f'/business/payment/callback/?reference={ref}', follow=True)
        order.refresh_from_db()
        self.item.refresh_from_db()
        self.assertContains(r, order.collection_code)
        self.assertEqual((order.status, self.item.available_quantity), ('paid', 8))
        self.assertEqual(sent.call_count, 1)

    def test_bad_signature_is_refused(self):
        order = self.order()
        ref = self.checkout(order)
        r = Client().post('/business/webhook/paystack/', '{}', content_type='application/json',
                          headers={'x-paystack-signature': 'nope'})
        self.assertEqual(r.status_code, 400)
        self.assertEqual(PaymentAttempt.objects.get(reference=ref).status, 'started')

    def test_payment_stands_when_the_email_fails(self):
        order = self.order()
        with mock.patch(SENT, side_effect=RuntimeError('mail down')):
            r = self.webhook(self.checkout(order), 500000)
        order.refresh_from_db()
        self.assertEqual((r.status_code, order.status), (200, 'paid'))

    def test_real_receipt_templates_render(self):
        listing = BookingListing.objects.create(
            category='workshop', title='Welding', price=2000, quantity_available=5)
        booking = Booking.objects.create(
            listing=listing, booker_name='A', booker_email='a@example.org',
            booker_phone='08012345678', total_amount=2000)
        form = SellableForm.objects.create(title='Admission', price=1500)
        buy = FormPurchase.objects.create(form=form, amount_paid=1500, **BUYER)
        from business import payments
        for kind, obj, code in (('shop', self.order(), 'collection_code'),
                                ('booking', booking, 'qr_token'), ('form', buy, 'access_code')):
            with mock.patch('core.email_utils.get_logo_url', return_value=''), \
                    mock.patch('core.email_utils.send_email_with_fallback', return_value=True) as out:
                self.assertTrue(payments.send_receipt(kind, obj), kind)
            self.assertIn(getattr(obj, code), out.call_args.kwargs['html_message'])


@mock.patch(SENT)
class LostPaymentTests(PaymentBase):
    def test_paying_from_the_tab_opened_before_a_refresh(self, _sent):
        order = self.order()
        first = self.checkout(order)
        second = self.checkout(order)
        self.assertNotEqual(first, second)
        self.webhook(first, 500000)
        order.refresh_from_db()
        self.assertEqual((order.status, order.payment_reference), ('paid', first))

    def test_paying_twice_flags_the_second_payment(self, _sent):
        order = self.order()
        first, second = self.checkout(order), self.checkout(order)
        self.webhook(first, 500000)
        self.webhook(second, 500000)
        self.item.refresh_from_db()
        self.assertEqual(self.item.available_quantity, 9)
        self.assertEqual(PaymentAttempt.objects.get(reference=second).status, 'review')

    def test_checkout_opened_before_this_release_still_settles(self, _sent):
        order = self.order()
        ShopOrder.objects.filter(pk=order.pk).update(payment_reference='NAMETS-OLD-1')
        self.webhook('NAMETS-OLD-1', 500000)
        order.refresh_from_db()
        self.assertEqual(order.status, 'paid')

    def test_payment_for_a_cancelled_order_is_kept_for_review(self, _sent):
        order = self.order()
        ref = self.checkout(order)
        ShopOrder.objects.filter(pk=order.pk).update(status='cancelled')
        self.webhook(ref, 500000)
        self.assertEqual(PaymentAttempt.objects.get(reference=ref).status, 'review')

    def test_paid_after_stock_ran_out_is_kept_for_review(self, _sent):
        order = self.order(3)
        ref = self.checkout(order)
        ShopItem.objects.filter(pk=self.item.pk).update(available_quantity=1)
        self.assertEqual(self.webhook(ref, 1500000).status_code, 200)
        order.refresh_from_db()
        self.assertEqual(order.status, 'pending')
        self.assertIn('Only 1 left', PaymentAttempt.objects.get(reference=ref).note)

    def test_unknown_reference_is_acknowledged(self, _sent):
        self.assertEqual(self.webhook('NAMETS-NOBODY', 500000).status_code, 200)

    def test_islamiyya_checks_amount_and_survives_refresh(self, _sent):
        account = BankAccount.objects.create(
            name='Islamiyya', bank_name='Jaiz', account_number='0000000000')
        session = IslamiyyaSettings.objects.create(
            academic_session='2026/2027', registration_fee=3000, account=account)
        reg = IslamiyyaRegistration.objects.create(
            session_settings=session, name='Umar', registration_number='U1',
            email='umar@example.org', phone='08011112222')
        url = f'/academics/islamiyya/{reg.application_id}/pay/'
        first = self.client.get(url).context['reference']
        second = self.client.get(url).context['reference']
        self.webhook(second, 100)
        reg.refresh_from_db()
        self.assertEqual(reg.payment_status, 'pending')
        self.webhook(first, 300000)
        reg.refresh_from_db()
        self.assertEqual((reg.payment_status, reg.amount_paid), ('paid', 3000))
        self.assertEqual(Transaction.objects.filter(category='islamiyya_revenue').count(), 1)


class OrderPrivacyTests(PaymentBase):
    def setUp(self):
        super().setUp()
        self.mine = self.order()
        self.stranger = Client()

    def lookup(self, client=None, **data):
        return (client or self.stranger).post('/business/lookup/', data)

    def test_stranger_cannot_cancel(self):
        self.stranger.post(f'/business/cancel/shop_order/{self.mine.pk}/')
        self.mine.refresh_from_db()
        self.assertEqual(self.mine.status, 'pending')

    def test_owner_can_cancel_in_the_same_browser(self):
        self.client.post(f'/business/cancel/shop_order/{self.mine.pk}/')
        self.mine.refresh_from_db()
        self.assertEqual(self.mine.status, 'cancelled')

    def test_owner_can_look_up_then_cancel_from_another_browser(self):
        r = self.lookup(lookup_type='code', code=self.mine.collection_code.lower(),
                        phone='+234 801 234 5678')
        self.assertContains(r, 'Lab coat')
        self.stranger.post(f'/business/cancel/shop_order/{self.mine.pk}/')
        self.mine.refresh_from_db()
        self.assertEqual(self.mine.status, 'cancelled')

    def test_cancelling_a_claim_returns_the_stock(self):
        free = ShopItem.objects.create(name='Mushaf', price=0, is_free=True, is_active=True,
                                       quantity_in_stock=5, available_quantity=4)
        claim = FreeClaim.objects.create(
            item=free, claimant_name='A', claimant_email='a@example.org', claimant_phone='0801')
        self.stranger.post(f'/business/cancel/free_claim/{claim.pk}/')
        free.refresh_from_db()
        self.assertEqual(free.available_quantity, 4)
        session = self.client.session
        session['my_orders'] = [f'free_claim:{claim.pk}']
        session.save()
        self.client.post(f'/business/cancel/free_claim/{claim.pk}/')
        free.refresh_from_db()
        claim.refresh_from_db()
        self.assertEqual((free.available_quantity, claim.status), (5, 'expired'))

    def test_lookup_needs_the_code_and_a_matching_contact(self):
        listing = BookingListing.objects.create(
            category='workshop', title='Secret trip', price=1, quantity_available=5)
        booking = Booking.objects.create(
            listing=listing, booker_name='B', booker_email='b@example.org',
            booker_phone='08099998888', total_amount=1)
        for data in (
                {'lookup_type': 'code', 'code': booking.qr_token[0]},
                {'lookup_type': 'code', 'code': booking.qr_token[0], 'email': 'b@example.org'},
                {'lookup_type': 'code', 'code': booking.qr_token},
                {'lookup_type': 'code', 'code': booking.qr_token, 'email': 'x@example.org'},
                {'lookup_type': 'contact', 'email': 'b@example.org'},
                {'lookup_type': 'contact', 'phone': '08099998888'},
                {'lookup_type': 'contact', 'email': 'b@example.org', 'phone': '08000000000'}):
            self.assertNotContains(self.lookup(**data), 'Secret trip', msg_prefix=str(data))
        for data in (
                {'lookup_type': 'code', 'code': booking.qr_token[:12] + '…', 'email': 'B@example.org'},
                {'lookup_type': 'code', 'code': booking.qr_token, 'phone': '08099998888'},
                {'lookup_type': 'contact', 'email': 'b@example.org', 'phone': '08099998888'}):
            self.assertContains(self.lookup(**data), 'Secret trip', msg_prefix=str(data))

    def test_guessing_orders_is_slowed_down(self):
        codes = [self.lookup(lookup_type='code', code=self.mine.collection_code,
                             email='aisha@example.org', phone=str(i)).status_code for i in range(16)]
        self.assertEqual(codes[0], 200)
        self.assertEqual(codes[-1], 429)

    def test_numbered_pages_do_not_open_for_strangers(self):
        for url in (f'/business/shop/checkout/{self.mine.pk}/',
                    f'/business/qr/{self.mine.collection_code}/'):
            self.assertRedirects(self.stranger.get(url), '/business/lookup/')
            self.assertEqual(self.client.get(url).status_code, 200, url)

    def test_verified_owner_and_staff_are_recognised(self):
        User = get_user_model()
        url = f'/business/qr/{self.mine.collection_code}/'
        owner = User.objects.create_user(email='aisha@example.org', password='x')
        self.stranger.force_login(owner)
        self.assertEqual(self.stranger.get(url).status_code, 302)
        User.objects.filter(pk=owner.pk).update(email_verified=True)
        self.assertEqual(self.stranger.get(url).status_code, 200)
        staff = Client()
        staff.force_login(User.objects.create_superuser(email='s@example.org', password='x'))
        self.assertEqual(staff.get(url).status_code, 200)


class FreeClaimTests(PaymentBase):
    def setUp(self):
        super().setUp()
        self.free = ShopItem.objects.create(
            name='Mushaf', price=0, is_free=True, is_active=True, is_public=True,
            quantity_in_stock=1, available_quantity=1)
        self.url = f'/business/free-claims/{self.free.pk}/claim/'
        # Exactly what the page sends: it has no item field.
        self.data = {'claimant_name': 'Aisha',
                     'claimant_email': 'aisha@example.org', 'claimant_phone': '08012345678'}

    def test_claim_succeeds_and_emails_the_code(self):
        with mock.patch('core.email_utils.get_logo_url', return_value=''), \
                mock.patch('core.email_utils.send_email_with_fallback', return_value=True) as out:
            r = self.client.post(self.url, self.data, follow=True)
        claim = FreeClaim.objects.get()
        self.assertContains(r, claim.claim_code)
        self.assertIn(claim.claim_code, out.call_args.kwargs['html_message'])
        self.assertRedirects(Client().get(f'/business/free-claims/success/{claim.claim_code}/'),
                             '/business/lookup/')

    def test_claim_survives_a_broken_mail_service(self):
        with mock.patch(SENT, side_effect=RuntimeError('down')):
            r = self.client.post(self.url, self.data, follow=True)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(FreeClaim.objects.count(), 1)

    @mock.patch(SENT)
    def test_last_one_can_only_be_claimed_once(self, _sent):
        self.client.post(self.url, self.data)
        self.client.post(self.url, self.data)
        self.free.refresh_from_db()
        self.assertEqual((FreeClaim.objects.count(), self.free.available_quantity), (1, 0))

    def test_ordering_more_than_is_left_is_refused(self):
        for item in (self.free, self.item):
            for quantity in (0, 50):
                r = self.client.post(f'/business/shop/{item.pk}/', {**BUYER, 'quantity': quantity})
                self.assertEqual(r.status_code, 200)
        listing = BookingListing.objects.create(
            category='workshop', title='W', price=0, quantity_available=2,
            is_active=True, is_public=True)
        r = self.client.post(f'/business/bookings/{listing.pk}/', {
            'booker_name': 'A', 'booker_email': 'a@example.org', 'booker_phone': '0801', 'quantity': 9})
        self.assertContains(r, 'Only 2 places left')
        self.assertEqual(ShopOrder.objects.count() + Booking.objects.count(), 0)
