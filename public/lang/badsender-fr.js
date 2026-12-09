'use strict';

module.exports = {
  // edit title
  'edit-title-double-click': 'Double-cliquer pour modifier',
  'edit-title-cancel': 'Annuler la modification',
  'edit-title-save': 'Enregistrer le nouveau nom',
  'edit-title-ajax-pending': 'Changement du nom…',
  'edit-title-ajax-success': 'Mise à jour du nom effectuée',
  'edit-title-ajax-fail': "Impossible d'enregistrer le nouveau nom :(",

  // empty title fallback
  'title-empty': 'sans titre',

  // save
  'save-message-success': "L'email a été sauvegardé",
  'save-message-error': "Une erreur est survenue lors de l'enregistrement :(",

  // gallery
  'gallery-title': 'Galeries :',
  'gallery-mailing': "SPÉCIFIQUE À L'EMAIL",
  'gallery-mailing-loading': "Chargement de la galerie de l'email…",
  'gallery-mailing-empty': "La galerie de l'email est vide",
  'gallery-template': 'COMMUN AU TEMPLATE',
  'gallery-template-loading': 'Chargement de la galerie du template…',
  'gallery-template-empty': 'La galerie du template est vide',
  'gallery-remove-image': 'Supprimer __label__',
  // The no-break spaces inside the French quotation marks are escaped:
  // invisible in the file, they get replaced by an ordinary space at the
  // first copy-paste.
  'gallery-remove-image-confirm':
    'Supprimer «\u00a0__label__\u00a0» de la galerie ?\n\n' +
    "L'image disparaît de la liste. Les emails qui l'utilisent déjà ne sont pas modifiés.",
  'gallery-request-unconfirmed':
    "Le serveur n'a pas répondu à temps : la modification a peut-être été faite, ou non. La galerie se recharge pour montrer son état réel.",
  'gallery-remove-image-forbidden':
    "Vous n'avez pas le droit de supprimer les images de cette galerie",
  'gallery-remove-image-success': "L'image a bien été supprimée de la galerie",
  'gallery-remove-image-fail':
    "Une erreur est survenue lors de la suppression de l'image :(",
  'gallery-search-placeholder': 'Rechercher une image…',
  'gallery-search-clear': 'Effacer la recherche',
  'gallery-list-label': 'Images de la galerie',
  'gallery-search-no-result': 'Aucune image ne correspond à cette recherche',
  'gallery-filter-group': 'Filtrer par format',
  'gallery-filter-all': 'Tous',
  'gallery-filter-jpg': 'JPG',
  'gallery-filter-png': 'PNG',
  'gallery-filter-gif': 'GIF',
  'gallery-filter-no-result': 'Aucune image de ce format dans la galerie',
  'gallery-sort-group': 'Trier les images',
  'gallery-sort-newest': 'Date \u2193',
  'gallery-sort-newest-title': 'Du plus récent au plus ancien',
  'gallery-sort-oldest': 'Date \u2191',
  'gallery-sort-oldest-title': 'Du plus ancien au plus récent',
  'gallery-rename-image-success': 'Le libellé a été enregistré',
  'gallery-rename-image-empty': 'Le libellé ne peut pas être vide',
  'gallery-rename-image-invalid': 'Ce libellé a été refusé par le serveur',
  'gallery-rename-image-forbidden':
    "Vous n'avez pas le droit de renommer cette image",
  'gallery-rename-image-gone':
    "Cette image n'est plus dans la galerie, le libellé n'a pas été enregistré",
  'gallery-rename-image-unsupported':
    'Cette image ne peut pas être renommée : son nom ne suit pas la convention de la galerie',
  'gallery-rename-image-fail':
    "Le libellé n'a pas pu être enregistré, l'ancien a été rétabli",
  'gallery-rename-action': 'Renommer __label__',
  'gallery-edit-action': 'Modifier __label__',
  'gallery-edit-image-unsupported':
    'Les images GIF et SVG ne peuvent pas être retouchées dans l’éditeur',
  'gallery-edit-image-forbidden':
    "Vous n'avez pas le droit de modifier les images de la galerie",
  'gallery-edit-image-fail': "L'image n'a pas pu être ouverte dans l'éditeur",
  'gallery-rename-input-label': "Nouveau libellé de l'image",
  // the locale tag the tooltip formats its date with
  'gallery-date-locale': 'fr-FR',
  'gallery-tooltip-dimensions': 'Dimensions',
  'gallery-tooltip-format': 'Format',
  'gallery-tooltip-uploaded-at': 'Ajoutée le',
  'gallery-image-count-one': '__count__ image',
  'gallery-image-count': '__count__ images',
  'gallery-image-unavailable': 'Image indisponible',

  // bgimage widget
  'widget-bgimage-button': 'Choisir image',
  'widget-bgimage-reset': "Enlever l'image",

  // prevent i18n console.warn
  'Fake image editor': '',
  '<p>Fake image editor</p>': '',

  // download button
  'dl-btn-regular': 'Téléchargement local',
  'dl-btn-cdn': 'images ICOU',
  'download-ftp-error':
    "Erreur lors de l'export des images (hébergement sur serveur sFTP)",

  // Editor interface
  'editor-title': "LePatron - Éditeur d'image",
  'editor-ratio-free': 'Libre',
  'editor-zoomin': 'Zoomer',
  'editor-zoomout': 'Dézoomer',
  'editor-close': 'Fermer',
  'editor-undo': 'Annuler la dernière action',
  'editor-redo': 'Rétablir',
  'editor-tools': 'Outils',
  'editor-tool-transform': 'Transformer',
  'editor-tool-text': 'Texte',
  'editor-open-on-upload': 'Ouvrir l’éditeur à chaque envoi d’image',
  'editor-send-as-is': 'Envoyer sans modifier',
  'editor-text-fit': 'Ajuster la zone au texte',
  'editor-text-valign': 'Alignement vertical',
  'editor-text-valign-top': 'En haut',
  'editor-text-valign-middle': 'Au milieu',
  'editor-text-valign-bottom': 'En bas',
  'editor-canvas': 'Image en cours de retouche',
  'editor-keys-hint':
    'Flèches : déplacer le calque ou la sélection du recadrage, Maj pour 10 px, Alt pour redimensionner. Suppr : supprimer le calque. Ctrl+Z : annuler.',
  'editor-tool-adjust': 'Réglages',
  'editor-adjust-grayscale': 'Noir et blanc',
  'editor-adjust-brightness': 'Luminosité',
  'editor-adjust-contrast': 'Contraste',
  'editor-adjust-reset': 'Réinitialiser les réglages',
  'editor-shadow-target': 'Ombre de…',
  'editor-tool-shadow': 'Ombre',
  'editor-shadow-add': 'Ajouter une ombre',
  'editor-shadow-remove': 'Supprimer l’ombre',
  'editor-shadow-color': 'Couleur de l’ombre',
  'editor-shadow-offsetX': 'Décalage horizontal (px)',
  'editor-shadow-offsetY': 'Décalage vertical (px)',
  'editor-shadow-blur': 'Flou (px)',
  'editor-shadow-blur-short': 'Flou',
  'editor-tool-background': 'Fond',
  'editor-background-none': 'Sans fond',
  'editor-background-hint':
    'Remplit ce qui est transparent : coins arrondis, angles vides, zone ajoutée au recadrage, image PNG.',
  'editor-saved-as-png': 'Enregistré en PNG pour garder la transparence',
  'editor-angle-base': 'Rotation de l’image',
  'editor-angle-layer': 'Rotation du calque',
  'editor-angle-reset': 'Remettre à 0°',
  'editor-tool-corners': 'Coins',
  'editor-corners-base': 'Image de base',
  'editor-corners-radius': 'Rayon (px)',
  'editor-corners-link': 'Même rayon pour les quatre coins',
  'editor-corner-topLeft': 'Coin haut gauche',
  'editor-corner-topRight': 'Coin haut droit',
  'editor-corner-bottomRight': 'Coin bas droit',
  'editor-corner-bottomLeft': 'Coin bas gauche',
  'editor-tool-shape': 'Forme',
  'editor-shape-rectangle': 'Rectangle',
  'editor-shape-ellipse': 'Ellipse',
  'editor-star-points': 'Branches',
  'editor-shape-arrow': 'Flèche',
  'editor-shape-star': 'Étoile',
  'editor-shape-color': 'Couleur de la forme',
  'editor-shape-hint':
    'Ajoutez une forme. Une fois ajoutée, cliquez dessus dans l’image pour la modifier.',
  'editor-tool-image': 'Image',
  'editor-image-from-file': 'Depuis l’ordinateur',
  'editor-image-from-gallery': 'Depuis la galerie',
  'editor-image-no-gallery':
    'La galerie n’est pas disponible pour votre compte',
  'editor-image-invalid':
    'Ce fichier n’est pas une image utilisable (JPG, PNG ou WebP).',
  'editor-image-layer': 'Image',
  'editor-gallery-title': 'Choisir une image de la galerie',
  'editor-gallery-mailing': 'Galerie de l’email',
  'editor-gallery-template': 'Galerie du template',
  'editor-gallery-loading': 'Chargement de la galerie…',
  'editor-gallery-empty': 'Aucune image dans cette galerie.',
  'editor-gallery-failed': 'La galerie n’a pas pu être chargée.',
  'editor-gallery-read-failed': 'Cette image n’a pas pu être lue.',
  'editor-layers': 'Calques',
  'editor-layer-hide': 'Masquer le calque',
  'editor-layer-show': 'Afficher le calque',
  'editor-layer-forward': 'Avancer d\u2019un plan',
  'editor-layer-backward': 'Reculer d\u2019un plan',
  'editor-layer-remove': 'Supprimer le calque',
  'editor-more-options': 'Plus d’options',
  'editor-stroke': 'Contour',
  'editor-stroke-color': 'Couleur du contour',
  'editor-stroke-width': 'Épaisseur du contour (0 : aucun)',
  'editor-text-line-height': 'Interligne',
  'editor-text-letter-spacing': 'Espacement',
  'editor-text-underline': 'Souligné',
  'editor-text-words-hint': 'Entrée : saut de ligne. Un clic ailleurs valide.',
  'editor-align-image': 'Aligner le calque sur l’image',
  'editor-align-selection': 'Aligner les calques entre eux',
  'editor-align-left': 'Aligner à gauche',
  'editor-align-center': 'Centrer horizontalement',
  'editor-align-right': 'Aligner à droite',
  'editor-align-top': 'Aligner en haut',
  'editor-align-middle': 'Centrer verticalement',
  'editor-align-bottom': 'Aligner en bas',
  'editor-distribute-horizontal':
    'Répartir horizontalement (3 calques ou plus)',
  'editor-distribute-vertical': 'Répartir verticalement (3 calques ou plus)',
  'editor-layer-lock': 'Verrouiller le calque',
  'editor-layer-unlock': 'Déverrouiller le calque',
  'editor-layer-name': 'Nom',
  'editor-layer-opacity': 'Opacité',
  'editor-layer-duplicate': 'Dupliquer',
  'editor-text-default': 'Votre texte',
  'editor-text-empty': '(texte vide)',
  'editor-text-add': 'Ajouter un texte',
  'editor-text-words': 'Texte',
  'editor-text-font': 'Police',
  'editor-font-group-sans': 'Sans empattement',
  'editor-font-group-serif': 'Avec empattement',
  'editor-font-group-handwriting': 'Manuscrites',
  'editor-font-group-display': 'Titrage',
  'editor-text-size': 'Taille',
  'editor-text-color': 'Couleur du texte',
  'editor-text-bold': 'Gras',
  'editor-text-italic': 'Italique',
  'editor-text-align': 'Alignement',
  'editor-text-align-left': 'Aligné à gauche',
  'editor-text-align-center': 'Centré',
  'editor-text-align-right': 'Aligné à droite',
  'editor-text-hint':
    'Ajoutez un texte, ou cliquez sur un texte de l’image pour le modifier.',
  'editor-tool-resize': 'Redimensionner',
  'editor-tool-crop': 'Recadrer',
  'editor-crop-ratio': 'Format',
  'editor-crop-custom-ratio': 'Format libre, par exemple 5:2',
  'editor-crop-portrait': 'Portrait',
  'editor-crop-portrait-unavailable':
    'Portrait ou paysage : choisissez un format 4:3, 3:2 ou 16:9',
  'editor-crop-apply': 'Appliquer',
  'editor-crop-cancel': 'Annuler',
  'editor-keep-ratio': 'Conserver les proportions',
  'editor-resize-enlarging':
    "Agrandir au-delà de la taille d'origine dégrade l'image",
  'editor-resize-capped': 'Taille limitée à 4 000 px sur le plus grand côté',
  'editor-discard-title': 'Abandonner les modifications ?',
  'editor-discard': 'Abandonner',
  'editor-keep': 'Continuer à modifier',
  'editor-background-color': 'Couleur de fond',
  'reset-editor': 'Réinitialiser',
  'input-width': 'Largeur',
  'input-height': 'Hauteur',
  'rotate-left': 'Tourner vers la gauche',
  'rotate-right': 'Tourner vers la droite',
  'vertical-mirror': 'Miroir vertical',
  'horizontal-mirror': 'Miroir horizontal',
  'error-server':
    "Une erreur s'est produite lors de l'appel de l'API du serveur",
  'editor-text-color': 'Couleur',
  'editor-text-size': 'Taille',
  'editor-text-font': 'Police',
  cancel: 'Annuler',
  upload: 'Enregistrer',
  // Reopening the editor on a stored image can only ever add one: the stored
  // name is the md5 of the content, so the original is never overwritten.
  // The button says so rather than leaving it unsaid.
  'upload-as-new-file': 'Enregistrer comme nouveau fichier',

  // Profile form esp
  'sender-name': "Nom de l'expéditeur",
  'sender-mail': "Adresse email de l'expéditeur",
  replyto: 'Adresse email de réponse',
  mailSubject: "Objet de l'email",
  templateSubject: 'Objet du template',
  name: 'Nom',
  mailName: "Nom de l'email",
  templateName: 'Nom du template',
  'export-to': 'Exporter vers',
  'exporting-in-progress': 'Export en cours, merci de patienter...',
  'search-folder': 'Rechercher un dossier...',
  'select-folder': 'Sélectionner un dossier',
  'search-delivery': 'Rechercher un livrable...',
  'search-delivery-template': 'Rechercher un modèle de livrable...',
  'select-delivery': 'Sélectionner un livrable',
  'select-delivery-template': 'Sélectionner un modèle de livrable',
  exporting: 'Exportation…',
  loading: 'Chargement',
  submit: 'Enregistrer',
  close: 'ANNULER',
  export: 'EXPORTER',
  'warning-esp-message':
    "Toute mise à jour remplacera l'email dans votre routeur",

  // profile form validation
  'mail-name-required': "Veuillez saisir un nom pour l'email",
  'template-name-required': 'Veuillez saisir un nom pour le template',
  'mail-subject-required': "Veuillez saisir l'objet de l'email",
  'template-subject-required': "Veuillez saisir l'objet du template",
  'mail-success-esp-send': 'Email exporté avec succès',
  'template-success-esp-send': 'Template exporté avec succès',
  'error-server-400':
    "Paramètres ESP invalides. Vérifiez si l'adresse email de l'expéditeur correspond à la clé API",
  'error-server-402': "Échec de l'exportation. L'ESP exige un paiement.",
  'error-server-409': "Nom d'email déjà utilisé",
  'error-server-500':
    "Une erreur s'est produite lors de l'appel de l'API du serveur :(",
  'supported-language': 'Langue',
  'target-table': 'Table cible',
  'encoding-type': "Type d'encodage",
  uploadError: "Une erreur s'est produite lors de l'upload.",
  saveError: "Une erreur s'est produite lors de la sauvegarde.",
  exportError: "Contactez le support avec l'identifiant : {logId}.",
  publishError: "Une erreur s'est produite lors de la publication.",
  getImageUrlError:
    "Une erreur s'est produite lors de la récupération de l'url des images.",

  entity: 'Entité',

  // Additional error messages from the handleError function
  'error-bad-sender-id-format':
    "Le format de l'identifiant de la campagne est invalide.",
  'error-invalid-campaign-combination':
    'La combinaison du code de campagne et du type de campagne est invalide.',
  'error-api-error':
    "Une erreur s'est produite lors de la communication avec l'API.",

  // test list
  'title-send-test-mails': 'Envoyer un email de test',
  'send-test-success': 'Email envoyé avec succès',
  'send-test-error': "Erreur lors de l'envoi de l'email :(",
  'placeholder-input-emails-test':
    'Exemple : premieremail@test.com;secondemail@test.com',
  'emails-test': 'Saisir un ou plusieurs emails',
  'emails-invalid':
    'Les adresses emails saisis sont invalides. Veuillez séparer les adresses emails par ";"',
  'placeholder-emails-groups': 'Sélectionnez une liste',
  'sending-test-mails': "Envoi de l'email de test…",
  'send-test-mails': 'Envoyer',

  // SaveBlockModal translations
  'title-save-block': 'Enregistrer le bloc',
  'title-edit-block': 'Modifier le bloc',
  'block-name': 'Nom du bloc',
  'block-category': 'Description du bloc',
  'block-modal-close': 'Fermer',
  'save-block': 'Enregistrer le bloc',
  'edit-block': 'Modifier le bloc',
  'placeholder-block-name': 'Entrez le nom du bloc',
  'placeholder-block-category': 'Entrez la description du bloc (optionnel)',
  'saving-block': 'Enregistrement en cours',
  'save-block-success': 'Bloc enregistré avec succès',
  'save-block-error': "Erreur lors de l'enregistrement du bloc",

  // PersonalizedBlocksListComponent translations
  'personalized-blocks-fetch-error':
    "Une erreur s'est produite lors de la récupération des blocs personnalisés.",
  'personalized-blocks-loading': 'Chargement des blocs personnalisés...',
  'personalized-blocks-empty':
    'Aucun bloc personnalisé disponible pour ce template.',
  'personalized-blocks-empty-search':
    'Aucun résultat trouvé pour votre recherche.',
  'personalized-blocks-search-placeholder': 'Rechercher...',

  // Content feed toolbar/toolbox tooltips (raw-string keys, same convention as "Comment block")
  'Content feed available for this block':
    'Flux de contenu disponible pour ce bloc',
  'Import from feed': 'Importer depuis le flux',

  // ContentFeedModal translations
  'content-feed-modal-title': 'Importer un flux',
  'content-feed-loading': 'Chargement des éléments du flux...',
  'content-feed-empty': 'Aucun élément trouvé dans ce flux.',
  'content-feed-fetch-error':
    "Une erreur s'est produite lors de la récupération des éléments du flux.",
  'content-feed-image-error':
    "Impossible de télécharger l'image — l'item a été ajouté sans image.",
  'content-feed-order-label': 'Ordre (glisser pour réorganiser)',
  'content-feed-cancel': 'Annuler',
  'content-feed-add-selection': 'Ajouter la sélection',
  'content-feed-adding': 'Ajout en cours...',
  'content-feed-success': 'Contenu importé depuis le flux.',
  'content-feed-max-selectable':
    "Ce bloc a __count__ colonne(s) — sélectionnez jusqu'à __count__ élément(s).",

  // DeleteBlockModal translations
  'title-delete-block': 'Supprimer le bloc',
  'confirm-delete-block':
    'Êtes-vous sûr de vouloir supprimer le bloc personnalisé :',
  'deleting-block': 'Suppression du bloc en cours...',
  'delete-block': 'Supprimer',
  'delete-block-success': 'Bloc supprimé avec succès',
  'delete-block-error': 'Erreur lors de la suppression du bloc',

  //Adobe Connector Modal
  'delivery-error':
    "Une erreur est survenue lors du chargement des livrables. Contactez le support avec l'identifiant : {logId}.",
  'folder-error':
    "Une erreur est survenue lors du chargement des dossiers. Contactez le support avec l'identifiant : {logId}.",
  'snackbar-error': "Une erreur s'est produite. Veuillez réessayer.",

  // Block toolbar
  'Save block to library': 'Enregistrer dans la bibliothèque de blocs',
  'Translate block': 'Traduire le bloc',

  // Comments
  'Comment block': 'Commenter ce bloc',
  'comments-title': 'Commentaires',
  'comments-toggle': 'Afficher les commentaires',
  'comments-loading': 'Chargement des commentaires...',
  'comments-empty': 'Aucun commentaire',
  'comments-load-error': 'Erreur lors du chargement des commentaires',
  'comments-count': '{count} non résolu(s)',
  'comments-count-label': 'en attente',
  'comments-all-resolved': 'Tous résolus',
  'comments-date-now': "À l'instant",
  'comments-date-days-suffix': 'j',
  'comments-date-month-0': 'jan.',
  'comments-date-month-1': 'fév.',
  'comments-date-month-2': 'mars',
  'comments-date-month-3': 'avr.',
  'comments-date-month-4': 'mai',
  'comments-date-month-5': 'juin',
  'comments-date-month-6': 'juil.',
  'comments-date-month-7': 'août',
  'comments-date-month-8': 'sept.',
  'comments-date-month-9': 'oct.',
  'comments-date-month-10': 'nov.',
  'comments-date-month-11': 'déc.',
  'comments-go-to-block': 'Aller au bloc',
  'comments-block-not-found': 'Bloc introuvable',
  'comments-filter-block': 'Bloc actuel',
  'comments-filter-all': 'Tous',
  'comments-no-block-selected': 'Aucun bloc',
  'comments-context-block': 'Commentaire sur',
  'comments-context-global': 'Commentaire global',
  'comments-context-clear': 'Passer en commentaire global',
  'comments-show-all': 'Tout afficher',
  'comments-placeholder': 'Écrire un commentaire...',
  'comments-add': 'Ajouter',
  'comments-save': 'Enregistrer',
  'comments-cancel': 'Annuler',
  'comments-edit': 'Modifier',
  'comments-delete': 'Supprimer',
  'comments-reply': 'Répondre',
  'comments-resolve': 'Résoudre',
  'comments-resolved-badge': 'Résolu',
  'comments-replying-to': 'Réponse à {name}',
  'comments-replying-to-prefix': 'Réponse à',
  'comments-text-required': 'Le texte du commentaire est requis',
  'comments-created': 'Commentaire ajouté',
  'comments-updated': 'Commentaire modifié',
  'comments-deleted': 'Commentaire supprimé',
  'comments-resolved': 'Commentaire résolu',
  'comments-unresolve': 'Rouvrir',
  'comments-unresolved': 'Commentaire rouvert',
  'comments-unresolve-error': 'Erreur lors de la réouverture',
  'comments-create-error': "Erreur lors de l'ajout du commentaire",
  'comments-update-error': 'Erreur lors de la modification',
  'comments-delete-error': 'Erreur lors de la suppression',
  'comments-resolve-error': 'Erreur lors de la résolution',
  'comments-delete-confirm': 'Voulez-vous vraiment supprimer ce commentaire ?',
  'comments-category-general': 'Général',
  'comments-category-design': 'Design',
  'comments-category-content': 'Contenu',
  'comments-severity-info': 'Info',
  'comments-severity-important': 'Important',
  'comments-severity-blocking': 'Bloquant',
  'comments-block-deleted': 'Bloc supprimé',
  'comments-mention-placeholder': 'Tapez @ pour mentionner',
  'comments-no-block': "Ce commentaire n'est pas lié à un bloc",
  'comments-decision-approve': 'Approuver',
  'comments-decision-approve-default-text': 'Je valide cet email',
  'comments-decision-approved': 'Approuvé',
  'comments-decision-changes-requested': 'Changements demandés',
  'toolbox-readonly-all':
    "Vous n'avez pas le droit de modifier cet email. Vous pouvez le commenter et le tester.",
  'toolbox-readonly-structure':
    "Vous n'avez pas le droit de modifier la structure de cet email",
  'toolbox-readonly-content':
    "Vous n'avez pas le droit de modifier le contenu de cet email",
  'toolbox-readonly-style':
    "Vous n'avez pas le droit de modifier le style de cet email",
  'toolbox-rights-loading': 'Chargement de vos droits…',
  'toolbox-rights-unavailable':
    "Vos droits n'ont pas pu être chargés. Rechargez la page pour modifier cet email.",
  'save-message-success-metadata-error':
    "L'email a été sauvegardé, mais les paramètres de l'email n'ont pas pu être enregistrés : __reason__",
  // email metadata section of the Content tab
  'email-metadata-title': "Paramètres de l'email",
  'email-metadata-subject': "Objet de l'email",
  'email-metadata-subject-placeholder':
    'Ex. : Découvrez nos nouveautés de la rentrée',
  'email-metadata-planned-date': "Date d'envoi prévue",
  'email-metadata-typology': 'Typologie',
  'email-metadata-typology-none': 'Aucune',
  'email-metadata-typology-empty':
    'Aucune typologie active pour votre entreprise. Elles se configurent dans Paramètres → Général → Typologies.',
  'email-metadata-error': "L'enregistrement des métadonnées a échoué",
  'email-metadata-error-disabled':
    'Les métadonnées ne sont pas activées pour cette entreprise',
  'email-metadata-error-typology': "Cette typologie n'est plus disponible",
  'email-metadata-typology-missing': 'Typologie désactivée',
  'email-metadata-trigger': 'Déclenchement',
  'email-metadata-trigger-none': 'Aucun',
  'email-metadata-trigger-adhoc': 'Ad hoc',
  'email-metadata-trigger-automated': 'Automatisé',
  // Affichées sous le champ pour la valeur sélectionnée, et en infobulle sur les
  // options. Des phrases complètes : elles ne suivent plus un libellé.
  'email-metadata-trigger-adhoc-description':
    "Un envoi décidé par l'équipe, pour cette fois.",
  'email-metadata-trigger-automated-description':
    'Un envoi décidé par une règle, à chaque fois.',
  'email-metadata-error-no-company':
    "Cet email n'est rattaché à aucune entreprise : la typologie ne peut pas être enregistrée",
  'email-metadata-error-invalid': 'Une des valeurs saisies a été refusée',
  // HTML code block
  'html-code-block-name': 'Code HTML',
  'html-code-block-empty': 'Bloc Code HTML — cliquez pour éditer',
  'widget-code-edit': 'Éditer le code HTML',
  'html-code-modal-title': 'Code HTML',
  'html-code-modal-apply': 'Appliquer',
  'html-code-modal-cancel': 'Annuler',
  'html-code-modal-close': 'Fermer',
  'html-code-placeholder':
    'Collez ici votre code HTML. Fournissez une table complète : largeur, responsive et dark mode sont sous votre responsabilité.',
  'html-code-too-large':
    "Le code HTML dépasse la limite de __max__ caractères. Réduisez-le avant d'appliquer.",
  'widget-code-edit-css': "Éditer le CSS de l'email",
  'widget-code-view-css': "Voir le CSS de l'email",
  'widget-code-css-hint':
    "Ajouté dans le <head> de l'email exporté. Partagé par tous les blocs de cette création. À l'export, les styles du template passent en ligne et l'emportent sur ce CSS, sauf !important.",
  // Block builder
  'block-builder-select-element': 'Sélectionnez un élément pour le régler.',
  'block-builder-choose-image': 'Choisir une image',
  'block-builder-change-image': "Changer l'image",
  'block-builder-replaces-markup':
    "Ce bloc contient déjà du code HTML qui n'a pas été composé ici. Si vous validez, il sera remplacé par votre composition.",
  'block-builder-block-name': 'Bloc composé',
  'block-builder-block-empty': 'Bloc composé — double-cliquez pour composer',
  'widget-block-builder-compose': 'Composer un bloc',
  'block-builder-tool-compose': 'Composer le bloc',
  'widget-block-builder-disabled':
    "Le block builder n'est plus activé sur ce template : ce bloc est conservé tel quel, mais ne peut plus être modifié.",
  'block-builder-modal-title': 'Composer un bloc',
  'block-builder-add': 'Ajouter',
  'block-builder-drop-here':
    'Glissez un élément ici ou cliquez-en un dans la palette',
  'block-builder-starter-text': 'Saisissez votre texte…',
  'block-builder-starter-button': 'Votre bouton',
  'block-builder-elements': 'Éléments',
  'block-builder-empty': 'Aucun élément. Ajoutez-en un pour commencer.',
  'block-builder-desktop': 'Bureau',
  'block-builder-mobile': 'Mobile',
  'block-builder-element-text': 'Texte',
  'block-builder-element-image': 'Image',
  'block-builder-element-button': 'Bouton',
  'block-builder-element-divider': 'Séparateur',
  'block-builder-element-spacer': 'Espaceur',
  'block-builder-field-text': 'Texte',
  'block-builder-field-align': 'Alignement',
  'block-builder-field-font-size': 'Taille',
  'block-builder-field-line-height': 'Interligne',
  'block-builder-field-color': 'Couleur',
  'block-builder-field-image': 'Image',
  'block-builder-field-alt': 'Texte alternatif',
  'block-builder-field-link-optional': 'Lien (optionnel)',
  'block-builder-field-width': 'Largeur',
  'block-builder-field-label': 'Libellé',
  'block-builder-field-link': 'Lien',
  'block-builder-field-background': 'Fond',
  'block-builder-field-text-color': 'Texte',
  'block-builder-field-radius': 'Arrondi',
  'block-builder-field-thickness': 'Épaisseur',
  'block-builder-field-height': 'Hauteur',
  'block-builder-align-left': 'Gauche',
  'block-builder-align-center': 'Centre',
  'block-builder-align-right': 'Droite',
  'block-builder-preview-title': 'Aperçu',
  'block-builder-move-up': 'Monter',
  'block-builder-move-down': 'Descendre',
  'block-builder-remove': 'Supprimer',
  'block-builder-preview-hint':
    'Cliquez sur un élément pour le régler, faites-le glisser pour le déplacer. Aperçu indicatif — rendu navigateur, pas rendu client mail.',
  'block-builder-rebuilds-markup':
    "Ce bloc a été construit par une version précédente du générateur. L'appliquer le reconstruira avec la version actuelle : son rendu peut légèrement changer.",
  'block-builder-discard-confirm':
    'Fermer sans appliquer ? Vos modifications de cette composition seront perdues.',
  'block-builder-too-large':
    "Cette composition est trop volumineuse pour être enregistrée. Retirez des éléments ou raccourcissez les textes avant d'appliquer.",
  'widget-code-disabled':
    "Le bloc Code HTML n'est plus activé sur ce template : ce bloc est conservé tel quel, mais ne peut plus être modifié.",
  'save-message-html-code-disabled':
    "Enregistrement refusé : le bloc Code HTML n'est pas activé sur ce template.",
  'save-message-block-builder-disabled':
    "Enregistrement refusé : le block builder n'est pas activé sur ce template.",
  'save-message-html-code-too-large':
    'Enregistrement refusé : un bloc Code HTML dépasse la taille maximale.',
  'save-message-block-builder-too-large':
    'Enregistrement refusé : un bloc composé dépasse la taille maximale.',
  'save-message-block-builder-state-unreadable':
    "Enregistrement refusé : un bloc composé n'est plus lisible. Supprimez-le, ou recomposez-le, puis enregistrez à nouveau.",
  'save-message-synthetic-content-too-large':
    'Enregistrement refusé : ensemble, les blocs Code HTML et les blocs composés de cet email dépassent la taille maximale. Supprimez-en quelques-uns.',
  'save-message-preview-too-large':
    "Enregistrement refusé : l'email est trop volumineux.",
  // Head CSS — a stylesheet for the whole email, gated by the same flag
  'head-css-section-title': 'CSS personnalisé',
  'head-css-section-hint':
    "Ajouté dans le <head> de l'email exporté. Utile pour rendre responsive le code collé dans un bloc Code HTML. À l'export, les styles du template passent en ligne et l'emportent sur ce CSS, sauf !important.",
  'head-css-section-button': 'Éditer le CSS',
  'head-css-not-exported-hint':
    "Non exporté pour l'instant : ce CSS n'est ajouté à l'email que tant qu'il contient un bloc Code HTML.",
  'head-css-view-button': 'Voir le CSS',
  'head-css-read-only-hint':
    'Ce template ne permet plus de modifier le CSS personnalisé. Il est conservé tel quel et toujours exporté avec les blocs Code HTML ; il peut seulement être supprimé.',
  'head-css-delete': 'Supprimer le CSS',
  'head-css-delete-confirm':
    'Supprimer le CSS personnalisé de cet email ? Ce template ne permet plus de le réécrire.',
  'head-css-modal-title': "CSS personnalisé (<head> de l'email)",
  'head-css-placeholder':
    "Écrivez ici votre CSS. Il sera ajouté dans le <head> de l'email exporté, tel quel, sans être appliqué aux blocs du template.",
  'head-css-too-large':
    "Le CSS dépasse la limite de __max__ caractères. Réduisez-le avant d'appliquer.",
  'save-message-head-css-disabled':
    "Enregistrement refusé : le CSS personnalisé n'est pas activé sur ce template.",
  'save-message-head-css-too-large':
    'Enregistrement refusé : le CSS personnalisé dépasse la taille maximale.',
};
