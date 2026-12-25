"""Nom affiché aux autres utilisateurs : prénom et initiale du nom."""


def nom_abrege(user) -> str:
    """« Slim T. » — jamais le nom de famille entier.

    Le nom de famille peut être vide : l'inscription par Google ou Facebook ne
    le fournit pas toujours. L'ancien code faisait `last_name[0]` et plantait
    alors toute la liste publique (erreur 500) pour tous les visiteurs.
    """
    prenom = (user.first_name or '').strip()
    nom = (user.last_name or '').strip()
    if prenom and nom:
        return f"{prenom} {nom[0]}."
    if prenom:
        return prenom
    if nom:
        return f"{nom[0]}."
    return 'Utilisateur'
