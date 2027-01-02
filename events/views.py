from django.shortcuts import render, get_object_or_404
from .models import Event, EventCategory
from . import selectors
from django.http import HttpResponse
from icalendar import Calendar, Event as ICalEvent
from django.utils import timezone
from django.utils.dateparse import parse_date
from django.shortcuts import render
from .models import Event, EventCategory
from . import selectors
from django.utils.html import strip_tags


from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.core.paginator import Paginator
from django.db.models import Q
from django.shortcuts import redirect
from .forms import EventForm, EventLinkFormSet


from django.conf import settings
from django.http import JsonResponse
from django.contrib.auth.decorators import login_required
from google import genai
from google.genai.types import GenerateContentConfig


from django.db.models import Prefetch
from core.cache_signals import save_many


def event_list(request):
    filter_type = request.GET.get('filter', 'upcoming')
    category_slug = request.GET.get('category')

    # Base queryset
    if filter_type == 'past':
        events = selectors.get_past_events()
    elif filter_type == 'ongoing':
        events = selectors.get_ongoing_events()
    else:
        events = selectors.get_upcoming_events()
        filter_type = 'upcoming'

    if category_slug:
        events = events.filter(category__slug=category_slug)

    events = events.prefetch_related('links')

    categories = EventCategory.objects.all()

    context = {
        'events': events,
        'filter': filter_type,
        'categories': categories,
        'selected_category': category_slug,
    }
    return render(request, 'events/event_list.html', context)


def event_detail(request, slug):
    event = get_object_or_404(
        Event.objects.prefetch_related('links'),
        slug=slug,
        is_active=True
    )
    return render(request, 'events/event_detail.html', {'event': event})

def upcoming_events(request):
    events = selectors.get_upcoming_events().prefetch_related('links')
    return render(request, 'events/upcoming.html', {'events': events})

def past_events(request):
    events = selectors.get_past_events().prefetch_related('links')
    return render(request, 'events/past.html', {'events': events})


def calendar_ics(request, slug):
    event = get_object_or_404(Event, slug=slug, is_active=True)

    cal = Calendar()
    cal.add('prodid', '-//NAMETS//Event//EN')
    cal.add('version', '2.0')

    ical_event = ICalEvent()
    ical_event.add('summary', event.title)
    ical_event.add('dtstart', event.start_datetime)
    ical_event.add('dtend', event.end_datetime)
    ical_event.add('location', event.location or 'TBA')
    # Strip HTML tags and replace &nbsp; with space
    plain_description = strip_tags(event.description or '').replace('&nbsp;', ' ')
    ical_event.add('description', plain_description)
    ical_event.add('uid', f'event-{event.id}@namets.org')
    ical_event.add('dtstamp', timezone.now())

    cal.add_component(ical_event)

    response = HttpResponse(cal.to_ical(), content_type='text/calendar')
    response['Content-Disposition'] = f'attachment; filename="{event.slug}.ics"'
    return response



# ============================================================
# ADMIN/EXCO VIEWS
# ============================================================

def _event_is_ajax(request):
    return (request.headers.get('x-requested-with') == 'XMLHttpRequest'
            or request.POST.get('format') == 'json')


def _event_post_ids(request):
    raw = request.POST.getlist('ids')
    if len(raw) == 1 and ',' in raw[0]:
        raw = raw[0].split(',')
    ids = set()
    for value in raw:
        for part in str(value).split(','):
            part = part.strip()
            if part.isdigit():
                ids.add(int(part))
    return sorted(ids)


