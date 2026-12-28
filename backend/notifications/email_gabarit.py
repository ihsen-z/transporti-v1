"""Mise en page des e-mails : texte brut et HTML, en français ou en arabe."""
import re
from string import Formatter

from django.utils import timezone
from django.utils.html import escape, urlize

from .email_textes import COMMUN, TEXTES

_LETTRE_ARABE = re.compile(r'[\u0600-\u06FF]')


def _remplir(corps: str, ctx: dict) -> str:
    """Remplit les valeurs ; une ligne dont une valeur est vide disparaît."""
    lignes = []
    for ligne in corps.split('\n'):
        noms = [nom for _, nom, _, _ in Formatter().parse(ligne) if nom]
        if any(not ctx.get(nom) for nom in noms):
            continue
        lignes.append(ligne.format(**{nom: ctx[nom] for nom in noms}))
    return '\n'.join(lignes)


def _ligne_html(ligne: str, liens: bool = True) -> str:
    """
    Une ligne dans SON sens : un lien ou un mot de passe posé dans un message
    arabe reste lisible de gauche à droite. `urlize` échappe le HTML.

    `liens=False` quand le texte cite un autre utilisateur : une adresse qu'il a
    écrite ne doit pas devenir un lien cliquable dans un e-mail de Transporti.
    """
    if not ligne.strip():
        return '<div style="height:12px;"></div>'
    sens = 'rtl' if _LETTRE_ARABE.search(ligne) else 'ltr'
    contenu = urlize(ligne, autoescape=True) if liens else escape(ligne)
    return f'<div dir="{sens}">{contenu}</div>'


def composer(template_key: str, langue: str, ctx: dict) -> tuple[str, str, str]:
    """(sujet, texte brut, HTML) d'un e-mail."""
    textes = TEXTES[template_key][langue]
    corps = _remplir(textes['corps'], ctx) or COMMUN[langue]['repli']
    brut, html = mettre_en_page(langue, corps, ctx, bouton=textes.get('bouton'))
    return textes['sujet'], brut, html


def mettre_en_page(langue: str, corps: str, ctx: dict, bouton: str | None = None,
                   liens: bool = True) -> tuple[str, str]:
    """(texte brut, HTML) d'un corps déjà rédigé : salut, bouton, signature."""
    commun = COMMUN[langue]
    nom = str(ctx.get('recipient_name') or '').strip()
    salut = f"{commun['bonjour']} {nom}".strip() + commun['virgule']
    # Sans adresse de contact réglée (SUPPORT_EMAIL), la ligne n'est pas écrite.
    support = str(ctx.get('support_email') or '').strip()

    lignes_brut = [salut, '', corps, '', commun['signature']]
    if support:
        lignes_brut += ['', f"{commun['support']}{support}"]
    brut = '\n'.join(lignes_brut)
    pied = f"© {timezone.localdate().year} Transporti"
    if support:
        pied += f" · {escape(support)}"

    arabe = langue == 'ar'
    sens, cote = ('rtl', 'right') if arabe else ('ltr', 'left')
    contenu = ''.join(_ligne_html(ligne, liens) for ligne in corps.split('\n'))
    html = f"""<!doctype html>
<html lang="{langue}" dir="{sens}">
<body style="margin:0;padding:16px;background:#f3f4f6;">
<div dir="{sens}" style="max-width:600px;margin:0 auto;font-family:Arial,sans-serif;color:#333;text-align:{cote};">
    <div style="background:#1e3a8a;padding:24px;text-align:center;border-radius:12px 12px 0 0;">
        <h1 style="color:white;margin:0;font-size:24px;">Transporti</h1>
        <p style="color:#dbeafe;margin:4px 0 0;font-size:14px;">{commun['devise']}</p>
    </div>
    <div style="padding:32px 24px;background:white;border:1px solid #e5e7eb;border-top:0;">
        <p style="font-size:16px;margin:0 0 16px;">{escape(salut)}</p>
        <div style="font-size:15px;line-height:1.7;color:#374151;overflow-wrap:anywhere;">{contenu}</div>
        <div style="text-align:center;margin:24px 0 0;">
            <a href="{escape(ctx['platform_url'])}" style="display:inline-block;background:#1e3a8a;color:white;padding:12px 32px;border-radius:8px;text-decoration:none;font-weight:bold;">{bouton or commun['bouton']}</a>
        </div>
    </div>
    <div style="padding:16px 24px;background:#f9fafb;text-align:center;border-radius:0 0 12px 12px;border:1px solid #e5e7eb;border-top:0;">
        <p dir="ltr" style="font-size:12px;color:#6b7280;margin:0;">{pied}</p>
    </div>
</div>
</body>
</html>"""
    return brut, html
