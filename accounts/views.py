from django.contrib.auth import authenticate, login as auth_login
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.shortcuts import render, redirect
from django.conf import settings
from django.contrib.auth.views import PasswordResetView
from django.urls import reverse_lazy
from django.contrib import messages
from core.email_utils import send_mail, send_templated_email
from django.utils.html import strip_tags

from .forms import CustomPasswordResetForm, PublicSignupForm


def verify_email(request, uidb64, token):
    """NAMETS custom email verification (sent via Brevo/Gmail): clicking the
    emailed link marks the account verified and lands on the dashboard."""
    from django.contrib.auth import get_user_model
    from django.utils.http import urlsafe_base64_decode
    from core.security import email_verification_token
    from core.site_urls import public_origin
    public = public_origin()
    ok = False
    try:
        uid = urlsafe_base64_decode(uidb64).decode('utf-8')
        user = get_user_model().objects.filter(pk=uid).first()
        if user is not None and email_verification_token.check_token(user, token):
            ok = True
            if not user.email_verified:
                user.email_verified = True
                user.save(update_fields=['email_verified'])
                from django.core.cache import cache
                cache.delete(f'namets:dashboard:{user.pk}')
                cache.delete(f'namets:workspace:{user.pk}')
    except Exception:
        ok = False
    target = '/app/dashboard?verified=1' if ok else '/app/login?verify=invalid'
    return redirect(public + target if public else target)


def _safe_next(request):
    """Only bounce to same-host destinations (A-05 S-03 open-redirect guard)."""
    from django.utils.http import url_has_allowed_host_and_scheme
    nxt = request.POST.get('next') or request.GET.get('next') or ''
    if nxt and url_has_allowed_host_and_scheme(
        nxt, allowed_hosts={request.get_host()}, require_https=request.is_secure()
    ):
        return nxt
    return ''


def portal_entry(request):
    """Hidden sign-in page — URL is never linked publicly.

    A-05 S-03: rate limited per IP AND per account so password guessing is
    stopped even when the attacker rotates IPs (or sprays one account).
    """
    from core.security import client_ip, rate_check, rate_reset, rate_limited_response
    if request.method == 'POST':
        ident_raw = (request.POST.get('email') or '').strip()
        ident = ident_raw.lower()
        ip = client_ip(request)
        ok_ip, wait_ip = rate_check('login', 'ip:' + ip, hit=False)
        ok_id, wait_id = rate_check('login', 'id:' + ident, hit=False)
        if not (ok_ip and ok_id):
            return rate_limited_response(max(wait_ip, wait_id))
        user = authenticate(
            request,
            username=ident_raw,
            password=request.POST.get('password'),
        )
        if user is not None:
            rate_reset('login', 'id:' + ident)
            rate_reset('login', 'ip:' + ip)
            auth_login(request, user)
            if user.must_change_password:
                return redirect('accounts:force_password_change')
            return redirect(_safe_next(request) or 'dashboards:dashboard')
        # failures count towards both the IP and the account bucket
        rate_check('login', 'ip:' + ip)
        rate_check('login', 'id:' + ident)
        messages.error(request, "Invalid credentials.")
    return render(request, 'accounts/portal_entry.html', {'next': request.GET.get('next', '')})


def signup_view(request):
    """Public self-service registration.

    Reuses base_accounts.html shell (glass-card styling already defined there)
    so the page matches the existing auth UI — no new styling added.
    On success creates a Django student account (kind='student',
    email_verified=False), sends a verification email via Brevo/Gmail, and
    redirects to the SPA dashboard welcome page.
    """
    if request.method == 'POST':
        form = PublicSignupForm(request.POST)
        if form.is_valid():
            email = form.cleaned_data['email']
            password = form.cleaned_data['password']
            name = (form.cleaned_data.get('name') or '').strip()
            from django.contrib.auth import get_user_model
            User = get_user_model()
            if User.objects.filter(email__iexact=email).exists():
                form.add_error('email', 'An account with this email already exists. Please sign in instead.')
            else:
                parts = name.split()
                first = parts[0] if parts else ''
                last = ' '.join(parts[1:]) if len(parts) > 1 else ''
                user = User.objects.create_user(
                    email=email, password=password, kind='student',
                    first_name=first, last_name=last, email_verified=False)
                # Sign the new student in immediately (the same soft-gate used by
                # the SPA: they can browse, while personal records wait for the
                # verification link). This keeps the fallback form from dead-ending
                # on a login screen right after a successful signup.
                auth_login(request, user, backend='django.contrib.auth.backends.ModelBackend')
                # Send verification email (Brevo -> Gmail fallback)
                try:
                    from django.utils.encoding import force_str
                    from django.utils.http import urlsafe_base64_encode
                    from core.security import email_verification_token
                    from core.site_urls import public_origin
                    public = public_origin()
                    token = email_verification_token.make_token(user)
                    uid = urlsafe_base64_encode(force_str(user.pk).encode())
                    link = f"{public}/accounts/verify-email/{uid}/{token}/"
                    first = (user.get_full_name().split()[0] if user.get_full_name() else '')
                    html = (
                        f"<p>Marhaba{', ' + first if first else ''}, welcome to NAMETS!</p>"
                        f"<p>Please verify your email address to finish creating your account.</p>"
                        f"<p><a href=\"{link}\" style=\"background:#0F3D2E;color:#fff;"
                        f"padding:10px 20px;text-decoration:none;border-radius:6px;\">"
                        f"Verify your email</a></p>"
                    )
                    text = (
                        f"Marhaba{', ' + first if first else ''}. Please verify your email address to finish "
                        f"creating your NAMETS account: {link}"
                    )
                    sent = send_mail(
                        subject='Welcome to NAMETS — verify your email',
                        recipients=[email],
                        html_message=html,
                        text_message=text,
                        category='credentials',
                    )
                except Exception:
                    sent = False
                messages.success(
                    request,
                    "Account created! " + (
                        "A verification email has been sent — please open it to finish." if sent
                        else "Please check your email for a verification link."
                    )
                )
                return redirect('/app/dashboard?welcome=1&unverified=1')
    else:
        form = PublicSignupForm()
    return render(request, 'accounts/signup.html', {'form': form})



