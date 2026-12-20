"""
Textes des e-mails, en français et en arabe.

Une valeur entre accolades vient du contexte de l'envoi. Une ligne dont une
valeur est vide est omise (lien mobile désactivé, motif non renseigné).
En arabe, un lien ou un mot de passe occupe toujours sa propre ligne : mêlé à
une phrase de droite à gauche, sa ponctuation changerait de côté.
"""

COMMUN = {
    'fr': {
        'bonjour': 'Bonjour',
        'virgule': ',',
        'signature': "Cordialement,\nL'équipe Transporti",
        'support': 'Support : ',
        'devise': 'Logistique simplifiée',
        'bouton': 'Accéder à Transporti',
        'repli': 'Vous avez une nouvelle notification.',
    },
    'ar': {
        'bonjour': 'مرحبا',
        'virgule': '،',
        'signature': 'مع تحيات\nفريق Transporti',
        'support': 'الدعم: ',
        'devise': 'نقل البضائع ببساطة',
        'bouton': 'الدخول إلى Transporti',
        'repli': 'لديك إشعار جديد.',
    },
}

TEXTES = {
    'offer_received': {
        'fr': {
            'sujet': 'Nouvelle offre reçue — Transporti',
            'corps': "Vous avez reçu une nouvelle offre de {offer_price} TND "
                     "pour votre demande de transport #{job_id}.",
        },
        'ar': {
            'sujet': 'وصلك عرض جديد — Transporti',
            'corps': 'وصلك عرض جديد بقيمة {offer_price} د.ت على طلب النقل رقم {job_id}.',
        },
    },
    'offer_accepted': {
        'fr': {
            'sujet': 'Votre offre a été acceptée — Transporti',
            'corps': "Votre offre de {offer_price} TND a été acceptée ! "
                     "Préparez-vous pour le transport #{job_id}.",
        },
        'ar': {
            'sujet': 'تم قبول عرضك — Transporti',
            'corps': 'تم قبول عرضك بقيمة {offer_price} د.ت. استعد للنقل رقم {job_id}.',
        },
    },
    'job_completed': {
        'fr': {
            'sujet': 'Livraison confirmée — Transporti',
            'corps': "Votre transport a été complété avec succès. "
                     "N'oubliez pas de laisser un avis !",
        },
        'ar': {
            'sujet': 'تم تأكيد التسليم — Transporti',
            'corps': 'تم تسليم بضاعتك بنجاح. لا تنس أن تترك رأيك.',
        },
    },
    'payment_received': {
        'fr': {
            'sujet': 'Paiement reçu — Transporti',
            'corps': 'Votre paiement a été reçu et placé en séquestre.',
        },
        'ar': {
            'sujet': 'تم استلام الدفع — Transporti',
            'corps': 'تم استلام دفعتك وهي محفوظة إلى حين التسليم.',
        },
    },
    'escrow_released': {
        'fr': {
            'sujet': 'Paiement libéré — Transporti',
            'corps': 'Le paiement a été libéré au transporteur.',
        },
        'ar': {
            'sujet': 'تم تحويل الدفع — Transporti',
            'corps': 'تم تحويل المبلغ إلى الناقل.',
        },
    },
    'verification_approved': {
        'fr': {
            'sujet': 'Compte vérifié — Transporti',
            'corps': "Votre compte a été vérifié avec succès ! "
                     "Vous pouvez maintenant recevoir des missions.",
        },
        'ar': {
            'sujet': 'تم توثيق حسابك — Transporti',
            'corps': 'تم توثيق حسابك بنجاح. يمكنك الآن استقبال المهام.',
        },
    },
    'verification_rejected': {
        'fr': {
            'sujet': 'Vérification rejetée — Transporti',
            'corps': 'Votre vérification a été rejetée.\nRaison : {reason}',
        },
        'ar': {
            'sujet': 'لم يتم قبول التوثيق — Transporti',
            'corps': 'لم يتم قبول توثيق حسابك.\nالسبب: {reason}',
        },
    },
    'review_received': {
        'fr': {
            'sujet': 'Nouvel avis reçu — Transporti',
            'corps': 'Vous avez reçu un nouvel avis sur votre profil.',
        },
        'ar': {
            'sujet': 'وصلك رأي جديد — Transporti',
            'corps': 'وصلك رأي جديد على حسابك.',
        },
    },
    'dispute_opened': {
        'fr': {
            'sujet': 'Signalement ouvert — Transporti',
            'corps': 'Un signalement a été ouvert concernant votre transport.',
        },
        'ar': {
            'sujet': 'تم فتح نزاع — Transporti',
            'corps': 'تم فتح نزاع بخصوص عملية النقل الخاصة بك.',
        },
    },
    'dispute_resolved': {
        'fr': {
            'sujet': 'Signalement résolu — Transporti',
            'corps': 'Le signalement a été résolu par notre équipe.',
        },
        'ar': {
            'sujet': 'تم حل النزاع — Transporti',
            'corps': 'قام فريقنا بحل النزاع.',
        },
    },
    'welcome': {
        'fr': {
            'sujet': 'Bienvenue sur Transporti !',
            'corps': 'Bienvenue sur Transporti ! Votre compte a été créé avec succès.',
        },
        'ar': {
            'sujet': 'مرحبا بك في Transporti',
            'corps': 'مرحبا بك في Transporti. تم إنشاء حسابك بنجاح.',
        },
    },
    # Le lien est dans le corps et pas seulement sur le bouton : certaines
    # messageries n'affichent que le texte brut.
    'password_reset': {
        'fr': {
            'sujet': 'Réinitialisation de votre mot de passe — Transporti',
            'corps': "Vous avez demandé la réinitialisation de votre mot de passe.\n\n"
                     "Depuis un ordinateur : {reset_link}\n"
                     "Depuis l'application mobile : {mobile_link}\n\n"
                     "Ce lien est valable 24 heures et ne peut servir qu'une fois. "
                     "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : "
                     "votre mot de passe reste inchangé.",
            'bouton': 'Choisir un nouveau mot de passe',
        },
        'ar': {
            'sujet': 'إعادة تعيين كلمة السر — Transporti',
            'corps': 'لقد طلبت إعادة تعيين كلمة السر.\n\n'
                     'استعمل هذا الرابط:\n{reset_link}\n{mobile_link}\n\n'
                     'هذا الرابط صالح لمدة 24 ساعة ولمرة واحدة فقط. '
                     'إن لم تطلب ذلك، تجاهل هذه الرسالة: كلمة السر لم تتغير.',
            'bouton': 'اختيار كلمة سر جديدة',
        },
    },
    # Mot de passe temporaire fixé par un administrateur (back-office).
    'admin_password_reset': {
        'fr': {
            'sujet': 'Votre nouveau mot de passe temporaire — Transporti',
            'corps': "Un administrateur de Transporti a réinitialisé votre mot de passe.\n\n"
                     "Mot de passe temporaire : {temp_password}\n\n"
                     "Connectez-vous avec ce mot de passe puis changez-le tout de suite "
                     "depuis votre profil. Si vous n'avez rien demandé, contactez le support.",
        },
        'ar': {
            'sujet': 'كلمة السر المؤقتة — Transporti',
            'corps': 'قام مسؤول في Transporti بإعادة تعيين كلمة السر الخاصة بك.\n\n'
                     'كلمة السر المؤقتة:\n{temp_password}\n\n'
                     'سجل الدخول بها ثم غيرها فورا من حسابك. '
                     'إن لم تطلب ذلك، اتصل بالدعم.',
        },
    },
    'account_warning': {
        'fr': {
            'sujet': 'Avertissement concernant votre compte — Transporti',
            'corps': "Notre équipe de modération vous adresse un avertissement.\n\n"
                     "Motif : {reason}\n\n"
                     "En cas de récidive, votre compte pourra être suspendu.",
        },
        'ar': {
            'sujet': 'تنبيه بخصوص حسابك — Transporti',
            'corps': 'يوجه إليك فريق الإشراف تنبيها.\n\n'
                     'السبب: {reason}\n\n'
                     'في حال تكرار المخالفة، قد يتم تعليق حسابك.',
        },
    },
}