def _event_list_action(request):
    """Handle AJAX/regular POST actions from the event listing."""
    ajax = _event_is_ajax(request)
    action = request.POST.get('action', '')
    user = request.user

    def fail(message, status=400):
        if ajax:
            return JsonResponse({'ok': False, 'error': message}, status=status)
        messages.error(request, message)
        return redirect('events:event_admin_list')

    def succeed(payload, message):
        if ajax:
            return JsonResponse({'ok': True, 'message': message, **payload})
        messages.success(request, message)
        return redirect('events:event_admin_list')

    if action == 'toggle':
        if not user.has_perm('events.change_event'):
            return fail("You don't have permission to change events.", 403)
        raw_id = str(request.POST.get('id', '')).strip()
        event = Event.objects.filter(pk=raw_id).first() if raw_id.isdigit() else None
        if event is None:
            return fail('Event not found.', 404)
        raw_value = str(request.POST.get('is_active', '')).strip().lower()
        if raw_value in ('true', '1', 'yes', 'on'):
            new_value = True
        elif raw_value in ('false', '0', 'no', 'off'):
            new_value = False
        else:
            new_value = not event.is_active
        if event.is_active != new_value:
            event.is_active = new_value
            event.save(update_fields=['is_active', 'updated_at'])
        return succeed(
            {'id': event.pk, 'is_active': event.is_active},
            f"{'✅' if event.is_active else '🙈'} Event '{event.title}' is now {'active' if event.is_active else 'hidden'}.",
        )

    if action == 'bulk':
        bulk_action = request.POST.get('bulk_action', '')
        ids = _event_post_ids(request)
        if not ids:
            return fail('Select at least one event first.')
        qs = Event.objects.filter(pk__in=ids)
        if bulk_action in ('activate', 'deactivate'):
            if not user.has_perm('events.change_event'):
                return fail("You don't have permission to change events.", 403)
            new_value = bulk_action == 'activate'
            updated = list(qs.values_list('pk', flat=True))
            if updated:
                save_many(Event.objects.filter(pk__in=updated), is_active=new_value, updated_at=timezone.now())
            verb = 'activated' if new_value else 'hidden'
            noun = 'event' if len(updated) == 1 else 'events'
            return succeed(
                {'action': bulk_action, 'ids': updated, 'is_active': new_value},
                f"{'✅' if new_value else '🙈'} {len(updated)} {noun} {verb}.",
            )
        if bulk_action == 'delete':
            if not user.has_perm('events.delete_event'):
                return fail("You don't have permission to delete events.", 403)
            deleted = []
            for event in qs:
                deleted.append(event.pk)
                event.delete()
            noun = 'event' if len(deleted) == 1 else 'events'
            return succeed(
                {'action': 'delete', 'ids': deleted},
                f"🗑️ {len(deleted)} {noun} deleted.",
            )
        return fail('Unknown bulk action.')

    return fail('Unknown action.')


@login_required
def event_admin_list(request):
    """EXCO dashboard — full list with search, filters, pagination."""
    if not request.user.has_perm('events.view_event'):
        message = "You don't have permission to view events."
        if _event_is_ajax(request):
            return JsonResponse({'ok': False, 'error': message}, status=403)
        messages.error(request, message)
        return redirect('dashboards:dashboard')

    if request.method == 'POST' and request.POST.get('action'):
        return _event_list_action(request)

    state_of = request.GET.get('state', '')
    if state_of and _event_is_ajax(request):
        # Asked when the answer to a change was lost: what is saved right now?
        active = (Event.objects.filter(pk=state_of).values_list('is_active', flat=True).first()
                  if state_of.isdigit() else None)
        return JsonResponse({'ok': True, 'exists': active is not None, 'is_active': bool(active)})

    query = request.GET.get('q', '').strip()
    category_filter = request.GET.get('category', '')
    status_filter = request.GET.get('status', '')
    active_filter = request.GET.get('active', '')
    date_from = request.GET.get('date_from', '').strip()
    date_to = request.GET.get('date_to', '').strip()

    events = (Event.objects.select_related('category')
              .prefetch_related('links')
              .order_by('-is_featured', 'start_datetime'))

    if query:
        events = events.filter(
            Q(title__icontains=query) |
            Q(description__icontains=query) |
            Q(location__icontains=query)
        )

    if category_filter:
        events = events.filter(category__slug=category_filter)

    if active_filter == 'active':
        events = events.filter(is_active=True)
    elif active_filter == 'inactive':
        events = events.filter(is_active=False)

    parsed_from = parse_date(date_from) if date_from else None
    parsed_to = parse_date(date_to) if date_to else None
    if parsed_from:
        events = events.filter(start_datetime__date__gte=parsed_from)
    if parsed_to:
        events = events.filter(start_datetime__date__lte=parsed_to)

    if status_filter:
        now = timezone.now()
        if status_filter == 'upcoming':
            events = events.filter(start_datetime__gt=now)
        elif status_filter == 'ongoing':
            events = events.filter(start_datetime__lte=now, end_datetime__gte=now)
        elif status_filter == 'past':
            events = events.filter(end_datetime__lt=now)

    paginator = Paginator(events, 12)
    page = request.GET.get('page')
    events_page = paginator.get_page(page)

    params = request.GET.copy()
    params.pop('page', None)
    filter_query = params.urlencode()

    categories = EventCategory.objects.all()
    has_filters = any([query, category_filter, status_filter, active_filter, date_from, date_to])

    return render(request, 'events/admin/event_list.html', {
        'events': events_page,
        'page_obj': events_page,
        'is_paginated': events_page.has_other_pages(),
        'total_count': paginator.count,
        'query': query,
        'category_filter': category_filter,
        'status_filter': status_filter,
        'active_filter': active_filter,
        'date_from': date_from,
        'date_to': date_to,
        'filter_query': filter_query,
        'has_filters': has_filters,
        'categories': categories,
    })


