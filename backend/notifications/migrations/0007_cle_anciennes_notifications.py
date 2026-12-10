"""
Donne une clé de traduction aux notifications créées avant qu'elles en portent.

Sans elle, la liste d'un utilisateur arabophone mêlait ses nouvelles
notifications, en arabe, et les anciennes, en français. On reconnaît celles du
canal ouvert à leur type et à leur texte ; les autres gardent leur texte tel
quel, qui sert de repli aux applications.
"""
import re

from django.db import migrations

DEMANDE = re.compile(r'^(\S+) propose ([\d.]+) TND pour votre trajet (.+?) → (.+?)\.$')
ACCEPTEE = re.compile(r'a accepté votre demande \(([\d.]+) TND\)')
CONTRE = re.compile(r'Le transporteur propose ([\d.]+) TND')


def cle_pour(notification):
    """Renvoie les valeurs à ajouter à `metadata`, ou None si on ne sait pas."""
    texte = notification.message
    if notification.type == 'TRIP_REQUEST_RECEIVED':
        trouve = DEMANDE.match(texte)
        if trouve:
            return {
                'i18n': 'REQUEST_RECEIVED', 'name': trouve.group(1),
                'amount': trouve.group(2), 'from': trouve.group(3), 'to': trouve.group(4),
            }
    elif notification.type == 'TRIP_REQUEST_ACCEPTED':
        trouve = ACCEPTEE.search(texte)
        if trouve:
            # Le texte de l'époque disait « en espèces à la livraison » pour
            # une course payée ainsi, « Finalisez le paiement » sinon.
            mode = 'COD' if 'espèces' in texte else 'DIGITAL'
            return {'i18n': f'REQUEST_ACCEPTED_{mode}', 'amount': trouve.group(1)}
    elif notification.type == 'TRIP_REQUEST_COUNTERED':
        trouve = CONTRE.search(texte)
        if trouve:
            return {'i18n': 'REQUEST_COUNTERED', 'amount': trouve.group(1), 'note': ''}
    elif notification.type == 'JOB_STARTED':
        if texte.startswith('Le transporteur a confirmé le démarrage'):
            return {'i18n': 'JOB_STARTED_COD'}
    elif notification.type == 'JOB_COMPLETED':
        if texte.startswith('Vous avez complété'):
            return {'i18n': 'JOB_COMPLETED_TRANSPORTER'}
        if texte.startswith('Votre transport a été livré'):
            return {'i18n': 'JOB_COMPLETED_CLIENT'}
    return None


def poser_les_cles(apps, schema_editor):
    Notification = apps.get_model('notifications', 'Notification')
    types = [
        'TRIP_REQUEST_RECEIVED', 'TRIP_REQUEST_ACCEPTED', 'TRIP_REQUEST_COUNTERED',
        'JOB_STARTED', 'JOB_COMPLETED',
    ]
    for notification in Notification.objects.filter(type__in=types).iterator():
        metadata = notification.metadata or {}
        if metadata.get('i18n'):
            continue
        ajout = cle_pour(notification)
        if ajout is None:
            continue
        notification.metadata = {**metadata, **ajout}
        notification.save(update_fields=['metadata'])


class Migration(migrations.Migration):

    dependencies = [
        ('notifications', '0006_alter_devicetoken_token'),
    ]

    operations = [
        # Retour arrière : rien à défaire, titres et textes n'ont pas bougé.
        migrations.RunPython(poser_les_cles, migrations.RunPython.noop),
    ]
