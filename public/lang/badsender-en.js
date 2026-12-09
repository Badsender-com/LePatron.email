'use strict';

module.exports = {
  // edit title
  'edit-title-double-click': 'Double click to edit',
  'edit-title-cancel': 'Cancel edition',
  'edit-title-save': 'Save the new name',
  'edit-title-ajax-pending': 'Changing name…',
  'edit-title-ajax-success': 'Name changed',
  'edit-title-ajax-fail': 'Unable to save the new name :(',

  // empty title fallback
  'title-empty': 'no name',

  // save
  'save-message-success': 'The email has been saved',
  'save-message-error': 'Error in saving :(',

  // gallery
  'gallery-title': 'Galleries:',
  'gallery-mailing': 'EMAIL ONLY',
  'gallery-mailing-loading': 'Loading email gallery…',
  'gallery-mailing-empty': 'The email gallery is empty',
  'gallery-template': 'TEMPLATE SHARED',
  'gallery-template-loading': 'Loading template gallery…',
  'gallery-template-empty': 'The template gallery is empty',
  'gallery-remove-image': 'Delete __label__',
  'gallery-remove-image-confirm':
    'Remove "__label__" from the gallery?\n\n' +
    'It disappears from the list. Emails already using it are left untouched.',
  'gallery-request-unconfirmed':
    'The server did not answer in time: the change may or may not have been made. The gallery is reloading to show where it stands.',
  'gallery-remove-image-forbidden':
    'You are not allowed to delete the images of this gallery',
  'gallery-remove-image-success':
    'This image has been removed from the gallery',
  'gallery-remove-image-fail':
    'An error has occured while removing the image :(',
  'gallery-search-placeholder': 'Search an image…',
  'gallery-search-clear': 'Clear search',
  'gallery-list-label': 'Gallery images',
  'gallery-search-no-result': 'No image matches this search',
  'gallery-filter-group': 'Filter by format',
  'gallery-filter-all': 'All',
  'gallery-filter-jpg': 'JPG',
  'gallery-filter-png': 'PNG',
  'gallery-filter-gif': 'GIF',
  'gallery-filter-no-result': 'No image of this format in the gallery',
  'gallery-sort-group': 'Sort images',
  'gallery-sort-newest': 'Date \u2193',
  'gallery-sort-newest-title': 'Newest first',
  'gallery-sort-oldest': 'Date \u2191',
  'gallery-sort-oldest-title': 'Oldest first',
  'gallery-rename-image-success': 'The label was saved',
  'gallery-rename-image-empty': 'The label cannot be empty',
  'gallery-rename-image-invalid': 'The server refused this label',
  'gallery-rename-image-forbidden': 'You are not allowed to rename this image',
  'gallery-rename-image-gone':
    'This image is no longer in the gallery, the label was not saved',
  'gallery-rename-image-unsupported':
    'This image cannot be renamed: its name does not follow the gallery convention',
  'gallery-rename-image-fail':
    'The label could not be saved, the previous one was restored',
  'gallery-rename-action': 'Rename __label__',
  'gallery-edit-action': 'Edit __label__',
  'gallery-edit-image-unsupported':
    'GIF and SVG images cannot be edited in the editor',
  'gallery-edit-image-forbidden':
    'You are not allowed to edit the images of the gallery',
  'gallery-edit-image-fail': 'This image could not be opened in the editor',
  'gallery-rename-input-label': 'New image label',
  // the locale tag the tooltip formats its date with
  'gallery-date-locale': 'en-GB',
  'gallery-tooltip-dimensions': 'Dimensions',
  'gallery-tooltip-format': 'Format',
  'gallery-tooltip-uploaded-at': 'Added on',
  'gallery-image-count-one': '__count__ image',
  'gallery-image-count': '__count__ images',
  'gallery-image-unavailable': 'Image unavailable',

  // bgimage widget
  'widget-bgimage-button': 'Pick an image',
  'widget-bgimage-reset': 'Reset image',

  // prevent i18n console.warn
  'Fake image editor': '',
  '<p>Fake image editor</p>': '',

  // download button
  'dl-btn-regular': 'Standard download',
  'dl-btn-cdn': 'zip with CDN',
  'download-ftp-error': 'Image export error (sFTP server)',

  // Editor interface
  'editor-title': 'LePatron - Image editor',
  'editor-ratio-free': 'Free',
  'editor-zoomin': 'Zoom in',
  'editor-zoomout': 'Zoom out',
  'editor-close': 'Close',
  'editor-undo': 'Undo',
  'editor-redo': 'Redo',
  'editor-tools': 'Tools',
  'editor-tool-transform': 'Transform',
  'editor-tool-text': 'Text',
  'editor-open-on-upload': 'Open the editor on every image upload',
  'editor-send-as-is': 'Upload without editing',
  'editor-text-fit': 'Fit the box to the text',
  'editor-text-valign': 'Vertical alignment',
  'editor-text-valign-top': 'Top',
  'editor-text-valign-middle': 'Middle',
  'editor-text-valign-bottom': 'Bottom',
  'editor-canvas': 'Image being edited',
  'editor-keys-hint':
    'Arrow keys: move the layer or the crop selection, Shift for 10 px, Alt to resize. Delete: remove the layer. Ctrl+Z: undo.',
  'editor-tool-adjust': 'Adjust',
  'editor-adjust-grayscale': 'Black and white',
  'editor-adjust-brightness': 'Brightness',
  'editor-adjust-contrast': 'Contrast',
  'editor-adjust-reset': 'Reset the adjustments',
  'editor-shadow-target': 'Shadow of…',
  'editor-tool-shadow': 'Shadow',
  'editor-shadow-add': 'Add a shadow',
  'editor-shadow-remove': 'Remove the shadow',
  'editor-shadow-color': 'Shadow colour',
  'editor-shadow-offsetX': 'Horizontal offset (px)',
  'editor-shadow-offsetY': 'Vertical offset (px)',
  'editor-shadow-blur': 'Blur (px)',
  'editor-shadow-blur-short': 'Blur',
  'editor-tool-background': 'Background',
  'editor-background-none': 'No background',
  'editor-background-hint':
    'Fills what is transparent: rounded corners, empty corners, room added by a crop, a PNG image.',
  'editor-saved-as-png': 'Saved as PNG to keep the transparency',
  'editor-angle-base': 'Rotation of the image',
  'editor-angle-layer': 'Rotation of the layer',
  'editor-angle-reset': 'Reset to 0°',
  'editor-tool-corners': 'Corners',
  'editor-corners-base': 'Base image',
  'editor-corners-radius': 'Radius (px)',
  'editor-corners-link': 'Same radius for the four corners',
  'editor-corner-topLeft': 'Top left corner',
  'editor-corner-topRight': 'Top right corner',
  'editor-corner-bottomRight': 'Bottom right corner',
  'editor-corner-bottomLeft': 'Bottom left corner',
  'editor-tool-shape': 'Shape',
  'editor-shape-rectangle': 'Rectangle',
  'editor-shape-ellipse': 'Ellipse',
  'editor-shape-color': 'Shape colour',
  'editor-shape-hint':
    'Add a rectangle or an ellipse, or click a shape on the image.',
  'editor-tool-image': 'Image',
  'editor-image-from-file': 'From your computer',
  'editor-image-from-gallery': 'From the gallery',
  'editor-image-no-gallery': 'The gallery is not available to your account',
  'editor-image-invalid': 'This file is not a usable image (JPG, PNG or WebP).',
  'editor-image-layer': 'Image',
  'editor-gallery-title': 'Pick an image from the gallery',
  'editor-gallery-mailing': 'Email gallery',
  'editor-gallery-template': 'Template gallery',
  'editor-gallery-loading': 'Loading the gallery…',
  'editor-gallery-empty': 'No image in this gallery.',
  'editor-gallery-failed': 'The gallery could not be loaded.',
  'editor-gallery-read-failed': 'This image could not be read.',
  'editor-layers': 'Layers',
  'editor-layer-hide': 'Hide the layer',
  'editor-layer-show': 'Show the layer',
  'editor-layer-forward': 'Bring forward',
  'editor-layer-backward': 'Send backward',
  'editor-layer-remove': 'Delete the layer',
  'editor-layer-lock': 'Lock the layer',
  'editor-layer-unlock': 'Unlock the layer',
  'editor-layer-name': 'Name',
  'editor-layer-opacity': 'Opacity',
  'editor-layer-duplicate': 'Duplicate',
  'editor-text-default': 'Your text',
  'editor-text-empty': '(empty text)',
  'editor-text-add': 'Add a text',
  'editor-text-words': 'Text',
  'editor-text-font': 'Font',
  'editor-font-group-sans': 'Sans serif',
  'editor-font-group-serif': 'Serif',
  'editor-font-group-handwriting': 'Handwriting',
  'editor-font-group-display': 'Display',
  'editor-text-size': 'Size',
  'editor-text-color': 'Text colour',
  'editor-text-bold': 'Bold',
  'editor-text-italic': 'Italic',
  'editor-text-align': 'Alignment',
  'editor-text-align-left': 'Align left',
  'editor-text-align-center': 'Align centre',
  'editor-text-align-right': 'Align right',
  'editor-text-hint': 'Add a text, or click a text on the image to edit it.',
  'editor-tool-resize': 'Resize',
  'editor-tool-crop': 'Crop',
  'editor-crop-ratio': 'Ratio',
  'editor-crop-custom-ratio': 'Own ratio, for example 5:2',
  'editor-resize-presets': 'Email widths',
  'editor-crop-portrait': 'Portrait',
  'editor-crop-portrait-unavailable':
    'Portrait or landscape: pick a 4:3, 3:2 or 16:9 format',
  'editor-crop-apply': 'Apply',
  'editor-crop-cancel': 'Cancel',
  'editor-keep-ratio': 'Keep proportions',
  'editor-resize-enlarging': 'Enlarging past the original size blurs the image',
  'editor-resize-capped': 'Size limited to 4,000 px on the longest side',
  'editor-discard-title': 'Discard your changes?',
  'editor-discard': 'Discard',
  'editor-keep': 'Keep editing',
  'editor-background-color': 'Background color',
  'reset-editor': 'Reset',
  'input-width': 'Width',
  'input-height': 'Height',
  'rotate-left': 'Rotate left',
  'rotate-right': 'Rotate right',
  'vertical-mirror': 'Vertical mirror',
  'horizontal-mirror': 'Horizontal mirror',
  'error-server': 'An error has occured while calling server API :(',
  'editor-text-color': 'Color',
  'editor-text-size': 'Size',
  'editor-text-font': 'Font',
  cancel: 'Cancel',
  upload: 'Save',
  // Reopening the editor on a stored image can only ever add one: the
  // stored name is the md5 of the content, so the original is never
  // overwritten. The button says so rather than leaving it unsaid.
  'upload-as-new-file': 'Save as a new file',

  // Profile form esp
  'sender-name': 'Sender name',
  planification: 'Planification',
  'sender-mail': 'Sender email address',
  replyto: 'Reply email address',
  mailSubject: 'Subject',
  templateSubject: 'Template subject',
  name: 'Name',
  mailName: 'Email name',
  templateName: 'Template name',
  'export-to': 'Export to',
  'exporting-in-progress': 'Export in progress, please wait...',
  'search-folder': 'Search a folder...',
  'select-folder': 'Select a folder',
  'search-delivery': 'Search a delivery...',
  'search-delivery-template': 'Search a delivery template...',
  'select-delivery': 'Select a delivery',
  'select-delivery-template': 'Select a delivery template',
  exporting: 'Exporting…',
  loading: 'Loading',
  submit: 'Submit',
  close: 'CANCEL',
  export: 'EXPORT',
  'warning-esp-message': 'Any update will replace the email in your ESP',

  // profile form validation
  'mail-name-required': 'Email name is required',
  'template-name-required': 'Template name is required',
  'mail-subject-required': 'Email subject is required',
  'template-subject-required': 'Template subject is required',
  'mail-success-esp-send': 'Email exported successfully',
  'template-success-esp-send': 'Template exported successfully',
  'error-server-400':
    'ESP parameters invalids. Check if sender email matches API key',
  'error-server-402': 'Export fail, provider require payment.',
  'error-server-409': 'Email name already used',
  'error-server-500': 'An error has occured while calling server API :(',
  'supported-language': 'Supported language',
  'target-table': 'Target table',
  'encoding-type': 'Encoding type',
  uploadError: 'An error has occured while uploading the images.',
  exportError: 'Please contact support with this ID: : {logId}.',
  saveError: 'An error has occured while saving.',
  publishError: 'An error has occured while publishing.',
  getImageUrlError: 'An error has occured while getting images url.',

  entity: 'Entity',

  // Additional error messages from the handleError function
  'error-bad-sender-id-format': 'The campaign ID format is invalid.',
  'error-invalid-campaign-combination':
    'The combination of campaign code and campaign type is invalid.',
  'error-api-error': 'An error occurred while communicating with the API.',

  // test list
  'title-send-test-mails': 'Send a test email',
  'send-test-success': 'Email sent successfully',
  'send-test-error': 'An error has occured while sending the emai :(l',
  'placeholder-input-emails-test':
    'Example: firstemail@test.com;secondemail@test.com',
  'emails-test': 'Enter one or more emails',
  'emails-invalid':
    'The email addresses entered are invalid. Please separate email addresses with ";"',
  'placeholder-emails-groups': 'Select a list',
  'sending-test-mails': 'Sending test mail…',
  'send-test-mails': 'Send',

  // SaveBlockModal translations
  'title-save-block': 'Save block',
  'title-edit-block': 'Edit block',
  'block-name': 'Block name',
  'block-category': 'Block description',
  'block-modal-close': 'Close',
  'save-block': 'Save block',
  'edit-block': 'Edit block',
  'placeholder-block-name': 'Enter block name',
  'placeholder-block-category': 'Enter block description (optional)',
  'saving-block': 'Saving block',
  'save-block-success': 'Block saved successfully',
  'save-block-error': 'Error saving block',

  // PersonalizedBlocksListComponent translations
  'personalized-blocks-fetch-error':
    'An error occurred while fetching custom blocks.',
  'personalized-blocks-loading': 'Loading custom blocks...',
  'personalized-blocks-empty': 'No custom blocks available for this template.',
  'personalized-blocks-empty-search': 'No results found for your search.',
  'personalized-blocks-search-placeholder': 'Search...',

  // Content feed toolbar/toolbox tooltips (raw-string keys, same convention as "Comment block")
  'Content feed available for this block':
    'Content feed available for this block',
  'Import from feed': 'Import from feed',

  // ContentFeedModal translations
  'content-feed-modal-title': 'Import from feed',
  'content-feed-loading': 'Loading feed items...',
  'content-feed-empty': 'No items found in this feed.',
  'content-feed-fetch-error': 'An error occurred while fetching feed items.',
  'content-feed-image-error':
    'Could not download the image — the item was added without one.',
  'content-feed-order-label': 'Order (drag to reorder)',
  'content-feed-cancel': 'Cancel',
  'content-feed-add-selection': 'Add selection',
  'content-feed-adding': 'Adding...',
  'content-feed-success': 'Content imported from the feed.',
  'content-feed-max-selectable':
    'This block has __count__ column(s) — pick up to __count__ item(s).',

  // DeleteBlockModal translations
  'title-delete-block': 'Delete block',
  'confirm-delete-block': 'Are you sure you want to delete the custom block:',
  'deleting-block': 'Deleting block...',
  'delete-block': 'Delete',
  'delete-block-success': 'Block deleted successfully',
  'delete-block-error': 'Error deleting block',

  //Adobe connector modal
  'delivery-error':
    'An error occurred while loading deliveries. Please contact support with this ID: {logId}.',
  'folder-error':
    'An error occurred while loading folders. Please contact support with this ID: {logId}.',
  'snackbar-error': 'An error occurred. Please try again.',

  // Block toolbar
  'Save block to library': 'Save block to library',
  'Translate block': 'Translate block',

  // Comments
  'Comment block': 'Comment this block',
  'comments-title': 'Comments',
  'comments-toggle': 'Show comments',
  'comments-loading': 'Loading comments...',
  'comments-empty': 'No comments yet',
  'comments-load-error': 'Error loading comments',
  'comments-count': '{count} unresolved',
  'comments-count-label': 'pending',
  'comments-all-resolved': 'All resolved',
  'comments-date-now': 'Just now',
  'comments-date-days-suffix': 'd',
  'comments-date-month-0': 'Jan',
  'comments-date-month-1': 'Feb',
  'comments-date-month-2': 'Mar',
  'comments-date-month-3': 'Apr',
  'comments-date-month-4': 'May',
  'comments-date-month-5': 'Jun',
  'comments-date-month-6': 'Jul',
  'comments-date-month-7': 'Aug',
  'comments-date-month-8': 'Sep',
  'comments-date-month-9': 'Oct',
  'comments-date-month-10': 'Nov',
  'comments-date-month-11': 'Dec',
  'comments-go-to-block': 'Go to block',
  'comments-block-not-found': 'Block not found',
  'comments-filter-block': 'Current block',
  'comments-filter-all': 'All',
  'comments-no-block-selected': 'No block',
  'comments-context-block': 'Comment on',
  'comments-context-global': 'Global comment',
  'comments-context-clear': 'Switch to global comment',
  'comments-show-all': 'Show all',
  'comments-placeholder': 'Write a comment...',
  'comments-add': 'Add',
  'comments-save': 'Save',
  'comments-cancel': 'Cancel',
  'comments-edit': 'Edit',
  'comments-delete': 'Delete',
  'comments-reply': 'Reply',
  'comments-resolve': 'Resolve',
  'comments-resolved-badge': 'Resolved',
  'comments-replying-to': 'Replying to {name}',
  'comments-replying-to-prefix': 'Replying to',
  'comments-text-required': 'Comment text is required',
  'comments-created': 'Comment added',
  'comments-updated': 'Comment updated',
  'comments-deleted': 'Comment deleted',
  'comments-resolved': 'Comment resolved',
  'comments-unresolve': 'Reopen',
  'comments-unresolved': 'Comment reopened',
  'comments-unresolve-error': 'Error reopening comment',
  'comments-create-error': 'Error adding comment',
  'comments-update-error': 'Error updating comment',
  'comments-delete-error': 'Error deleting comment',
  'comments-resolve-error': 'Error resolving comment',
  'comments-delete-confirm': 'Are you sure you want to delete this comment?',
  'comments-category-general': 'General',
  'comments-category-design': 'Design',
  'comments-category-content': 'Content',
  'comments-severity-info': 'Info',
  'comments-severity-important': 'Important',
  'comments-severity-blocking': 'Blocking',
  'comments-block-deleted': 'Block deleted',
  'comments-mention-placeholder': 'Type @ to mention',
  'comments-no-block': 'This comment is not linked to a block',
  'comments-decision-approve': 'Approve',
  'comments-decision-approve-default-text': 'I approve this email',
  'comments-decision-approved': 'Approved',
  'comments-decision-changes-requested': 'Changes requested',
  'toolbox-readonly-all':
    "You don't have permission to edit this mailing. You can comment on it and send tests.",
  'toolbox-readonly-structure':
    "You don't have permission to edit this mailing's structure",
  'toolbox-readonly-content':
    "You don't have permission to edit this mailing's content",
  'toolbox-readonly-style':
    "You don't have permission to edit this mailing's style",
  'toolbox-rights-loading': 'Loading your permissions…',
  'toolbox-rights-unavailable':
    'Your permissions could not be loaded. Reload the page to edit this email.',
  'save-message-success-metadata-error':
    'The email was saved, but the email settings could not be: __reason__',
  // email metadata section of the Content tab
  'email-metadata-title': 'Email settings',
  'email-metadata-subject': 'Subject line',
  'email-metadata-subject-placeholder': 'E.g. Discover our new autumn range',
  'email-metadata-planned-date': 'Planned send date',
  // "Typology" is a false friend in a marketing interface — the English for what
  // the French calls « typologie » is simply the email's type.
  'email-metadata-typology': 'Email type',
  'email-metadata-typology-none': 'None',
  'email-metadata-typology-empty':
    'No active email type for your company. They are configured under Settings → General → Email types.',
  'email-metadata-error': 'Could not save the metadata',
  'email-metadata-error-disabled': 'Metadata is not enabled for this company',
  'email-metadata-error-typology': 'This email type is no longer available',
  'email-metadata-typology-missing': 'Deactivated email type',
  'email-metadata-trigger': 'Trigger',
  'email-metadata-trigger-none': 'None',
  'email-metadata-trigger-adhoc': 'One Shot',
  'email-metadata-trigger-automated': 'Automated',
  // Shown under the field for the selected value, and as a tooltip on the options.
  // Full sentences: they stand on their own rather than trailing a label.
  'email-metadata-trigger-adhoc-description':
    'A send the team decided on, this once.',
  'email-metadata-trigger-automated-description':
    'A send a rule decides, every time.',
  'email-metadata-error-no-company':
    'This email belongs to no company: the email type cannot be saved',
  'email-metadata-error-invalid': 'One of the values was refused',
  // HTML code block
  'html-code-block-name': 'HTML code',
  'html-code-block-empty': 'HTML code block — click to edit',
  'widget-code-edit': 'Edit HTML code',
  'html-code-modal-title': 'HTML code',
  'html-code-modal-apply': 'Apply',
  'html-code-modal-cancel': 'Cancel',
  'html-code-modal-close': 'Close',
  'html-code-placeholder':
    'Paste your HTML code here. Provide a complete table: width, responsive and dark mode are your responsibility.',
  'html-code-too-large':
    'The HTML code exceeds the __max__ character limit. Shorten it before applying.',
  'widget-code-edit-css': 'Edit the email CSS',
  'widget-code-view-css': 'View the email CSS',
  'widget-code-css-hint':
    "Added to the <head> of the exported email. Shared by every block of this mailing. At export, the template's styles are inlined and win over this CSS unless !important.",
  // Block builder
  'block-builder-select-element': 'Select an element to edit it.',
  'block-builder-choose-image': 'Choose an image',
  'block-builder-change-image': 'Change the image',
  'block-builder-replaces-markup':
    'This block already holds HTML that was not composed here. Applying will replace it with your composition.',
  'block-builder-block-name': 'Composed block',
  'block-builder-block-empty': 'Composed block — double-click to compose',
  'widget-block-builder-compose': 'Compose a block',
  'block-builder-tool-compose': 'Compose block',
  'widget-block-builder-disabled':
    'The block builder is no longer enabled on this template: this block is kept as is, but can no longer be edited.',
  'block-builder-modal-title': 'Compose a block',
  'block-builder-add': 'Add',
  'block-builder-drop-here': 'Drag an element here or click one in the palette',
  'block-builder-starter-text': 'Type your text…',
  'block-builder-starter-button': 'Your button',
  'block-builder-elements': 'Elements',
  'block-builder-empty': 'No element yet. Add one to start.',
  'block-builder-desktop': 'Desktop',
  'block-builder-mobile': 'Mobile',
  'block-builder-element-text': 'Text',
  'block-builder-element-image': 'Image',
  'block-builder-element-button': 'Button',
  'block-builder-element-divider': 'Divider',
  'block-builder-element-spacer': 'Spacer',
  'block-builder-field-text': 'Text',
  'block-builder-field-align': 'Alignment',
  'block-builder-field-font-size': 'Size',
  'block-builder-field-line-height': 'Line height',
  'block-builder-field-color': 'Color',
  'block-builder-field-image': 'Image',
  'block-builder-field-alt': 'Alternative text',
  'block-builder-field-link-optional': 'Link (optional)',
  'block-builder-field-width': 'Width',
  'block-builder-field-label': 'Label',
  'block-builder-field-link': 'Link',
  'block-builder-field-background': 'Background',
  'block-builder-field-text-color': 'Text',
  'block-builder-field-radius': 'Corner radius',
  'block-builder-field-thickness': 'Thickness',
  'block-builder-field-height': 'Height',
  'block-builder-align-left': 'Left',
  'block-builder-align-center': 'Center',
  'block-builder-align-right': 'Right',
  'block-builder-preview-title': 'Preview',
  'block-builder-move-up': 'Move up',
  'block-builder-move-down': 'Move down',
  'block-builder-remove': 'Remove',
  'block-builder-preview-hint':
    'Click an element to edit it, drag it to move it. Indicative preview — browser rendering, not mail client rendering.',
  'block-builder-rebuilds-markup':
    'This block was built by an earlier version of the builder. Applying will rebuild it with the current one, and its rendering may change slightly.',
  'block-builder-discard-confirm':
    'Close without applying? Your changes to this composition will be lost.',
  'block-builder-too-large':
    'This composition is too large to be saved. Remove elements or shorten the texts before applying.',
  'widget-code-disabled':
    'The HTML code block is no longer enabled on this template: this block is kept as is, but can no longer be edited.',
  'save-message-html-code-disabled':
    'Save refused: the HTML code block is not enabled on this template.',
  'save-message-block-builder-disabled':
    'Save refused: the block builder is not enabled on this template.',
  'save-message-html-code-too-large':
    'Save refused: an HTML code block exceeds the maximum size.',
  'save-message-block-builder-too-large':
    'Save refused: a composed block exceeds the maximum size.',
  'save-message-block-builder-state-unreadable':
    'Save refused: a composed block can no longer be read. Delete it, or recompose it, then save again.',
  'save-message-synthetic-content-too-large':
    'Save refused: together, the HTML code and composed blocks of this email exceed the maximum size. Remove some of them.',
  'save-message-preview-too-large': 'Save refused: the email is too large.',
  // Head CSS — a stylesheet for the whole email, gated by the same flag
  'head-css-section-title': 'Custom CSS',
  'head-css-section-hint':
    "Added to the <head> of the exported email. Useful to make markup pasted in an HTML code block responsive. At export, the template's styles are inlined and win over this CSS unless !important.",
  'head-css-section-button': 'Edit the CSS',
  'head-css-not-exported-hint':
    'Not exported for now: this CSS is added to the email only while it contains an HTML code block.',
  'head-css-view-button': 'View the CSS',
  'head-css-read-only-hint':
    'This template no longer allows editing the custom CSS. It is kept as is and still exported with the HTML code blocks; it can only be deleted.',
  'head-css-delete': 'Delete the CSS',
  'head-css-delete-confirm':
    'Delete the custom CSS of this email? This template no longer allows writing it again.',
  'head-css-modal-title': 'Custom CSS (email <head>)',
  'head-css-placeholder':
    'Write your CSS here. It is added to the <head> of the exported email, as written, and is not applied to the template blocks.',
  'head-css-too-large':
    'The CSS is over the __max__ character limit. Shorten it before applying.',
  'save-message-head-css-disabled':
    'Saving refused: custom CSS is not enabled on this template.',
  'save-message-head-css-too-large':
    'Saving refused: the custom CSS is over the maximum size.',
};
