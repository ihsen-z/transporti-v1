"""
Donne un code aux messages automatiques écrits avant la migration 0003.

Sans lui, un fil commencé avant la mise à jour resterait en français pour un
utilisateur arabophone, alors que ses nouveaux messages seraient traduits. On
reconnaît les trois messages du canal ouvert à leur première phrase ; tout le
reste garde son texte tel quel (les applications s'en servent comme repli).
"""
import re

from django.db import migrations

MONTANT = re.compile(r'Montant : ([\d.]+) TND \((COD|DIGITAL)\)')


def poser_les_codes(apps, schema_editor):
    Message = apps.get_model('messaging', 'Message')
    anciens = Message.objects.filter(is_system=True, system_code='')
    for message in anciens.iterator():
        # Les anciens textes commençaient par un pictogramme.
        texte = message.content.lstrip('✅📩↩️ \n')
        if texte.startswith('Mission terminée'):
            message.system_code = 'JOB_COMPLETED'
        elif texte.startswith('Le transporteur a confirmé le démarrage'):
            message.system_code = 'JOB_STARTED_COD'
        elif texte.startswith('Demande acceptée'):
            trouve = MONTANT.search(texte)
            if not trouve:
                continue
            message.system_code = f'REQUEST_ACCEPTED_{trouve.group(2)}'
            message.system_params = {'amount': trouve.group(1)}
        else:
            continue
        message.save(update_fields=['system_code', 'system_params'])


class Migration(migrations.Migration):

    dependencies = [
        ('messaging', '0003_message_system_code'),
    ]

    operations = [
        # Retour arrière : rien à défaire, le texte d'origine n'a pas bougé.
        migrations.RunPython(poser_les_codes, migrations.RunPython.noop),
    ]