@login_required
def event_create(request):
    """Create a new event."""
    if not request.user.has_perm('events.add_event'):
        messages.error(request, "You don't have permission to create events.")
        return redirect('events:event_admin_list')

    if request.method == 'POST':
        form = EventForm(request.POST, request.FILES)
        formset = EventLinkFormSet(request.POST, instance=Event())

        if form.is_valid() and formset.is_valid():
            event = form.save()
            formset.instance = event
            formset.save()

            # Trigger email if send_email is checked
            if event.send_email:
                # TODO: Use email engine to notify subscribers
                pass

            messages.success(request, f"✅ Event '{event.title}' created successfully!")
            return redirect('events:event_admin_list')
    else:
        form = EventForm(initial={
            'is_active': True,
        })
        formset = EventLinkFormSet(instance=Event())

    categories = EventCategory.objects.all()

    return render(request, 'events/admin/event_form.html', {
        'form': form,
        'formset': formset,
        'categories': categories,
        'title': 'Create Event',
        'button_text': 'Create Event',
    })


@login_required
def event_edit(request, slug):
    """Edit an existing event."""
    event = get_object_or_404(Event, slug=slug)

    if not request.user.has_perm('events.change_event'):
        messages.error(request, "You don't have permission to edit this event.")
        return redirect('events:event_admin_list')

    if request.method == 'POST':
        form = EventForm(request.POST, request.FILES, instance=event)
        formset = EventLinkFormSet(request.POST, instance=event)

        if form.is_valid() and formset.is_valid():
            form.save()
            formset.save()
            messages.success(request, f"✅ Event '{event.title}' updated successfully!")
            return redirect('events:event_admin_list')
    else:
        form = EventForm(instance=event)
        formset = EventLinkFormSet(instance=event)

    categories = EventCategory.objects.all()

    return render(request, 'events/admin/event_form.html', {
        'form': form,
        'formset': formset,
        'event': event,
        'categories': categories,
        'title': 'Edit Event',
        'button_text': 'Update Event',
    })


@login_required
def event_delete(request, slug):
    """Delete an event with confirmation."""
    event = get_object_or_404(Event, slug=slug)
    ajax = _event_is_ajax(request)

    if not request.user.has_perm('events.delete_event'):
        message = "You don't have permission to delete this event."
        if ajax:
            return JsonResponse({'ok': False, 'error': message}, status=403)
        messages.error(request, message)
        return redirect('events:event_admin_list')

    if request.method == 'POST':
        title = event.title
        pk = event.pk
        event.delete()
        if ajax:
            return JsonResponse({
                'ok': True, 'id': pk, 'slug': slug, 'title': title,
                'message': f"Event '{title}' deleted.",
            })
        messages.success(request, f"🗑️ Event '{title}' deleted successfully!")
        return redirect('events:event_admin_list')

    if ajax:
        return JsonResponse({'ok': False, 'error': 'POST required.'}, status=405)

    return render(request, 'events/admin/event_confirm_delete.html', {
        'event': event,
    })


@login_required
def ai_draft_event(request):
    if request.method != 'POST':
        return JsonResponse({'error': 'POST required'}, status=405)

    bullet_points = request.POST.get('bullet_points', '').strip()
    if not bullet_points:
        return JsonResponse({'error': 'Please enter some bullet points first.'}, status=400)

    try:
        # Initialize the new client
        client = genai.Client(api_key=settings.GEMINI_API_KEY)

        prompt = f"""
You are an assistant for NAMETS (National Association of Muslim Engineering and Technology Students, ABU Zaria).

The user has given you rough bullet points for an event. Write a warm, professional, and engaging event description in NAMETS's voice.
Keep it concise (2-3 short paragraphs), friendly, and clear. Use the bullet points to form the content.

Here are the bullet points:
{bullet_points}

Return only the description text, nothing else.
"""

        response = client.models.generate_content(
            model='gemini-3.6-flash',
            contents=prompt,
            config=GenerateContentConfig(temperature=0.7)
        )

        draft = response.text.strip()
        return JsonResponse({'draft': draft})

    except Exception as e:
        return JsonResponse({'error': f'AI error: {str(e)}'}, status=500)

