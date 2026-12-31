from .models import Patron, ExecutiveYear, Executive, Developer, Question, Answer, AboutPage

def get_active_patrons():
    return Patron.objects.filter(is_active=True)

def get_executive_years():
    return ExecutiveYear.objects.filter(is_active=True)

def get_executives_by_year(year_id):
    qs = Executive.objects.filter(is_active=True)
    if year_id:
        qs = qs.filter(year_id=year_id)
    return qs.order_by('display_order', 'name')

def get_active_developers():
    return Developer.objects.filter(is_active=True)

def get_about_info():
    return AboutPage.objects.first()


def get_featured_patron():
    """Return a featured patron (first active by hierarchy)."""
    from .models import Patron
    return Patron.objects.filter(is_active=True).order_by('hierarchy_order', 'pk').first()


def get_featured_patrons(limit=3):
    """Return a few active patrons, ordered by hierarchy for the homepage grid."""
    from .models import Patron
    return Patron.objects.filter(is_active=True).order_by('hierarchy_order', 'pk')[:max(1, limit)]

def get_newest_executives(limit=6):
    """Executives of the newest active session that has any, photos first."""
    year = (ExecutiveYear.objects.filter(is_active=True, executives__is_active=True)
            .order_by('display_order', '-year_label').first())
    if year is None:
        return '', []
    rows = list(Executive.objects.filter(year=year, is_active=True)
                .only('name', 'role', 'slug', 'photo', 'display_order')
                .order_by('display_order', 'name'))
    rows.sort(key=lambda x: not x.photo)  # stable, so hierarchy order is kept
    return year.year_label, rows[:max(1, limit)]


def get_executives_for_current_year():
    """Return executives for the current active year."""
    current_year = ExecutiveYear.objects.filter(is_active=True).first()
    if current_year:
        return Executive.objects.filter(year=current_year, is_active=True).select_related('year').order_by('hierarchy_order')
    return Executive.objects.none()

def get_public_questions():
    """Return public questions with their answers."""
    return Question.objects.filter(is_public=True, answer__isnull=False).select_related('answer').order_by('-submitted_at')

def get_public_questions_with_answers():
    """Return public questions with their answers."""
    return Question.objects.filter(is_public=True, answer__isnull=False).select_related('answer').order_by('-submitted_at')