'use strict';

module.exports = {
  // edit title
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
  'gallery-mailing': 'Dans cet email',
  'gallery-mailing-loading': "Chargement de la galerie de l'email…",
  'gallery-mailing-empty': "La galerie de l'email est vide",
  'gallery-template': 'Galerie du template',
  'gallery-template-loading': 'Chargement de la galerie du template…',
  'gallery-template-empty': 'La galerie du template est vide',
  'gallery-remove-image': 'Retirer __label__',
  // The no-break spaces inside the French quotation marks are escaped:
  // invisible in the file, they get replaced by an ordinary space at the
  // first copy-paste.
  'gallery-remove-image-confirm':
    'Retirer «\u00a0__label__\u00a0» de la galerie ?\n\n' +
    "L'image disparaît de la liste. Les emails qui l'utilisent déjà ne sont pas modifiés.",
  'gallery-request-unconfirmed':
    "Le serveur n'a pas répondu à temps : la modification a peut-être été faite, ou non. La galerie se recharge pour montrer son état réel.",
  'gallery-remove-image-forbidden':
    "Vous n'avez pas le droit de retirer les images de cette galerie",
  'gallery-remove-image-success': "L'image a bien été retirée de la galerie",
  'gallery-remove-image-fail': "Une erreur est survenue en retirant l'image :(",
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
  'editor-file-name': 'Nom du fichier',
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
  cancel: 'Annuler',
  upload: 'Enregistrer',
  // Reopening the editor on a stored image can only ever add one: the stored
  // name is the md5 of the content, so the original is never overwritten.
  // The button says so rather than leaving it unsaid.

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
  'send-test-error': "Erreur lors de l'envoi de l'email :(",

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
    "Une erreur s'est produite lors de la récupération des blocs enregistrés.",
  'personalized-blocks-loading': 'Chargement des blocs enregistrés…',
  'personalized-blocks-empty': 'Aucun bloc enregistré pour ce template.',
  'personalized-blocks-empty-search':
    'Aucun résultat trouvé pour votre recherche.',
  'personalized-blocks-search-placeholder': 'Rechercher un bloc…',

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
    'Êtes-vous sûr de vouloir supprimer le bloc enregistré :',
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
  'Save block to library': 'Enregistrer ce bloc',
  'Translate block': 'Traduire le bloc',

  // Image toolbar (tmpl/img-wysiwyg.tmpl.html)
  'Remove Image': "Retirer l'image",
  'Edit image': "Modifier l'image",

  // Comments
  'Comment block': 'Commenter ce bloc',
  'block-tool-comment': 'Commenter',
  'panel-rail-label': 'Panneaux',
  // The left bar (js/ext/left-bar.js) and the left of the top bar.
  'Back to mailings list': 'Retour à la liste des emails',
  'topbar-rename': "Renommer l'email",
  'left-bar-label': "Outils de l'email",
  'left-bar-blocks': 'Blocs',
  'left-bar-images': 'Images',
  'left-bar-settings': 'Réglages',
  'left-bar-template-blocks': 'Blocs du template',
  'left-bar-saved-blocks': 'Enregistrés',
  'left-bar-content': 'Contenu',
  'left-bar-styles': 'Styles',
  'left-bar-block-search': 'Rechercher un bloc…',
  'left-bar-block-search-empty': 'Aucun bloc ne correspond à cette recherche.',
  'left-bar-add-block': 'Ajouter __label__',
  'left-bar-edit-block': 'Modifier __label__',
  'left-bar-delete-block': 'Supprimer __label__',
  'topbar-export': 'Exporter',
  'topbar-preview-label': 'Aperçu',
  'topbar-save-readonly':
    'Lecture seule : vous ne pouvez pas modifier cet email.',
  'panel-rail-unresolved-one': '1 commentaire non résolu',
  'panel-rail-unresolved': '__count__ commentaires non résolus',
  'panel-rail-blocking-one': '__count__ point(s) à corriger, dont 1 bloquant',
  'panel-rail-blocking':
    '__count__ point(s) à corriger, dont __blocking__ bloquants',
  'panel-rail-ready': 'Prêt à partir',
  'panel-rail-not-run-one': '1 contrôle non exécuté',
  'panel-rail-not-run': '__count__ contrôles non exécutés',
  'panel-rail-stale': "résultats d'avant vos dernières modifications",
  'comments-title': 'Commentaires',
  'comments-loading': 'Chargement des commentaires...',
  'comments-empty': 'Aucun commentaire',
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
  'comments-no-block-selected': 'Aucun bloc',
  'comments-context-block': 'Commentaire sur',
  'comments-context-clear': 'Passer en commentaire global',
  'comments-show-all': 'Tout afficher',
  'comments-placeholder': 'Écrire un commentaire...',
  'comments-add': 'Ajouter',
  'comments-save': 'Enregistrer',
  'comments-cancel': 'Annuler',
  'comments-edit': 'Modifier',
  'confirm-dialog-confirm': 'Confirmer',
  'confirm-dialog-cancel': 'Annuler',
  'confirm-dialog-delete': 'Supprimer',
  'confirm-dialog-remove': 'Retirer',
  'confirm-dialog-discard': 'Abandonner',
  'confirm-dialog-reload': 'Recharger',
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
  'comments-anonymous': 'Anonyme',
  'comments-whole-email': "Tout l'email",
  'comments-approval-lifted':
    "Approbation levée par le commentaire de __name__. L'email doit être approuvé à nouveau.",
  'comments-approval-held':
    'Approbation suspendue : un commentaire bloquant est ouvert.',
  'comments-withdraw-approval': "Retirer l'approbation",
  'comments-retry': 'Réessayer',
  'comments-empty-block': 'Aucun commentaire sur ce bloc.',
  'comments-select-invite': 'Sélectionnez un bloc',
  'comments-resolved-count-one': '1 commentaire résolu',
  'comments-resolved-count': '__count__ commentaires résolus',
  'comments-approved-the-email': "a approuvé l'email",
  'comments-details': 'Détails du commentaire résolu de __name__',
  'comments-load-failed': 'Impossible de charger les commentaires',
  'comments-stale': 'Les commentaires ne se mettent plus à jour.',
  'comments-target': 'Sur',
  'comments-type': 'Type',
  'comments-priority': 'Priorité',
  'comments-approve-email': "Approuver l'email",
  'comments-mention-list': 'Personnes à mentionner',
  'comments-mention-count-one': '1 personne à mentionner',
  'comments-mention-count': '__count__ personnes à mentionner',
  'comments-approved-badge': 'Validé',
  'comments-withdraw-confirm': "Retirer l'approbation de cet email ?",
  'comments-withdrawn': 'Approbation retirée',
  // The place of a block in its name, « Content · bloc 3 », in the three
  // right panels (ext/comments/comments-blocks.js).
  'comments-block-place': 'bloc __place__',
  'comments-new-one': '1 nouveau commentaire · Afficher',
  'comments-new': '__count__ nouveaux commentaires · Afficher',
  'comments-rail-marker-one': '1 commentaire non résolu sur le bloc __block__',
  'comments-rail-marker':
    '__count__ commentaires non résolus sur le bloc __block__',
  'comments-decision-approve': 'Approuver',
  'comments-decision-approve-default-text': 'Bon pour envoi',
  'comments-approve-blocked':
    "Un commentaire bloquant est ouvert. Il doit être résolu avant d'approuver l'email.",
  'comments-approve-forbidden':
    "Vous n'avez pas le droit d'approuver cet email.",
  'comments-approval-edit-forbidden':
    "Vous n'avez plus le droit d'approuver : cette approbation ne peut plus être modifiée.",
  'comments-approval-no-reply': 'Une approbation ne reçoit pas de réponse.',
  'comments-approval-posted': "Vous avez approuvé l'email",
  'comments-decision-approved': 'Validé',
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
  'saved-block-origin-composed-tooltip': "S'ouvre dans le Block Builder",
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
  'block-builder-rows': 'Lignes',
  'block-builder-row-label': 'Ligne __n__ · __count__ colonnes — __first__',
  'block-builder-row-label-one': 'Ligne __n__ · 1 colonne — __first__',
  'block-builder-row-label-empty': 'Ligne __n__ · __count__ colonnes — vide',
  'block-builder-row-label-empty-one': 'Ligne __n__ · 1 colonne — vide',
  'block-builder-column-width': 'Largeur de la colonne __n__',
  'block-builder-row-layout': 'Largeurs et gouttières (bureau), en px',
  'block-builder-column-label': 'Colonne __n__',
  'block-builder-gutter-label': 'Gouttière __n__',
  'block-builder-gutter-width': 'Largeur de la gouttière __n__',
  'block-builder-stack-spacing': 'Espacement empilé (mobile)',
  'block-builder-elements-folded':
    '__count__ éléments déplacés dans la colonne __column__.',
  'block-builder-elements-folded-one':
    '1 élément déplacé dans la colonne __column__.',
  'block-builder-move-row-up': 'Monter la ligne',
  'block-builder-move-row-down': 'Descendre la ligne',
  'block-builder-duplicate-row': 'Dupliquer la ligne',
  'block-builder-delete-row': 'Supprimer la ligne',
  'block-builder-element-blank': 'vide',
  'block-builder-blank-elements':
    '__count__ éléments vides — sans texte, sans image ou sans libellé — ne seront pas envoyés.',
  'block-builder-blank-elements-one':
    'Un élément vide — sans texte, sans image ou sans libellé — ne sera pas envoyé.',
  'block-builder-row-more': '+__count__',
  'block-builder-row-title': 'Ligne __n__',
  'block-builder-row-settings': 'Régler la ligne',
  'block-builder-add-into': 'Ajouter dans',
  'block-builder-add-row': 'Ajouter une ligne',
  'block-builder-row-limit': 'Un bloc compte au plus __max__ lignes.',
  'block-builder-row-limit-reached': '__max__ lignes au maximum',
  'block-builder-too-many-rows':
    "Cette composition dépasse __max__ lignes et ne pourrait pas être relue. Supprimez des lignes avant d'appliquer.",
  'block-builder-structure': 'Structure de la ligne',
  'block-builder-structure-full': 'Une colonne',
  'block-builder-structure-halves': 'Deux colonnes égales',
  'block-builder-structure-two-thirds-left':
    'Deux tiers à gauche, un tiers à droite',
  'block-builder-structure-two-thirds-right':
    'Un tiers à gauche, deux tiers à droite',
  'block-builder-structure-thirds': 'Trois colonnes égales',
  'block-builder-structure-quarters': 'Quatre colonnes égales',
  'block-builder-elements': 'Éléments',
  'block-builder-elements-column': 'Ligne __row__ · Colonne __column__',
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
  'save-message-block-builder-not-permitted':
    'Enregistrement refusé : votre rôle ne permet pas de composer un bloc ni de modifier un bloc composé. Annulez la modification de ce bloc ou demandez à un administrateur de changer votre rôle.',
  'save-message-block-builder-stale':
    "Enregistrement refusé : un bloc composé a été modifié depuis l'ouverture de cet email. Recharger l'email ? Vos modifications non enregistrées seront perdues.",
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
  // Quality control (ext/quality)
  'Quality control': 'Contrôle qualité',
  // Prefixed: this dictionary is merged with Mosaico's, where a bare
  // "Error" or "Copy" would collide.
  'quality-action-cancel': 'Annuler',
  'quality-action-close': 'Fermer',
  'quality-action-ignore': 'Ignorer',
  'quality-ignore-locked':
    "Vous n'avez pas le droit d'ignorer un résultat sur cet email",
  'quality-action-undo': 'Annuler',
  // The editor's own undo button (undomanager/undomain.js).
  Undo: 'Annuler',
  'quality-severity-error': 'Erreur',
  'quality-severity-warning': 'Avertissement',
  'quality-severity-info': 'Info',
  'quality-severity-not-run': 'Non exécuté',
  'quality-severity-passed': 'Contrôle réussi',
  'quality-group-errors': 'Erreurs',
  'quality-group-warnings': 'Avertissements',
  'quality-group-infos': 'Infos',
  'quality-group-not-run': 'Non exécutés',
  'quality-group-passed': 'Réussis',
  'quality-group-ignored': 'Ignorés',
  'quality-category-technical': 'Technique',
  'quality-category-content': 'Contenu',
  'quality-category-accessibility': 'Accessibilité',
  'quality-category-copy': 'Rédaction',
  'quality-category-performance': 'Performance',
  'quality-run': 'Lancer le contrôle',
  'quality-run-stop': 'Arrêter le contrôle',
  'quality-send-a-test': 'Envoyer un test',
  'quality-ready-to-run': '__count__ contrôles prêts à être lancés',
  'quality-ready-to-run-one': '1 contrôle prêt à être lancé',
  'quality-ready-to-run-text':
    'Liens, images, poids, accessibilité, rédaction et code. Les liens et les images sont vérifiés en ligne.',
  'quality-not-ready': 'Pas prêt : __count__ points à corriger',
  'quality-blocking-text-one':
    "Tant que le bloquant reste, l'email ne peut être ni téléchargé ni envoyé à l'ESP.",
  'quality-blocking-text':
    "Tant que les bloquants restent, l'email ne peut être ni téléchargé ni envoyé à l'ESP.",
  'quality-not-ready-text':
    "Rien n'empêche de télécharger l'email ni d'envoyer un test.",
  'quality-not-run-title': "Un contrôle n'a pas pu s'exécuter",
  'quality-not-run-text': "Relancez le contrôle pour juger tout l'email.",
  'quality-not-ready-one': 'Pas prêt : 1 point à corriger',
  'quality-blocking-suffix-one': ', dont 1 bloquant',
  'quality-blocking-suffix': ', dont __count__ bloquants',
  'quality-recipients': 'Destinataires',
  'quality-recipients-placeholder': 'Adresse ou liste…',
  'quality-recipient-remove': 'Retirer __name__',
  'quality-test-sent': 'Test envoyé à __count__ destinataires à __when__.',
  'quality-send-test': 'Envoyer le test',
  'sending-test-mails': "Envoi de l'email de test…",
  'quality-send-again': 'Envoyer à nouveau',
  'quality-share-definitive':
    'Désactiver un lien est définitif : il ne fonctionnera plus.',
  'quality-recipients-help':
    "Tapez une adresse puis Entrée, ou le nom d'une liste enregistrée.",
  'quality-test-sent-one': 'Test envoyé à 1 destinataire à __when__.',
  'quality-recipient-remove-list': 'Retirer la liste __name__',
  'quality-recipients-invalid': "« __value__ » n'est pas une adresse email.",
  'quality-recipients-count-one': '1 destinataire.',
  'quality-recipients-count': '__count__ destinataires.',
  'quality-share-definitive-short': 'Définitif, le lien ne fonctionnera plus.',
  'quality-share-revoked': 'Lien désactivé.',
  'quality-test-sent-subject': 'Objet : « __subject__ ».',
  'quality-test-failed-one':
    "1 adresse n'a pas pu recevoir le test : __list__.",
  'quality-test-failed':
    "__count__ adresses n'ont pas pu recevoir le test : __list__.",
  'quality-recipients-list-replaced':
    'Liste __previous__ remplacée par __name__.',
  'Add comment': 'Ajouter un commentaire',
  'quality-ready-title': 'Prêt à partir',
  'quality-stale-ready-title': 'Rien à corriger au dernier contrôle',
  'quality-ready-text-one':
    '1 contrôle exécuté à __when__. Aucune erreur ni avertissement.',
  'quality-ready-text':
    '__count__ contrôles exécutés à __when__. Aucune erreur ni avertissement.',
  'quality-ready-infos-one': '1 info à consulter si vous le souhaitez.',
  'quality-ready-infos': '__count__ infos à consulter si vous le souhaitez.',
  'send-test-banner-issues-one':
    "L'email n'est pas encore prêt (1 point à corriger). Vous pouvez quand même envoyer un test.",
  'send-test-banner-issues':
    "L'email n'est pas encore prêt (__count__ points à corriger). Vous pouvez quand même envoyer un test.",
  'send-test-banner-one-blocking':
    "L'email n'est pas encore prêt (1 point bloquant à corriger). Vous pouvez quand même envoyer un test.",
  'send-test-banner-blocking-one':
    "L'email n'est pas encore prêt (__count__ points à corriger, dont 1 bloquant). Vous pouvez quand même envoyer un test.",
  'send-test-banner-blocking':
    "L'email n'est pas encore prêt (__count__ points à corriger, dont __blocking__ bloquants). Vous pouvez quand même envoyer un test.",
  'send-test-banner-not-run-one':
    "Un contrôle n'a pas pu s'exécuter. Vous pouvez quand même envoyer un test.",
  'send-test-banner-not-run':
    "__count__ contrôles n'ont pas pu s'exécuter. Vous pouvez quand même envoyer un test.",
  'send-test-banner-stale':
    "Ces résultats datent d'avant vos dernières modifications.",
  'send-test-banner-can-send': 'Vous pouvez quand même envoyer un test.',
  'send-test-banner-rerun': 'Relancer le contrôle',
  'send-test-banner-see-checks': 'Voir le contrôle',
  'send-test-banner-see-results': 'Voir les résultats',
  'quality-badge-stale': 'À relancer',
  '__count__ checks not run': '__count__ contrôle(s) non exécuté(s)',
  '__count__ ignored findings': '__count__ résultat(s) ignoré(s)',
  'The results date from before your last changes':
    "Les résultats datent d'avant vos dernières modifications",
  'This check was cancelled': 'Ce contrôle a été annulé',
  'Too many checks in a short time: try again in a few minutes':
    'Trop de contrôles en peu de temps : réessayez dans quelques minutes',
  'The links and images could not be checked':
    "Les liens et les images n'ont pas pu être vérifiés",
  'The block could not be shown': "Le bloc n'a pas pu être affiché",
  'Link not filled in: __label__': 'Lien non renseigné : __label__',
  'Clickable image has no link': 'Image cliquable sans lien',
  'Image not replaced': 'Image non remplacée',
  'Template sample image not replaced':
    "Image d'exemple du template non remplacée",
  'Missing Outlook background image': 'Image de fond Outlook manquante',
  'Missing mobile background image': 'Image de fond mobile manquante',
  'Exported HTML weighs __size__ KB: keep it under __max__, Gmail clips emails over 102 KB once the ESP adds its tracking':
    "Le HTML exporté pèse __size__ Ko : restez sous __max__, Gmail coupe les emails de plus de 102 Ko une fois le tracking de l'ESP ajouté",
  'Exported HTML weighs __size__ KB, over the limit of __max__ set for your emails. Gmail will also clip it, as it does every email over 102 KB: the footer and the open tracking pixel will be hidden behind "Message clipped"':
    'Le HTML exporté pèse __size__ Ko, au-delà de la limite de __max__ fixée pour vos emails. Gmail le coupera aussi, comme tout email de plus de 102 Ko : le pied de page et le pixel de suivi des ouvertures seront masqués derrière « Message tronqué »',
  'Exported HTML weighs __size__ KB: Gmail will clip this email, as it does every email over 102 KB; the footer and the open tracking pixel will be hidden behind "Message clipped"':
    'Le HTML exporté pèse __size__ Ko : Gmail coupera cet email, comme tout email de plus de 102 Ko ; le pied de page et le pixel de suivi des ouvertures seront masqués derrière « Message tronqué »',
  'Required tracking parameters missing: __keys__': 'Manquants : __keys__',
  'Test email': "Tester l'email",
  'quality-panel-title': "Tester l'email",
  'Run quality checks': 'Lancer le contrôle qualité',
  Blocking: 'Bloquant',
  'This email cannot leave yet': 'Cet email ne peut pas encore partir',
  'Your company made these checks blocking: fix them before downloading or sending the email.':
    "Votre entreprise a rendu ces contrôles bloquants : corrigez-les avant de télécharger ou d'envoyer l'email.",
  'See in the quality control': 'Voir dans le contrôle qualité',
  'The export goes on once they are checked, within about __seconds__ seconds.':
    "L'export continue dès qu'ils sont vérifiés, d'ici __seconds__ secondes environ.",
  'The links and images could not be checked: check them yourself before the email leaves.':
    "Les liens et les images n'ont pas pu être vérifiés : vérifiez-les vous-même avant que l'email parte.",
  'quality-gate-too-frequent':
    'Trop de vérifications en peu de temps : réessayez dans quelques minutes.',
  'The quality checks of this email are still running: wait for them to finish':
    "Le contrôle qualité de cet email est en cours : attendez qu'il se termine",
  '__count__ checks turned off by your company or this template':
    '__count__ contrôle(s) désactivé(s) par votre entreprise ou ce template',
  'Running checks…': 'Contrôle en cours…',
  'Running…': 'En cours…',
  'Re-run': 'Relancer',
  '__count__ errors': '__count__ erreur(s)',
  '__count__ warnings': '__count__ avertissement(s)',
  '__count__ infos': '__count__ info(s)',
  '__count__ checks passed': '__count__ contrôle(s) réussi(s)',
  '__count__ issues': '__count__ point(s) à corriger',
  '__count__ issues to fix: open the quality control':
    '__count__ point(s) à corriger : ouvrez le contrôle qualité',
  'Go to block': 'Aller au bloc',
  'This check could not run': "Ce contrôle n'a pas pu s'exécuter",
  'Required tracking parameters': 'Paramètres de tracking',
  'All required tracking parameters are filled in':
    'Tous les paramètres de tracking obligatoires sont renseignés',
  'quality-title-links': 'Liens',
  'Every link has a destination': 'Tous les liens ont une destination',
  'Clickable images': 'Images cliquables',
  'Every clickable image has a link':
    'Toutes les images cliquables ont un lien',
  'quality-title-images': 'Images',
  'Every image has been replaced': 'Toutes les images ont été remplacées',
  'Background images': 'Images de fond',
  'Every background image turned on is set':
    'Toutes les images de fond activées sont renseignées',
  'Email weight': "Poids de l'email",
  'Exported HTML weighs __size__ KB, under the __max__ limit':
    'Le HTML exporté pèse __size__ Ko, sous la limite de __max__',
  'Link addresses': 'Adresses des liens',
  'Every link address is well formed':
    'Toutes les adresses de liens sont bien formées',
  'Link URL contains a space: __url__':
    "L'adresse du lien contient une espace : __url__",
  'Link URL misses http:// or https://: __url__':
    "Il manque http:// ou https:// à l'adresse du lien : __url__",
  'Link URL is not a full address: __url__':
    "L'adresse du lien est incomplète : __url__",
  'Link URL has an unknown protocol: __url__':
    "Le protocole de l'adresse du lien est inconnu : __url__",
  'Email link has no valid address: __url__':
    "Le lien email n'a pas d'adresse valide : __url__",
  'Phone link has no valid number: __url__':
    "Le lien téléphone n'a pas de numéro valide : __url__",
  'Addresses shown as link text': 'Adresses affichées en texte de lien',
  'No link shows an address as its text':
    "Aucun lien n'affiche une adresse comme texte",
  'Link text is an address (__label__): once the ESP rewrites links for tracking, it no longer matches its destination and can look like phishing':
    "Le texte du lien est une adresse (__label__) : une fois les liens réécrits par l'ESP pour le tracking, elle ne correspondra plus à la destination et pourra ressembler à du phishing",
  'Link domains': 'Domaines des liens',
  'No link points to a suspicious domain':
    'Aucun lien ne pointe vers un domaine suspect',
  'Link address hides an identity before its domain: __host__':
    "L'adresse du lien cache un identifiant avant le domaine : __host__",
  'Link points to an IP address instead of a domain: __host__':
    "Le lien pointe vers une adresse IP au lieu d'un domaine : __host__",
  'Link points to a test environment: __host__':
    'Le lien pointe vers un environnement de test : __host__',
  'Link points to an example domain: __host__':
    "Le lien pointe vers un domaine d'exemple : __host__",
  'Public URL shortener: __host__': "Raccourcisseur d'URL public : __host__",
  'Domain extension often used for spam: __host__':
    'Extension de domaine souvent utilisée pour le spam : __host__',
  'Internationalized domain, check it is the expected one: __host__':
    "Domaine internationalisé, vérifiez qu'il s'agit du bon : __host__",
  'Secure addresses': 'Adresses sécurisées',
  'Every link and image uses https':
    'Tous les liens et toutes les images utilisent https',
  'Link is not secure (http): __url__':
    "Le lien n'est pas sécurisé (http) : __url__",
  'Image is not secure (http) and may not load: __url__':
    "L'image n'est pas sécurisée (http) et risque de ne pas s'afficher : __url__",
  'Linked images': 'Images avec lien',
  'Every linked image has an alternative text':
    'Toutes les images avec lien ont un texte alternatif',
  'Linked image has no alternative text: screen readers announce a link with no name':
    "L'image avec lien n'a pas de texte alternatif : les lecteurs d'écran annoncent un lien sans nom",
  'Alternative texts': 'Textes alternatifs',
  'Alternative texts look like descriptions':
    'Les textes alternatifs ressemblent à des descriptions',
  'Alternative text is an address: __alt__':
    'Le texte alternatif est une adresse : __alt__',
  'Alternative text looks like a file name: __alt__':
    'Le texte alternatif ressemble à un nom de fichier : __alt__',
  'Alternative text is too long (__count__ characters): keep it to a short description':
    'Le texte alternatif est trop long (__count__ caractères) : limitez-le à une courte description',
  'Readable text': 'Texte lisible',
  'The email has text to read when images are blocked':
    "L'email reste lisible quand les images sont bloquées",
  'The email has almost no text besides its images (__count__ characters): with images blocked, nothing can be read':
    "L'email n'a presque pas de texte en dehors de ses images (__count__ caractères) : si les images sont bloquées, rien n'est lisible",
  'Image formats': "Formats d'image",
  'Every image uses a format email clients show':
    'Toutes les images utilisent un format affiché par les clients mail',
  'Images whose address has an extension use formats email clients show. __count__ image(s) without an extension not checked: the server reads them only while an image check (weight, total weight or dimensions) is on':
    "Les images dont l'adresse a une extension utilisent un format affiché par les clients mail. __count__ image(s) sans extension non vérifiée(s) : le serveur ne les lit que si un contrôle d'images (poids, poids total ou dimensions) est actif",
  'Image format not shown by every email client (__format__): prefer JPG, PNG or GIF':
    "Format d'image non affiché par tous les clients mail (__format__) : préférez JPG, PNG ou GIF",
  'quality-title-subject': 'Objet',
  'The subject is filled in and __count__ characters long':
    "L'objet est renseigné et fait __count__ caractères",
  'No subject': "Pas d'objet",
  'Subject too long (__count__ characters): inboxes cut it, keep it under __max__':
    'Objet trop long (__count__ caractères) : les boîtes de réception le coupent, restez sous __max__',
  'Long subject (__count__ characters): ideally under __max__, it may be cut on mobile':
    'Objet long (__count__ caractères) : idéalement sous __max__, il peut être coupé sur mobile',
  'Subject starts like a reply or a forward (__prefix__) without being one':
    "L'objet commence comme une réponse ou un transfert (__prefix__) sans en être un",
  'Subject mostly in capital letters':
    'Objet presque entièrement en majuscules',
  'Subject repeats punctuation (!!, ??, $$)':
    "L'objet répète de la ponctuation (!!, ??, $$)",
  'Subject has more than one emoji': "L'objet contient plus d'un emoji",
  'quality-title-preheader': 'Préheader',
  'The preheader is filled in and __count__ characters long':
    'Le préheader est renseigné et fait __count__ caractères',
  'No preheader: inboxes show the first words of the body instead':
    'Pas de préheader : les boîtes de réception affichent les premiers mots du corps à la place',
  'The preheader repeats the subject: inboxes show the same words twice':
    "Le préheader répète l'objet : les boîtes de réception affichent deux fois les mêmes mots",
  'Preheader too long (__count__ characters): inboxes cut it well before':
    'Préheader trop long (__count__ caractères) : les boîtes de réception le coupent bien avant',
  'Long preheader (__count__ characters): its end will rarely be seen':
    'Préheader long (__count__ caractères) : sa fin sera rarement lue',
  'Personalization tags': 'Variables de personnalisation',
  'Every personalization tag is closed':
    'Toutes les variables de personnalisation sont bien fermées',
  'Personalization tag not closed (__token__): __excerpt__':
    'Variable de personnalisation non fermée (__token__) : __excerpt__',
  'Personalization tag not closed in the subject (__token__): __excerpt__':
    "Variable de personnalisation non fermée dans l'objet (__token__) : __excerpt__",
  'Personalization tag not closed in the preheader (__token__): __excerpt__':
    'Variable de personnalisation non fermée dans le préheader (__token__) : __excerpt__',
  'Unbalanced %% (__excerpt__): a personalization tag left open, or a doubled percent sign':
    '%% non apparié (__excerpt__) : balise de personnalisation non fermée, ou signe pour cent doublé',
  'Unbalanced %% in the subject (__excerpt__): a personalization tag left open, or a doubled percent sign':
    "%% non apparié dans l'objet (__excerpt__) : balise de personnalisation non fermée, ou signe pour cent doublé",
  'Unbalanced %% in the preheader (__excerpt__): a personalization tag left open, or a doubled percent sign':
    '%% non apparié dans le préheader (__excerpt__) : balise de personnalisation non fermée, ou signe pour cent doublé',
  'Empty blocks': 'Blocs vides',
  'Every block shows something': 'Tous les blocs affichent du contenu',
  'Empty block: it shows no text and no image':
    "Bloc vide : il n'affiche ni texte ni image",
  'Capital letters': 'Majuscules',
  'No long passage is written in capital letters':
    "Aucun long passage n'est écrit en majuscules",
  'Long passage in capital letters (__count__ words): __excerpt__':
    'Long passage en majuscules (__count__ mots) : __excerpt__',
  'Preheader still the sample text of the template: __text__':
    "Le préheader est resté au texte d'exemple du template : __text__",
  'Font size': 'Taille de police',
  'No text was set under __min__ px, or __minHeaderFooter__ px in the header and footer':
    "Aucun texte n'est réglé sous __min__ px, ou __minHeaderFooter__ px dans l'en-tête et le pied de page",
  'Text set to __size__ px, under the __min__ px that reads comfortably: __text__':
    'Texte réglé à __size__ px, sous les __min__ px confortables à lire : __text__',
  'Hidden text': 'Texte masqué',
  'No text is hidden': "Aucun texte n'est masqué",
  'Hidden text: filters read hidden content as an attempt to fool them: __text__':
    'Texte masqué : les filtres anti-spam y voient une tentative de les tromper : __text__',
  'Colour contrast': 'Contraste des couleurs',
  'Every coloured text reads against its background':
    'Tous les textes colorés se lisent sur leur fond',
  'Text almost invisible on its background (__ratio__:1): __text__':
    'Texte presque invisible sur son fond (__ratio__:1) : __text__',
  'Contrast too low (__ratio__:1): __required__:1 at least, __ideal__:1 ideally: __text__':
    'Contraste trop faible (__ratio__:1) : __required__:1 au minimum, __ideal__:1 idéalement : __text__',
  'Text layout': 'Mise en forme du texte',
  'No text is justified, overlaps or is centred at length':
    "Aucun texte n'est justifié, ne se chevauche ni n'est longuement centré",
  'Justified text: word gaps get harder to read: __text__':
    'Texte justifié : les espaces irréguliers entre les mots gênent la lecture : __text__',
  'Line height under __min__ (__ratio__): the lines overlap: __text__':
    'Interligne inférieur à __min__ (__ratio__) : les lignes se chevauchent : __text__',
  'Line height of __ratio__: under the minimum of __min__ set for your emails: __text__':
    'Interligne de __ratio__ : inférieur au minimum de __min__ fixé pour vos emails : __text__',
  'Centred text over about three lines is hard to read: align long texts to the left':
    'Un texte centré de plus de trois lignes environ se lit mal : alignez les textes longs à gauche',
  'Visible links': 'Liens visibles',
  'Every link stands out from the text around it':
    'Tous les liens se distinguent du texte qui les entoure',
  'Link neither underlined nor coloured differently from its text: __label__':
    "Lien ni souligné ni d'une autre couleur que son texte : __label__",
  'quality-title-headings': 'Titres',
  'Headings are filled in and follow each other':
    'Les titres sont renseignés et se suivent',
  'Empty heading (__tag__)': 'Titre vide (__tag__)',
  'Heading level skipped: __from__ followed by __to__':
    'Niveau de titre sauté : __from__ suivi de __to__',
  'Repeated alternative texts': 'Textes alternatifs répétés',
  'No alternative text repeats the text next to it':
    'Aucun texte alternatif ne répète le texte voisin',
  'Alternative text repeats the text next to the image: __alt__':
    "Le texte alternatif répète le texte à côté de l'image : __alt__",
  'quality-title-emojis': 'Emojis',
  'Emojis sit at the end of sentences':
    'Les emojis sont placés en fin de phrase',
  'Several emojis in a row: screen readers read each name':
    "Plusieurs emojis d'affilée : les lecteurs d'écran lisent le nom de chacun",
  'Emoji in the middle of a sentence: screen readers read its name there':
    "Emoji au milieu d'une phrase : les lecteurs d'écran y lisent son nom",
  'Forbidden code': 'Code interdit',
  'No code the email clients refuse': 'Aucun code refusé par les clients mail',
  'Code that email clients never run, and filters distrust: __code__':
    "Code que les clients mail n'exécutent jamais et dont les filtres se méfient : __code__",
  'HTML structure': 'Structure HTML',
  'The code of HTML code blocks is well formed':
    'Le code des blocs de code HTML est bien formé',
  'Tag never closed in the HTML code: <__tag__>':
    'Balise jamais fermée dans le code HTML : <__tag__>',
  'Closing tag with no opening one in the HTML code: </__tag__>':
    'Balise fermante sans ouverture dans le code HTML : </__tag__>',
  'Tag closed in the wrong order in the HTML code: <__tag__>':
    'Balise fermée dans le mauvais ordre dans le code HTML : <__tag__>',
  'Email-safe code': 'Code compatible email',
  'The code of HTML code blocks only uses what email clients support':
    "Le code des blocs de code HTML n'utilise que ce que les clients mail prennent en charge",
  'HTML code uses what some email clients ignore: __features__':
    'Le code HTML utilise des fonctions ignorées par certains clients mail : __features__',
  'Addresses and colours in HTML code': 'Adresses et couleurs du code HTML',
  'The HTML code uses full addresses and valid colours':
    'Le code HTML utilise des adresses complètes et des couleurs valides',
  'Relative address in the HTML code, it only works on its original site: __urls__':
    "Adresse relative dans le code HTML, elle ne fonctionne que sur son site d'origine : __urls__",
  'Address without protocol in the HTML code (//…), some email clients cannot open it: __urls__':
    "Adresse sans protocole dans le code HTML (//…), certaines messageries ne peuvent pas l'ouvrir : __urls__",
  'Colour an email client cannot read in the HTML code: __colors__':
    'Couleur illisible par les clients mail dans le code HTML : __colors__',
  'Send a test': 'Envoi de test',
  'The quality checks have not run on this version yet':
    "Le contrôle qualité n'a pas encore été lancé sur cette version",
  'Saved list of addresses': "Liste d'adresses enregistrée",
  'The saved lists of addresses could not be loaded':
    "Les listes d'adresses enregistrées n'ont pas pu être chargées",
  'Stop ignoring': 'Ne plus ignorer',
  'Ignored: __title__': 'Ignoré : __title__',
  'The change could not be saved':
    "La modification n'a pas pu être enregistrée",
  'Broken links': 'Liens cassés',
  'Links checked: __count__, all answer':
    'Liens vérifiés : __count__, tous répondent',
  'Broken link (__status__): __label__': 'Lien cassé (__status__) : __label__',
  'Link to a domain that does not exist: __label__':
    "Lien vers un domaine qui n'existe pas : __label__",
  'Link did not answer in time, check it by hand: __label__':
    "Le lien n'a pas répondu à temps, vérifiez-le vous-même : __label__",
  'Link could not be checked (__status__), check it by hand: __label__':
    "Le lien n'a pas pu être vérifié (__status__), vérifiez-le vous-même : __label__",
  'Link could not be checked, check it by hand: __label__':
    "Le lien n'a pas pu être vérifié, vérifiez-le vous-même : __label__",
  'Image weight': 'Poids des images',
  'Images checked: __count__, each under __max__':
    'Images vérifiées : __count__, chacune sous __max__',
  'Image could not be downloaded: the export will leave it out (__name__)':
    "Image impossible à télécharger : l'export la laissera de côté (__name__)",
  'Heavy GIF (__size__ KB): keep it under __max__':
    'GIF lourd (__size__ Ko) : restez sous __max__',
  'Heavy image (__size__ KB): keep it under __max__':
    'Image lourde (__size__ Ko) : restez sous __max__',
  'Heavy GIF (at least __size__ KB): keep it under __max__':
    'GIF lourd (au moins __size__ Ko) : restez sous __max__',
  'Heavy image (at least __size__ KB): keep it under __max__':
    'Image lourde (au moins __size__ Ko) : restez sous __max__',
  'Total image weight': 'Poids total des images',
  'Images weigh __size__ KB in all, under __max__':
    'Les images pèsent __size__ Ko au total, sous la limite de __max__',
  'Images weigh __size__ KB in all: over __max__':
    'Les images pèsent __size__ Ko au total : plus de __max__',
  '__size__ KB': '__size__ Ko',
  '__size__ MB': '__size__ Mo',
  'Image dimensions': 'Dimensions des images',
  'No image is much larger than it is shown':
    "Aucune image n'est beaucoup plus grande que sa taille d'affichage",
  'Image is __width__ px wide, shown at __shown__ px':
    'Image de __width__ px de large, affichée en __shown__ px',
  'Blocklisted domains': 'Domaines sur liste noire',
  'No link points to a blocklisted domain':
    'Aucun lien ne pointe vers un domaine sur liste noire',
  'Domain on a blocklist (__lists__), filters may send the email to spam: __domain__':
    "Domaine sur liste noire (__lists__), les filtres peuvent classer l'email en spam : __domain__",
  'Domain could not be checked against the blocklists: __domain__':
    "Le domaine n'a pas pu être vérifié sur les listes noires : __domain__",
  'Checking links and images…': 'Vérification des liens et des images…',
  'Dangerous links': 'Liens dangereux',
  'Google lists none of the links as dangerous':
    'Google ne signale aucun des liens comme dangereux',
  'Google lists this link as phishing: __label__':
    "Google signale ce lien comme de l'hameçonnage : __label__",
  'Google lists this link as malware: __label__':
    'Google signale ce lien comme un logiciel malveillant : __label__',
  'Google lists this link as unwanted software: __label__':
    'Google signale ce lien comme un logiciel indésirable : __label__',
  'Google lists this link as unsafe: __label__':
    'Google signale ce lien comme dangereux : __label__',
  'Google could not check this link, check it by hand: __label__':
    "Google n'a pas pu vérifier ce lien, vérifiez-le vous-même : __label__",
  'quality-share-title': "Lien d'aperçu",
  'Anyone with the link sees the last saved version of the email, without an account.':
    "Toute personne qui a le lien voit la dernière version enregistrée de l'email, sans compte.",
  'quality-share-valid-for': 'Valable',
  '1 day': '1 jour',
  '__count__ days': '__count__ jours',
  'Create a link': 'Créer un lien',
  'Preview link': "Lien d'aperçu",
  'gallery-upload-title': 'Déposez vos images ici',
  'gallery-upload-hint': 'ou cliquez pour parcourir',
  'upload-heavy-image': 'Cette image pèse {size} Mo : visez 1 Mo au maximum',
  'quality-share-line-created': 'Créé le __created__',
  'quality-share-line-by': 'Par __name__',
  'quality-share-line-until': "Valable jusqu'au __date__",
  'quality-share-copied': 'Copié',
  'Copy it now: it will not be shown again.':
    'Copiez-le maintenant : il ne sera plus affiché.',
  'Active links': 'Liens actifs',
  'quality-share-turn-off': 'Désactiver le lien',
  'quality-share-turn-off-confirm':
    'Désactiver ce lien ? Il ne fonctionnera plus, et il ne sera pas possible de le réactiver.',
  'The link could not be created': "Le lien n'a pas pu être créé",
  'Copy failed: select the link and copy it':
    'La copie a échoué : sélectionnez le lien et copiez-le',
  'The link could not be turned off': "Le lien n'a pas pu être désactivé",
  'quality-share-copy': 'Copier',
  'Created __created__ by __name__, until __date__':
    "Créé le __created__ par __name__, jusqu'au __date__",
  'Created __created__, until __date__':
    "Créé le __created__, jusqu'au __date__",
  'quality-share-expired': 'Créé le __created__, expiré depuis le __date__',
  'quality-share-expired-by':
    'Créé le __created__ par __name__, expiré depuis le __date__',
  'quality-share-expired-links': 'Liens expirés',
  'Turn off the link: __link__': 'Désactiver le lien : __link__',
  'This email already has __count__ active links: turn one off first':
    "Cet email a déjà __count__ liens actifs : désactivez-en un d'abord",
  'Copy the link: __link__': 'Copier le lien : __link__',
  'The link could not be copied': "Le lien n'a pas pu être copié",
  'The links could not be loaded': "Les liens n'ont pas pu être chargés",

  // text generation (epic #1163)
  // AI panel, « Actions IA » (ADR 0010)
  'right-panel-close': 'Fermer le panneau',
  'ai-panel-back': 'Retour aux actions',
  'ai-panel-correct-field': 'Corriger ce champ',
  'ai-panel-correct-block': 'Corriger ce bloc',
  'ai-panel-correct-email': "Corriger tout l'email",
  'ai-panel-correct-field-desc': 'Orthographe et grammaire du champ',
  'ai-panel-correct-block-desc': 'Les champs de texte du bloc',
  'ai-panel-correct-block-desc-count': 'Les __count__ champs de texte du bloc',
  'ai-panel-correct-block-desc-count-one': 'Le champ de texte du bloc',
  'ai-panel-correct-email-desc': 'Orthographe et grammaire, bloc par bloc',
  'ai-panel-subject-desc': 'Trois propositions à partir du contenu',
  'ai-panel-preheader-desc': "En cohérence avec l'objet",
  'ai-panel-list-note': "Rien n'est modifié dans l'email sans votre accord.",
  'ai-panel-accept-all-count': 'Tout accepter (__count__)',
  'ai-panel-done': 'Terminé',
  'ai-panel-current-subject': 'Objet actuel',
  'ai-panel-current-preheader': 'Préheader actuel',
  'ai-panel-current-subject-empty': "Aucun objet pour l'instant",
  'ai-panel-current-preheader-empty': "Aucun préheader pour l'instant",
  'ai-panel-review': 'Revoir',
  'ai-panel-analysis-done': 'Analyse terminée',
  'ai-panel-tally-corrections': 'Corrections',
  'ai-panel-tally-accepted': 'Acceptées',
  'ai-panel-tally-ignored': 'Ignorées',
  'ai-panel-tally-stale': "Non appliquées : le texte a changé depuis l'analyse",
  'ai-panel-tally-sample': "Champs encore au texte d'exemple",
  'ai-panel-tally-too-long': 'Champs de plus de 5 000 caractères',
  'ai-panel-tally-dropped':
    'Corrections écartées : elles touchaient une mise en forme',
  'ai-panel-analysis-stopped': 'Analyse arrêtée',
  'ai-panel-tally-accepted-one': 'Acceptée',
  'ai-panel-tally-ignored-one': 'Ignorée',
  'ai-panel-tally-stale-one':
    "Non appliquée : le texte a changé depuis l'analyse",
  'ai-panel-tally-sample-one': "Champ encore au texte d'exemple",
  'ai-panel-tally-too-long-one': 'Champ de plus de 5 000 caractères',
  'ai-panel-tally-dropped-one':
    'Correction écartée : elle touchait une mise en forme',
  'ai-panel-tally-not-analysed-one': 'Bloc non analysé',
  'ai-panel-tally-not-analysed': 'Blocs non analysés',
  'ai-panel-tally-failed-one': 'Bloc en échec',
  'ai-panel-tally-failed': 'Blocs en échec',
  'ai-panel-blocks-count-zero': '0 bloc',
  'ai-panel-blocks-count-one': '1 bloc',
  'ai-panel-blocks-count': '__count__ blocs',
  'ai-panel-fields-read-zero': '0 champ relu',
  'ai-panel-fields-read-one': '1 champ relu',
  'ai-panel-fields-read': '__count__ champs relus',
  'ai-panel-title': 'Actions IA',
  'ai-panel-action-subject': "Générer l'objet",
  'ai-panel-action-preheader': 'Générer le préheader',
  'ai-panel-copy-only':
    "Pas de champ dans cet email : la proposition sera à copier pour votre outil d'envoi.",
  'ai-panel-select-invite': 'Sélectionnez un bloc ou un champ',
  'ai-panel-no-subject':
    'Le préheader le complète : mieux vaut commencer par l’objet.',
  'ai-panel-no-subject-title': 'Cet email n’a pas encore d’objet',
  'ai-panel-left-aside': 'Laissé de côté',
  'ai-panel-rewrites-one-by-one': 'Les réécritures se valident une par une.',
  'ai-panel-subject-first': "Générer d'abord l'objet",
  'ai-panel-preheader-anyway': 'Générer le préheader quand même',
  'ai-panel-next-preheader': 'Générer le préheader',
  'ai-panel-loading': 'Génération en cours…',
  'ai-panel-action-correct': 'Corriger',
  'ai-panel-target': 'Visé',
  'ai-panel-target-subject': 'Objet',
  'ai-panel-target-preheader': 'Préheader',
  // The mailbox summary simulation (ADR 0042).
  'ai-panel-action-mailbox-summary': 'Simuler le résumé des messageries',
  'ai-panel-mailbox-summary-desc':
    'Ce qu’Apple Mail, Gmail et Outlook retiendraient de l’email',
  'mailbox-summary-run': 'Lancer la simulation',
  'mailbox-summary-running':
    'Simulation en cours… Elle peut prendre une minute.',
  'mailbox-summary-empty-email':
    'L’email ne contient pas encore de texte : ajoutez du contenu avant de lancer la simulation.',
  'mailbox-summary-done': 'Simulation prête.',
  'mailbox-summary-warning':
    'Une simulation, d’après ce que les messageries publient de leurs résumés : le résumé réel varie d’un destinataire à l’autre et change sans préavis.',
  'mailbox-summary-no-action': 'Aucune action comprise',
  'mailbox-summary-understood-action': 'Action comprise :',
  'mailbox-summary-unread': 'Ce que les messageries ne lisent pas (__count__)',
  'mailbox-summary-facts-at-risk':
    'Conseils pour que les messageries comprennent l’email',
  'mailbox-summary-at-risk-count': '__count__ faits risquent d’être perdus',
  'mailbox-summary-at-risk-count-one': '1 fait risque d’être perdu',
  'mailbox-summary-see-advice': 'Voir les conseils',
  'mailbox-summary-summary': 'Résumé',
  'mailbox-summary-copilot': 'Résumé par Copilot',
  'mailbox-summary-key-facts': 'Ce que chaque résumé garde',
  'mailbox-summary-key-fact': 'Fait de l’email',
  'mailbox-summary-kept': 'Gardé',
  'mailbox-summary-lost': 'Perdu',
  'mailbox-summary-short-apple-mail-list': 'Apple, liste',
  'mailbox-summary-short-apple-mail-open': 'Apple, ouvert',
  'mailbox-summary-no-fact-at-risk':
    'Aucun fait de l’offre ne semble en danger dans ces résumés.',
  'mailbox-summary-risk-not-read': 'Non lu',
  'mailbox-summary-risk-left-out': 'Probablement omis',
  'mailbox-summary-risk-ambiguous': 'Ambigu',
  'mailbox-summary-mailbox-apple-mail': 'Apple Mail',
  'mailbox-summary-fixed-by': 'Règle :',
  'mailbox-summary-conditions': 'Quand s’affiche-t-il ?',
  'mailbox-summary-conditions-apple-mail-list':
    'Sur iPhone, iPad et Mac avec Apple Intelligence activé, dans une langue qu’elle prend en charge : le résumé remplace l’aperçu du message dans la liste.',
  'mailbox-summary-conditions-apple-mail-open':
    'Avec Apple Intelligence activé, quand le destinataire touche « Résumer » en haut du message ouvert.',
  'mailbox-summary-conditions-gmail':
    'Avec Gemini dans Gmail (Google Workspace ou abonnement Google AI), surtout sur mobile et pour les messages longs ; le destinataire peut aussi le demander.',
  'mailbox-summary-conditions-outlook':
    'Avec Copilot dans Outlook, quand le destinataire demande un résumé du message.',
  'mailbox-summary-verified-on': 'Comportements vérifiés le',
  'mailbox-summary-limits': 'Limites de cette simulation (__count__)',
  'mailbox-summary-changed':
    'L’email a changé depuis cette simulation : relancez-la pour voir ce que les messageries en retiendraient maintenant.',
  'mailbox-summary-cut':
    'L’email est très long : la simulation ne porte que sur son début.',
  'mailbox-summary-apple-mail-list': 'Apple Mail, dans la liste',
  'mailbox-summary-apple-mail-open': 'Apple Mail, à l’ouverture',
  'mailbox-summary-gmail': 'Gmail',
  'mailbox-summary-outlook': 'Outlook',
  'ai-panel-selected-field': 'Champ sélectionné',
  'ai-panel-correcting': 'Analyse en cours…',
  'ai-panel-no-correction': 'Aucune faute trouvée.',
  'ai-panel-corrections-count': '__count__ corrections',
  'ai-panel-corrections-count-one': '1 correction',
  'ai-panel-accept': 'Accepter',
  'ai-panel-ignore': 'Ignorer',
  'ai-panel-correction-accepted': 'Acceptée',
  'ai-panel-correction-ignored': 'Ignorée',
  'ai-panel-correction-undone': 'Annulée',
  'ai-panel-correction-undo': 'Annuler',
  'ai-panel-correction-undo-stale':
    'Le texte a changé depuis : corrigez-le à la main.',
  'ai-panel-correction-stale':
    "Non appliquée : le texte a changé depuis l'analyse.",
  'ai-panel-corrections-accepted': '__count__ corrections acceptées.',
  'ai-panel-corrections-accepted-one': '1 correction acceptée.',
  'ai-panel-corrections-stale':
    "__count__ non appliquées : le texte a changé depuis l'analyse.",
  'ai-panel-corrections-stale-one':
    "1 non appliquée : le texte a changé depuis l'analyse.",
  'ai-panel-correction-undo-hint':
    '__keys__ annule la dernière correction acceptée.',
  'ai-panel-correcting-blocks': 'Analyse : bloc __done__ sur __total__…',
  'ai-panel-correction-paused':
    "Pause : limite d'utilisation atteinte, reprise dans __seconds__ s.",
  'ai-panel-correction-stop': "Arrêter l'analyse",
  'ai-panel-correction-stopped':
    'Analyse arrêtée après __done__ blocs sur __total__.',
  'ai-panel-correction-stopped-one':
    'Analyse arrêtée après 1 bloc sur __total__.',
  'ai-panel-correction-finished':
    'Analyse terminée : __count__ corrections à examiner.',
  'ai-panel-correction-finished-one':
    'Analyse terminée : 1 correction à examiner.',
  'ai-panel-blocks-failed':
    "Ces blocs n'ont pas pu être analysés, réessayez plus tard : __blocks__.",
  'ai-panel-go-to-block': 'Aller au bloc',
  'ai-panel-nothing-to-correct': "Il n'y a pas de texte à corriger ici.",
  'ai-panel-field-title': 'Titre',
  'ai-panel-field-text': 'Texte',
  'ai-panel-field-button': 'Bouton',
  'ai-panel-field-alt': 'Texte alternatif',
  'ai-panel-left-out-sample':
    "__count__ champs encore à leur texte d'exemple laissés de côté.",
  'ai-panel-left-out-sample-one':
    "1 champ encore à son texte d'exemple laissé de côté.",
  'ai-panel-left-out-too-long':
    '__count__ champs trop longs pour être vérifiés laissés de côté.',
  'ai-panel-left-out-too-long-one':
    '1 champ trop long pour être vérifié laissé de côté.',
  'ai-panel-corrections-dropped':
    "__count__ corrections écartées : elles ne pouvaient pas s'appliquer sans risque pour la mise en forme ou les variables.",
  'ai-panel-corrections-dropped-one':
    "1 correction écartée : elle ne pouvait pas s'appliquer sans risque pour la mise en forme ou les variables.",
  'ai-panel-correction-before': 'Avant :',
  'ai-panel-correction-after': 'Après :',
  'ai-panel-correction-restart': 'Relancer',
  'ai-panel-correction-resume': "Reprendre l'analyse",
  'ai-panel-nothing-checked': "Rien n'a pu être vérifié ici.",
  'ai-panel-no-applicable-correction': 'Aucune correction applicable.',
  'ai-panel-no-correction-in-checked':
    'Aucune faute trouvée dans le texte vérifié.',
  'ai-panel-unchecked': "__count__ champs n'ont pas pu être vérifiés.",
  'ai-panel-unchecked-one': "1 champ n'a pas pu être vérifié.",
  'ai-panel-correction-rewrite': 'Réécriture',
  'ai-panel-correction-rewrite-hint':
    "Change plus que l'orthographe : à relire avant d'accepter.",
  'ai-panel-rewrites-left': '__count__ réécritures restent à relire.',
  'ai-panel-rewrites-left-one': '1 réécriture reste à relire.',
  'ai-panel-generate-subject': 'Proposer des objets',
  'ai-panel-generate-preheader': 'Proposer des préheaders',
  'ai-panel-proposed-one': '__count__ proposition',
  'ai-panel-proposed': '__count__ propositions',
  'ai-panel-undo': 'Annuler',
  'ai-panel-undone': 'Modification annulée.',
  'ai-panel-undo-changed':
    "Le champ a été modifié depuis : rien n'a été annulé.",
  'ai-panel-selected-block': 'Bloc sélectionné',
  'ai-panel-no-action-yet': "Pas encore d'action IA pour ce bloc.",
  'ai-panel-whole-email': "Tout l'email",
  'ai-panel-selection-changed':
    'Vous avez sélectionné un autre élément. Cette action reste telle quelle : vous la retrouverez en y revenant.',
  'ai-panel-see-its-actions': 'Voir ses actions IA',
  'ai-field-subject-label': "Générer l'objet avec l'IA",
  'ai-field-preheader-label': "Générer le préheader avec l'IA",
  'ai-field-correct-label': "Corriger avec l'IA",
  'ai-panel-action-rephrase': 'Reformuler le texte',
  'ai-field-rephrase-label': "Reformuler avec l'IA",
  'ai-panel-rephrase-field': 'Reformuler ce champ',
  'ai-panel-rephrase-field-desc': 'Trois versions, avec les mêmes liens',
  'ai-rephrase-current': 'Texte actuel',
  'ai-rephrase-orientation': 'Comment le dire autrement ?',
  'ai-rephrase-family-clarity': 'Clarté et longueur',
  'ai-rephrase-family-tone': 'Ton',
  'ai-rephrase-family-angle': 'Angle',
  'ai-rephrase-plain-language': 'Langage clair',
  'ai-rephrase-shorter': 'Plus court',
  'ai-rephrase-longer': 'Plus développé',
  'ai-rephrase-punchier': 'Plus percutant',
  'ai-rephrase-diplomatic': 'Plus diplomatique',
  'ai-rephrase-formal': 'Plus formel',
  'ai-rephrase-warmer': 'Plus chaleureux',
  'ai-rephrase-playful': 'Plus ludique',
  'ai-rephrase-reader-experience': 'Expérience du lecteur',
  'ai-rephrase-reader-benefit': 'Bénéfice pour le lecteur',
  'ai-rephrase-educational': 'Plus pédagogique',
  'ai-rephrase-no-orientation': "Retirer l'orientation",
  'ai-rephrase-instruction': 'Votre consigne',
  'ai-rephrase-instruction-placeholder':
    "Votre consigne, seule ou avec une orientation. Ex. s'adresser aux clients qui ont déjà commandé",
  'ai-rephrase-generate': 'Reformuler',
  'ai-rephrase-asked': 'Demande :',
  'ai-rephrase-change-request': 'Modifier la demande',
  'ai-rephrase-back-to-versions': 'Revoir',
  'ai-rephrase-questions-title': 'Une précision avant de reformuler',
  'ai-rephrase-questions-text':
    "Votre demande ne peut pas être suivie avec ce que dit l'email. Répondez à ce que vous savez, ou continuez sans répondre.",
  'ai-rephrase-answer': 'Envoyer',
  'ai-rephrase-skip-questions': 'Continuer sans répondre',
  'ai-panel-rephrase-block': 'Reformuler ce bloc',
  'ai-panel-rephrase-block-desc': 'Tous ses textes ensemble, à relire avant',
  'ai-rephrase-block-version': 'Cochez les textes à remplacer',
  'ai-rephrase-kept': 'Textes gardés tels quels',
  'ai-rephrase-rule-link': "la nouvelle version n'avait pas les mêmes liens.",
  'ai-rephrase-rule-variable':
    "la nouvelle version n'avait pas les mêmes variables de personnalisation.",
  'ai-rephrase-rule-bold':
    "la nouvelle version ajoutait du gras, absent de l'original.",
  'ai-rephrase-rule-language':
    'la nouvelle version était dans une autre langue.',
  'ai-rephrase-rule-empty': 'la nouvelle version était vide.',
  'ai-rephrase-rule-missing': 'pas de nouvelle version.',
  'ai-rephrase-rule-unchanged': 'rien à changer.',
  'ai-rephrase-rule-unsupported': 'contient une image ou un tableau.',
  'ai-rephrase-rule-tooLong': 'trop long pour être reformulé.',
  'ai-rephrase-versions': 'Choisissez une version',
  'ai-rephrase-versions-count': '__count__ versions',
  'ai-rephrase-versions-count-one': '1 version',
  'ai-rephrase-new-figures':
    'Chiffre absent du texte, à vérifier : __figures__',
  'ai-rephrase-loses-style':
    'La mise en forme de quelques mots (couleur, taille, italique) sera perdue. Les liens et le gras sont conservés.',
  'ai-rephrase-dropped':
    "__count__ versions écartées : elles perdaient un lien ou une variable, changeaient de langue ou n'apportaient rien.",
  'ai-rephrase-dropped-one':
    "1 version écartée : elle perdait un lien ou une variable, changeait de langue ou n'apportait rien.",
  'ai-rephrase-none':
    "Aucune version utilisable cette fois. Relancez ou changez l'orientation.",
  'ai-rephrase-nothing-new':
    'Aucune nouvelle version utilisable cette fois : les précédentes restent ci-dessous.',
  'ai-rephrase-replace': 'Remplacer',
  'ai-rephrase-duplicate': 'Dupliquer',
  'ai-rephrase-duplicated': 'Bloc dupliqué',
  'ai-rephrase-duplicated-hint':
    "La copie reformulée est juste après l'original, qui n'a pas changé.",
  'ai-rephrase-stale':
    "Le texte a changé depuis la demande : rien n'a été appliqué. Relancez pour partir du texte actuel.",
  'ai-rephrase-replaced': 'Texte remplacé',
  'ai-rephrase-save-hint': "Enregistrez l'email pour le conserver.",
  'ai-rephrase-undo-changed':
    "Le texte a été modifié depuis : rien n'a été annulé.",
  'ai-rephrase-error-empty': "Il n'y a pas de texte à reformuler ici.",
  'ai-rephrase-error-sample':
    "Ce bloc a encore les textes d'exemple du template : écrivez les vôtres avant de les reformuler.",
  'ai-rephrase-error-unsupported':
    'Ce champ contient une image ou un tableau : il ne peut pas être reformulé.',
  'ai-rephrase-error-too-long':
    'Ce texte est trop long pour être reformulé en une fois.',
  'text-generation-applied-preheader': 'Préheader :',
  'text-generation-applied-subject': 'Objet :',
  'text-generation-long': 'long : la fin sera rarement lue',
  'text-generation-too-long':
    'trop long : les messageries le coupent bien avant',
  'text-generation-copy-hint-preheader':
    "Ce template n'a pas de préheader modifiable : copiez une proposition pour la coller dans votre outil d'envoi.",
  'text-generation-preheaders-title': 'Choisissez un préheader',
  'text-generation-brief-label': 'Consigne (facultative)',
  'text-generation-brief-placeholder':
    'Consigne (facultative). Ex. insister sur la livraison offerte',
  'text-generation-more': "Proposer d'autres",
  'text-generation-subjects-title': 'Choisissez un objet',
  'text-generation-length': '__count__ caractères',
  'text-generation-mobile': 'sur mobile : « __preview__… »',
  'text-generation-dropped':
    'Propositions écartées car elles ne respectaient pas les règles de rédaction : __count__.',
  'text-generation-repeated':
    'Propositions écartées car déjà faites : __count__.',
  'text-generation-none':
    "Aucune nouvelle proposition ne respectait les règles de rédaction. Demandez-en d'autres.",
  'text-generation-nothing-new':
    "Aucune nouvelle proposition cette fois : les précédentes restent ci-dessous. Demandez-en d'autres ou précisez la consigne.",
  'text-generation-apply': 'Appliquer',
  'text-generation-copy': 'Copier',
  'text-generation-copied': 'Copié',
  'text-generation-copy-hint':
    "L'objet de cet email n'est pas géré dans LePatron : copiez une proposition pour la coller dans votre outil d'envoi.",
  'text-generation-applied': "Appliqué. Enregistrez l'email pour le conserver.",
  'text-generation-default-email':
    "Le texte de l'email est encore celui du template : modifiez-le avant de demander des propositions.",
  'text-generation-empty-email':
    "L'email ne contient pas encore de texte : ajoutez du contenu avant de demander des propositions.",
  'text-generation-error-disabled':
    "La génération de texte n'est pas activée pour l'entreprise de cet email.",
  'text-generation-error-forbidden':
    "Vous ne pouvez plus modifier cet email : les Actions IA ne sont plus disponibles. Rechargez la page, ou demandez l'accès à un administrateur.",
  'text-generation-error-unavailable':
    "La génération de texte n'est pas disponible pour le moment. Contactez votre administrateur.",
  'text-generation-error-rate-limited':
    'Trop de demandes. Réessayez dans quelques minutes.',
  'text-generation-error-too-large':
    "L'email est trop long pour être envoyé à l'IA.",
  'text-generation-error-failed': 'La génération a échoué. Réessayez.',
  'text-generation-error-network': 'Erreur réseau. Vérifiez votre connexion.',
  'text-generation-error-signed-out':
    'Votre session a expiré : rechargez la page pour vous reconnecter.',
  'text-generation-error-copy':
    'La copie a échoué : sélectionnez le texte et copiez-le à la main.',
};