@login_required
def force_password_change(request):
    """Allow logged-in users to change their password."""
    if request.method == 'POST':
        new_password = request.POST.get('new_password')
        confirm_password = request.POST.get('confirm_password')
        if new_password == confirm_password and len(new_password or '') >= 8:
            # S-09: enforce the project's password validators, not just length.
            from django.contrib.auth.password_validation import validate_password
            from django.core.exceptions import ValidationError
            try:
                validate_password(new_password, request.user)
            except ValidationError as err:
                for msg in err.messages:
                    messages.error(request, msg)
                return render(request, 'accounts/force_password_change.html')
            request.user.set_password(new_password)
            request.user.must_change_password = False
            request.user.save(update_fields=['password', 'must_change_password'])
            messages.success(request, "Password updated successfully.")
            return redirect('accounts:profile_update')
        messages.error(request, "Passwords must match and be at least 8 characters.")
    return render(request, 'accounts/force_password_change.html')

@login_required
def profile_update(request):
    """Update user profile with photo removal and completion bar."""
    user = request.user

    if request.method == 'POST':
        # Update basic fields
        for field in ['first_name', 'last_name', 'middle_name', 'phone_number', 'address']:
            setattr(user, field, request.POST.get(field, getattr(user, field)))

        # Update social links
        social_links = {
            'twitter': request.POST.get('twitter', ''),
            'instagram': request.POST.get('instagram', ''),
            'linkedin': request.POST.get('linkedin', ''),
            'whatsapp': request.POST.get('whatsapp', ''),
            'facebook': request.POST.get('facebook', ''),
        }
        user.social_links = {k: v for k, v in social_links.items() if v}

        # Update department (S-15: choice only — never create from free text)
        dept_value = request.POST.get('department', '').strip()
        if dept_value:
            from .models import Department
            dept = (Department.objects.filter(pk=dept_value).first()
                    if dept_value.isdigit() else None)
            user.department = dept
        else:
            user.department = None

        # Handle profile picture — delete old before saving new
        if 'remove_photo' in request.POST:
            if user.profile_picture:
                user.profile_picture.delete(save=False)
                user.profile_picture = None
        elif request.FILES.get('profile_picture'):
            if user.profile_picture:
                user.profile_picture.delete(save=False)
            user.profile_picture = request.FILES['profile_picture']

        user.save()
        user.calculate_profile_completion()

        messages.success(request, "Profile updated successfully.")
        return redirect('accounts:profile_update')

    try:
        from islamcenter import awards as cert_awards
        certificates = cert_awards.owner_certificates(user)
    except Exception:
        certificates = {'count': 0, 'published_count': 0, 'total': 0, 'items': []}
    return render(request, 'accounts/profile.html', {
        'user': user,
        'pct': user.profile_completion_percentage,
        'departments': __import__('accounts.models', fromlist=['Department']).Department.objects.all(),
        'certificates': certificates,
    })
    
    

class CustomPasswordResetView(PasswordResetView):
    form_class = CustomPasswordResetForm
    template_name = 'accounts/password_reset_form.html'
    email_template_name = 'accounts/password_reset_email.html'
    subject_template_name = 'accounts/password_reset_subject.txt'
    success_url = reverse_lazy('accounts:password_reset_done')

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context['logo_url'] = getattr(settings, 'LOGO_URL', 'https://namets.org/static/images/Namets.jpg')
        return context