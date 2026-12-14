"""Route de remplissage de la base de test, fermée sauf réglage explicite."""
from rest_framework import status
from django.conf import settings as django_settings


def seed_db_view(request):
    import io
    import traceback
    from django.core.management import call_command
    from django.http import HttpResponse
    # SECURITY: 404 (et non 403) si non activé — ne révèle pas l'existence de la route.
    if not getattr(django_settings, 'ENABLE_SEED_ENDPOINT', False):
        return HttpResponse(status=404)
    try:
        out = io.StringIO()
        call_command('seed_test_data', stdout=out, stderr=out)
        return HttpResponse("SUCCESS:\n" + out.getvalue(), content_type="text/plain")
    except Exception as e:
        return HttpResponse("ERROR:\n" + traceback.format_exc(), content_type="text/plain", status=500)
