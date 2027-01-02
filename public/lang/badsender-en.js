'use strict';

module.exports = {
  // edit title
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
  'gallery-mailing': 'In this email',
  'gallery-mailing-loading': 'Loading email gallery…',
  'gallery-mailing-empty': 'The email gallery is empty',
  'gallery-template': 'Template gallery',
  'gallery-template-loading': 'Loading template gallery…',
  'gallery-template-empty': 'The template gallery is empty',
  'gallery-remove-image': 'Remove __label__',
  'gallery-remove-image-confirm':
    'Remove "__label__" from the gallery?\n\n' +
    'It disappears from the list. Emails already using it are left untouched.',
  'gallery-request-unconfirmed':
    'The server did not answer in time: the change may or may not have been made. The gallery is reloading to show where it stands.',
  'gallery-remove-image-forbidden':
    'You are not allowed to remove the images of this gallery',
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
  'editor-file-name': 'File name',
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
  'editor-star-points': 'Points',
  'editor-shape-arrow': 'Arrow',
  'editor-shape-star': 'Star',
  'editor-shape-color': 'Shape colour',
  'editor-shape-hint':
    'Add a shape. Once added, click it on the image to change it.',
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
  'editor-more-options': 'More options',
  'editor-stroke': 'Outline',
  'editor-stroke-color': 'Outline colour',
  'editor-stroke-width': 'Outline width (0: none)',
  'editor-text-line-height': 'Line height',
  'editor-text-letter-spacing': 'Letter spacing',
  'editor-text-underline': 'Underline',
  'editor-text-words-hint': 'Enter: new line. Click elsewhere to apply.',
  'editor-align-image': 'Align the layer to the image',
  'editor-align-selection': 'Align the layers to each other',
  'editor-align-left': 'Align left',
  'editor-align-center': 'Centre horizontally',
  'editor-align-right': 'Align right',
  'editor-align-top': 'Align top',
  'editor-align-middle': 'Centre vertically',
  'editor-align-bottom': 'Align bottom',
  'editor-distribute-horizontal': 'Distribute horizontally (3 layers or more)',
  'editor-distribute-vertical': 'Distribute vertically (3 layers or more)',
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
  cancel: 'Cancel',
  upload: 'Save',
  // Reopening the editor on a stored image can only ever add one: the
  // stored name is the md5 of the content, so the original is never
  // overwritten. The button says so rather than leaving it unsaid.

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
  'send-test-error': 'An error occurred while sending the email :(',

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
    'An error occurred while fetching saved blocks.',
  'personalized-blocks-loading': 'Loading saved blocks…',
  'personalized-blocks-empty': 'No saved blocks for this template.',
  'personalized-blocks-empty-search': 'No results found for your search.',
  'personalized-blocks-search-placeholder': 'Search a block…',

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
  'confirm-delete-block': 'Are you sure you want to delete the saved block:',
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
  'Save block to library': 'Save this block',
  'Translate block': 'Translate block',

  // Image toolbar (tmpl/img-wysiwyg.tmpl.html)
  'Remove Image': 'Remove image',
  'Edit image': 'Edit image',

  // Comments
  'Comment block': 'Comment this block',
  'block-tool-comment': 'Comment',
  'panel-rail-label': 'Panels',
  // The left bar (js/ext/left-bar.js) and the left of the top bar.
  'Back to mailings list': 'Back to the emails list',
  'topbar-rename': 'Rename the email',
  'left-bar-label': 'Email tools',
  'left-bar-blocks': 'Blocks',
  'left-bar-images': 'Images',
  'left-bar-settings': 'Settings',
  'left-bar-template-blocks': 'Template blocks',
  'left-bar-saved-blocks': 'Saved',
  'left-bar-content': 'Content',
  'left-bar-styles': 'Styles',
  'left-bar-block-search': 'Search...',
  'left-bar-block-search-empty': 'No block matches this search.',
  'left-bar-add-block': 'Add __label__',
  'left-bar-edit-block': 'Edit __label__',
  'left-bar-delete-block': 'Delete __label__',
  'topbar-export': 'Export',
  'topbar-preview-label': 'Preview',
  'topbar-save-readonly': 'Read only: you cannot edit this email.',
  'panel-rail-unresolved-one': '1 unresolved comment',
  'panel-rail-unresolved': '__count__ unresolved comments',
  'panel-rail-blocking-one': '__count__ issue(s) to fix, 1 blocking',
  'panel-rail-blocking': '__count__ issue(s) to fix, __blocking__ blocking',
  'panel-rail-ready': 'Ready to go',
  'panel-rail-not-run-one': '1 check not run',
  'panel-rail-not-run': '__count__ checks not run',
  'panel-rail-stale': 'results from before your last changes',
  'comments-title': 'Comments',
  'comments-loading': 'Loading comments...',
  'comments-empty': 'No comments yet',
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
  'comments-no-block-selected': 'No block',
  'comments-context-block': 'Comment on',
  'comments-context-clear': 'Switch to global comment',
  'comments-show-all': 'Show all',
  'comments-placeholder': 'Write a comment...',
  'comments-add': 'Add',
  'comments-save': 'Save',
  'comments-cancel': 'Cancel',
  'comments-edit': 'Edit',
  'confirm-dialog-confirm': 'Confirm',
  'confirm-dialog-cancel': 'Cancel',
  'confirm-dialog-delete': 'Delete',
  'confirm-dialog-remove': 'Remove',
  'confirm-dialog-discard': 'Discard',
  'confirm-dialog-reload': 'Reload',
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
  'comments-anonymous': 'Anonymous',
  'comments-whole-email': 'Whole email',
  'comments-approval-lifted':
    "Approval lifted by __name__'s comment. The email must be approved again.",
  'comments-approval-held': 'Approval on hold: a blocking comment is open.',
  'comments-withdraw-approval': 'Withdraw the approval',
  'comments-retry': 'Retry',
  'comments-empty-block': 'No comment on this block.',
  'comments-select-invite': 'Select a block',
  'comments-resolved-count-one': '1 resolved comment',
  'comments-resolved-count': '__count__ resolved comments',
  'comments-approved-the-email': 'approved the email',
  'comments-details': "Details of __name__'s resolved comment",
  'comments-load-failed': "Couldn't load the comments",
  'comments-stale': 'The comments no longer update.',
  'comments-target': 'On',
  'comments-type': 'Type',
  'comments-priority': 'Priority',
  'comments-approve-email': 'Approve the email',
  'comments-mention-list': 'People to mention',
  'comments-mention-count-one': '1 person to mention',
  'comments-mention-count': '__count__ people to mention',
  'comments-approved-badge': 'Approved',
  'comments-withdraw-confirm': 'Withdraw the approval of this email?',
  'comments-withdrawn': 'Approval withdrawn',
  // The place of a block in its name, « Content · block 3 », in the three
  // right panels (ext/comments/comments-blocks.js).
  'comments-block-place': 'block __place__',
  'comments-new-one': '1 new comment · Show',
  'comments-new': '__count__ new comments · Show',
  'comments-rail-marker-one': '1 unresolved comment on the block __block__',
  'comments-rail-marker':
    '__count__ unresolved comments on the block __block__',
  'comments-decision-approve': 'Approve',
  'comments-decision-approve-default-text': 'Ready to send',
  'comments-approve-blocked':
    'A blocking comment is open. Resolve it before approving the email.',
  'comments-approve-forbidden': 'You may not approve this email.',
  'comments-approval-edit-forbidden':
    'You may no longer approve: this approval can no longer be edited.',
  'comments-approval-no-reply': 'An approval takes no reply.',
  'comments-approval-posted': 'You approved the email',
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
  'saved-block-origin-composed-tooltip': 'Opens in the Block Builder',
  'widget-block-builder-compose': 'Compose a block',
  'block-builder-tool-compose': 'Compose block',
  'widget-block-builder-disabled':
    'The block builder is no longer enabled on this template: this block is kept as is, but can no longer be edited.',
  'block-builder-modal-title': 'Compose a block',
  'block-builder-add': 'Add',
  'block-builder-drop-here': 'Drag an element here or click one in the palette',
  'block-builder-starter-text': 'Type your text…',
  'block-builder-starter-button': 'Your button',
  'block-builder-rows': 'Rows',
  'block-builder-row-label': 'Row __n__ · __count__ columns — __first__',
  'block-builder-row-label-one': 'Row __n__ · 1 column — __first__',
  'block-builder-row-label-empty': 'Row __n__ · __count__ columns — empty',
  'block-builder-row-label-empty-one': 'Row __n__ · 1 column — empty',
  'block-builder-column-width': 'Column __n__ width',
  'block-builder-row-layout': 'Widths and gutters (desktop), in px',
  'block-builder-column-label': 'Column __n__',
  'block-builder-gutter-label': 'Gutter __n__',
  'block-builder-gutter-width': 'Gutter __n__ width',
  'block-builder-stack-spacing': 'Spacing when stacked (mobile)',
  'block-builder-elements-folded':
    '__count__ elements moved to column __column__.',
  'block-builder-elements-folded-one': '1 element moved to column __column__.',
  'block-builder-move-row-up': 'Move the row up',
  'block-builder-move-row-down': 'Move the row down',
  'block-builder-duplicate-row': 'Duplicate the row',
  'block-builder-delete-row': 'Delete the row',
  'block-builder-element-blank': 'empty',
  'block-builder-blank-elements':
    '__count__ empty elements — no text, no image or no label — will not be sent.',
  'block-builder-blank-elements-one':
    'An empty element — no text, no image or no label — will not be sent.',
  'block-builder-row-more': '+__count__',
  'block-builder-row-title': 'Row __n__',
  'block-builder-row-settings': 'Row settings',
  'block-builder-add-into': 'Add into',
  'block-builder-add-row': 'Add a row',
  'block-builder-row-limit': 'A block holds at most __max__ rows.',
  'block-builder-row-limit-reached': '__max__ rows at most',
  'block-builder-too-many-rows':
    'This composition has more than __max__ rows and could not be read back. Remove rows before applying.',
  'block-builder-structure': 'Row structure',
  'block-builder-structure-full': 'One column',
  'block-builder-structure-halves': 'Two equal columns',
  'block-builder-structure-two-thirds-left': 'Two thirds left, one third right',
  'block-builder-structure-two-thirds-right':
    'One third left, two thirds right',
  'block-builder-structure-thirds': 'Three equal columns',
  'block-builder-structure-quarters': 'Four equal columns',
  'block-builder-elements': 'Elements',
  'block-builder-elements-column': 'Row __row__ · Column __column__',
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
  'save-message-block-builder-not-permitted':
    'Save refused: your role does not allow composing a block or changing a composed one. Undo the change to that block, or ask an administrator to change your role.',
  'save-message-block-builder-stale':
    'Save refused: a composed block was changed since this email was opened. Reload the email? Your unsaved changes will be lost.',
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
  // Quality control (ext/quality)
  'Quality control': 'Quality control',
  // Prefixed: this dictionary is merged with Mosaico's, where a bare
  // "Error" or "Copy" would collide.
  'quality-action-cancel': 'Cancel',
  'quality-action-close': 'Close',
  'quality-action-ignore': 'Ignore',
  'quality-ignore-locked':
    'You are not allowed to ignore a finding on this email',
  'quality-action-undo': 'Undo',
  // The editor's own undo button (undomanager/undomain.js).
  Undo: 'Undo',
  'quality-severity-error': 'Error',
  'quality-severity-warning': 'Warning',
  'quality-severity-info': 'Info',
  'quality-severity-not-run': 'Not run',
  'quality-severity-passed': 'Check passed',
  'quality-group-errors': 'Errors',
  'quality-group-warnings': 'Warnings',
  'quality-group-infos': 'Infos',
  'quality-group-not-run': 'Not run',
  'quality-group-passed': 'Passed',
  'quality-group-ignored': 'Ignored',
  'quality-category-technical': 'Technical',
  'quality-category-content': 'Content',
  'quality-category-accessibility': 'Accessibility',
  'quality-category-copy': 'Copy',
  'quality-category-performance': 'Performance',
  'quality-run': 'Run the checks',
  'quality-run-stop': 'Stop the checks',
  'quality-send-a-test': 'Send a test',
  'quality-ready-to-run': '__count__ checks ready to run',
  'quality-ready-to-run-one': '1 check ready to run',
  'quality-ready-to-run-text':
    'Links, images, weight, accessibility, writing and code. Links and images are checked online.',
  'quality-not-ready': 'Not ready: __count__ issues to fix',
  'quality-blocking-text-one':
    'While the blocking issue remains, the email can be neither downloaded nor sent to the ESP.',
  'quality-blocking-text':
    'While the blocking issues remain, the email can be neither downloaded nor sent to the ESP.',
  'quality-not-ready-text':
    'Nothing stops downloading the email or sending a test.',
  'quality-not-run-title': 'A check could not run',
  'quality-not-run-text': 'Run the checks again to judge the whole email.',
  'quality-not-ready-one': 'Not ready: 1 issue to fix',
  'quality-blocking-suffix-one': ', 1 blocking',
  'quality-blocking-suffix': ', __count__ blocking',
  'quality-recipients': 'Recipients',
  'quality-recipients-placeholder': 'Address or list…',
  'quality-recipient-remove': 'Remove __name__',
  'quality-test-sent': 'Test sent to __count__ recipients at __when__.',
  'quality-send-test': 'Send the test',
  'sending-test-mails': 'Sending test mail…',
  'quality-send-again': 'Send again',
  'quality-share-definitive':
    'Turning a link off is for good: it will no longer work.',
  'quality-recipients-help':
    'Type an address then Enter, or the name of a saved list.',
  'quality-test-sent-one': 'Test sent to 1 recipient at __when__.',
  'quality-recipient-remove-list': 'Remove the list __name__',
  'quality-recipients-invalid': '« __value__ » is not an email address.',
  'quality-recipients-count-one': '1 recipient.',
  'quality-recipients-count': '__count__ recipients.',
  'quality-share-definitive-short': 'For good, the link will no longer work.',
  'quality-share-revoked': 'Link turned off.',
  'quality-test-sent-subject': 'Subject: “__subject__”.',
  'quality-test-failed-one': '1 address could not receive the test: __list__.',
  'quality-test-failed':
    '__count__ addresses could not receive the test: __list__.',
  'quality-recipients-list-replaced': 'List __previous__ replaced by __name__.',
  'Add comment': 'Add comment',
  'Saved list of addresses': 'Saved list of addresses',
  'quality-ready-title': 'Ready to go',
  'quality-stale-ready-title': 'Nothing to fix at the last run',
  'quality-ready-text-one': '1 check run at __when__. No errors or warnings.',
  'quality-ready-text':
    '__count__ checks run at __when__. No errors or warnings.',
  'quality-ready-infos-one': '1 info to read if you wish.',
  'quality-ready-infos': '__count__ infos to read if you wish.',
  'send-test-banner-issues-one':
    'The email is not ready yet (1 point to fix). You can send a test anyway.',
  'send-test-banner-issues':
    'The email is not ready yet (__count__ points to fix). You can send a test anyway.',
  'send-test-banner-one-blocking':
    'The email is not ready yet (1 blocking point to fix). You can send a test anyway.',
  'send-test-banner-blocking-one':
    'The email is not ready yet (__count__ points to fix, 1 of them blocking). You can send a test anyway.',
  'send-test-banner-blocking':
    'The email is not ready yet (__count__ points to fix, __blocking__ of them blocking). You can send a test anyway.',
  'send-test-banner-not-run-one':
    'A check could not run. You can send a test anyway.',
  'send-test-banner-not-run':
    '__count__ checks could not run. You can send a test anyway.',
  'send-test-banner-stale': 'These results date from before your last changes.',
  'send-test-banner-can-send': 'You can still send a test.',
  'send-test-banner-rerun': 'Re-run the checks',
  'send-test-banner-see-checks': 'See the checks',
  'send-test-banner-see-results': 'See the results',
  'quality-badge-stale': 'Re-run needed',
  '__count__ checks not run': '__count__ checks not run',
  '__count__ ignored findings': '__count__ ignored findings',
  'The results date from before your last changes':
    'The results date from before your last changes',
  'This check was cancelled': 'This check was cancelled',
  'Too many checks in a short time: try again in a few minutes':
    'Too many checks in a short time: try again in a few minutes',
  'The links and images could not be checked':
    'The links and images could not be checked',
  'The block could not be shown': 'The block could not be shown',
  'Link not filled in: __label__': 'Link not filled in: __label__',
  'Clickable image has no link': 'Clickable image has no link',
  'Image not replaced': 'Image not replaced',
  'Template sample image not replaced': 'Template sample image not replaced',
  'Missing Outlook background image': 'Missing Outlook background image',
  'Missing mobile background image': 'Missing mobile background image',
  'Exported HTML weighs __size__ KB: keep it under __max__, Gmail clips emails over 102 KB once the ESP adds its tracking':
    'Exported HTML weighs __size__ KB: keep it under __max__, Gmail clips emails over 102 KB once the ESP adds its tracking',
  'Exported HTML weighs __size__ KB, over the limit of __max__ set for your emails. Gmail will also clip it, as it does every email over 102 KB: the footer and the open tracking pixel will be hidden behind "Message clipped"':
    'Exported HTML weighs __size__ KB, over the limit of __max__ set for your emails. Gmail will also clip it, as it does every email over 102 KB: the footer and the open tracking pixel will be hidden behind "Message clipped"',
  'Exported HTML weighs __size__ KB: Gmail will clip this email, as it does every email over 102 KB; the footer and the open tracking pixel will be hidden behind "Message clipped"':
    'Exported HTML weighs __size__ KB: Gmail will clip this email, as it does every email over 102 KB; the footer and the open tracking pixel will be hidden behind "Message clipped"',
  'Required tracking parameters missing: __keys__': 'Missing: __keys__',
  'Test email': 'Test email',
  'quality-panel-title': 'Test email',
  'Run quality checks': 'Run quality checks',
  Blocking: 'Blocking',
  'This email cannot leave yet': 'This email cannot leave yet',
  'Your company made these checks blocking: fix them before downloading or sending the email.':
    'Your company made these checks blocking: fix them before downloading or sending the email.',
  'See in the quality control': 'See in the quality control',
  'The export goes on once they are checked, within about __seconds__ seconds.':
    'The export goes on once they are checked, within about __seconds__ seconds.',
  'The links and images could not be checked: check them yourself before the email leaves.':
    'The links and images could not be checked: check them yourself before the email leaves.',
  'quality-gate-too-frequent':
    'Too many checks in a short time: try again in a few minutes.',
  'The quality checks of this email are still running: wait for them to finish':
    'The quality checks of this email are still running: wait for them to finish',
  '__count__ checks turned off by your company or this template':
    '__count__ checks turned off by your company or this template',
  'Running checks…': 'Running checks…',
  'Running…': 'Running…',
  'Re-run': 'Re-run',
  '__count__ errors': '__count__ errors',
  '__count__ warnings': '__count__ warnings',
  '__count__ infos': '__count__ infos',
  '__count__ checks passed': '__count__ checks passed',
  '__count__ issues': '__count__ issues',
  '__count__ issues to fix: open the quality control':
    '__count__ issues to fix: open the quality control',
  'Go to block': 'Go to block',
  'This check could not run': 'This check could not run',
  'Required tracking parameters': 'Tracking parameters',
  'All required tracking parameters are filled in':
    'All required tracking parameters are filled in',
  'quality-title-links': 'Links',
  'Every link has a destination': 'Every link has a destination',
  'Clickable images': 'Clickable images',
  'Every clickable image has a link': 'Every clickable image has a link',
  'quality-title-images': 'Images',
  'Every image has been replaced': 'Every image has been replaced',
  'Background images': 'Background images',
  'Every background image turned on is set':
    'Every background image turned on is set',
  'Email weight': 'Email weight',
  'Exported HTML weighs __size__ KB, under the __max__ limit':
    'Exported HTML weighs __size__ KB, under the __max__ limit',
  'Link addresses': 'Link addresses',
  'Every link address is well formed': 'Every link address is well formed',
  'Link URL contains a space: __url__': 'Link URL contains a space: __url__',
  'Link URL misses http:// or https://: __url__':
    'Link URL misses http:// or https://: __url__',
  'Link URL is not a full address: __url__':
    'Link URL is not a full address: __url__',
  'Link URL has an unknown protocol: __url__':
    'Link URL has an unknown protocol: __url__',
  'Email link has no valid address: __url__':
    'Email link has no valid address: __url__',
  'Phone link has no valid number: __url__':
    'Phone link has no valid number: __url__',
  'Addresses shown as link text': 'Addresses shown as link text',
  'No link shows an address as its text':
    'No link shows an address as its text',
  'Link text is an address (__label__): once the ESP rewrites links for tracking, it no longer matches its destination and can look like phishing':
    'Link text is an address (__label__): once the ESP rewrites links for tracking, it no longer matches its destination and can look like phishing',
  'Link domains': 'Link domains',
  'No link points to a suspicious domain':
    'No link points to a suspicious domain',
  'Link address hides an identity before its domain: __host__':
    'Link address hides an identity before its domain: __host__',
  'Link points to an IP address instead of a domain: __host__':
    'Link points to an IP address instead of a domain: __host__',
  'Link points to a test environment: __host__':
    'Link points to a test environment: __host__',
  'Link points to an example domain: __host__':
    'Link points to an example domain: __host__',
  'Public URL shortener: __host__': 'Public URL shortener: __host__',
  'Domain extension often used for spam: __host__':
    'Domain extension often used for spam: __host__',
  'Internationalized domain, check it is the expected one: __host__':
    'Internationalized domain, check it is the expected one: __host__',
  'Secure addresses': 'Secure addresses',
  'Every link and image uses https': 'Every link and image uses https',
  'Link is not secure (http): __url__': 'Link is not secure (http): __url__',
  'Image is not secure (http) and may not load: __url__':
    'Image is not secure (http) and may not load: __url__',
  'Linked images': 'Linked images',
  'Every linked image has an alternative text':
    'Every linked image has an alternative text',
  'Linked image has no alternative text: screen readers announce a link with no name':
    'Linked image has no alternative text: screen readers announce a link with no name',
  'Alternative texts': 'Alternative texts',
  'Alternative texts look like descriptions':
    'Alternative texts look like descriptions',
  'Alternative text is an address: __alt__':
    'Alternative text is an address: __alt__',
  'Alternative text looks like a file name: __alt__':
    'Alternative text looks like a file name: __alt__',
  'Alternative text is too long (__count__ characters): keep it to a short description':
    'Alternative text is too long (__count__ characters): keep it to a short description',
  'Readable text': 'Readable text',
  'The email has text to read when images are blocked':
    'The email has text to read when images are blocked',
  'The email has almost no text besides its images (__count__ characters): with images blocked, nothing can be read':
    'The email has almost no text besides its images (__count__ characters): with images blocked, nothing can be read',
  'Image formats': 'Image formats',
  'Every image uses a format email clients show':
    'Every image uses a format email clients show',
  'Images whose address has an extension use formats email clients show. __count__ image(s) without an extension not checked: the server reads them only while an image check (weight, total weight or dimensions) is on':
    'Images whose address has an extension use formats email clients show. __count__ image(s) without an extension not checked: the server reads them only while an image check (weight, total weight or dimensions) is on',
  'Image format not shown by every email client (__format__): prefer JPG, PNG or GIF':
    'Image format not shown by every email client (__format__): prefer JPG, PNG or GIF',
  'quality-title-subject': 'Subject',
  'The subject is filled in and __count__ characters long':
    'The subject is filled in and __count__ characters long',
  'No subject': 'No subject',
  'Subject too long (__count__ characters): inboxes cut it, keep it under __max__':
    'Subject too long (__count__ characters): inboxes cut it, keep it under __max__',
  'Long subject (__count__ characters): ideally under __max__, it may be cut on mobile':
    'Long subject (__count__ characters): ideally under __max__, it may be cut on mobile',
  'Subject starts like a reply or a forward (__prefix__) without being one':
    'Subject starts like a reply or a forward (__prefix__) without being one',
  'Subject mostly in capital letters': 'Subject mostly in capital letters',
  'Subject repeats punctuation (!!, ??, $$)':
    'Subject repeats punctuation (!!, ??, $$)',
  'Subject has more than one emoji': 'Subject has more than one emoji',
  'quality-title-preheader': 'Preheader',
  'The preheader is filled in and __count__ characters long':
    'The preheader is filled in and __count__ characters long',
  'No preheader: inboxes show the first words of the body instead':
    'No preheader: inboxes show the first words of the body instead',
  'The preheader repeats the subject: inboxes show the same words twice':
    'The preheader repeats the subject: inboxes show the same words twice',
  'Preheader too long (__count__ characters): inboxes cut it well before':
    'Preheader too long (__count__ characters): inboxes cut it well before',
  'Long preheader (__count__ characters): its end will rarely be seen':
    'Long preheader (__count__ characters): its end will rarely be seen',
  'Personalization tags': 'Personalization tags',
  'Every personalization tag is closed': 'Every personalization tag is closed',
  'Personalization tag not closed (__token__): __excerpt__':
    'Personalization tag not closed (__token__): __excerpt__',
  'Personalization tag not closed in the subject (__token__): __excerpt__':
    'Personalization tag not closed in the subject (__token__): __excerpt__',
  'Personalization tag not closed in the preheader (__token__): __excerpt__':
    'Personalization tag not closed in the preheader (__token__): __excerpt__',
  'Unbalanced %% (__excerpt__): a personalization tag left open, or a doubled percent sign':
    'Unbalanced %% (__excerpt__): a personalization tag left open, or a doubled percent sign',
  'Unbalanced %% in the subject (__excerpt__): a personalization tag left open, or a doubled percent sign':
    'Unbalanced %% in the subject (__excerpt__): a personalization tag left open, or a doubled percent sign',
  'Unbalanced %% in the preheader (__excerpt__): a personalization tag left open, or a doubled percent sign':
    'Unbalanced %% in the preheader (__excerpt__): a personalization tag left open, or a doubled percent sign',
  'Empty blocks': 'Empty blocks',
  'Every block shows something': 'Every block shows something',
  'Empty block: it shows no text and no image':
    'Empty block: it shows no text and no image',
  'Capital letters': 'Capital letters',
  'No long passage is written in capital letters':
    'No long passage is written in capital letters',
  'Long passage in capital letters (__count__ words): __excerpt__':
    'Long passage in capital letters (__count__ words): __excerpt__',
  'Preheader still the sample text of the template: __text__':
    'Preheader still the sample text of the template: __text__',
  'Font size': 'Font size',
  'No text was set under __min__ px, or __minHeaderFooter__ px in the header and footer':
    'No text was set under __min__ px, or __minHeaderFooter__ px in the header and footer',
  'Text set to __size__ px, under the __min__ px that reads comfortably: __text__':
    'Text set to __size__ px, under the __min__ px that reads comfortably: __text__',
  'Hidden text': 'Hidden text',
  'No text is hidden': 'No text is hidden',
  'Hidden text: filters read hidden content as an attempt to fool them: __text__':
    'Hidden text: filters read hidden content as an attempt to fool them: __text__',
  'Colour contrast': 'Colour contrast',
  'Every coloured text reads against its background':
    'Every coloured text reads against its background',
  'Text almost invisible on its background (__ratio__:1): __text__':
    'Text almost invisible on its background (__ratio__:1): __text__',
  'Contrast too low (__ratio__:1): __required__:1 at least, __ideal__:1 ideally: __text__':
    'Contrast too low (__ratio__:1): __required__:1 at least, __ideal__:1 ideally: __text__',
  'Text layout': 'Text layout',
  'No text is justified, overlaps or is centred at length':
    'No text is justified, overlaps or is centred at length',
  'Justified text: word gaps get harder to read: __text__':
    'Justified text: word gaps get harder to read: __text__',
  'Line height under __min__ (__ratio__): the lines overlap: __text__':
    'Line height under __min__ (__ratio__): the lines overlap: __text__',
  'Line height of __ratio__: under the minimum of __min__ set for your emails: __text__':
    'Line height of __ratio__: under the minimum of __min__ set for your emails: __text__',
  'Centred text over about three lines is hard to read: align long texts to the left':
    'Centred text over about three lines is hard to read: align long texts to the left',
  'Visible links': 'Visible links',
  'Every link stands out from the text around it':
    'Every link stands out from the text around it',
  'Link neither underlined nor coloured differently from its text: __label__':
    'Link neither underlined nor coloured differently from its text: __label__',
  'quality-title-headings': 'Headings',
  'Headings are filled in and follow each other':
    'Headings are filled in and follow each other',
  'Empty heading (__tag__)': 'Empty heading (__tag__)',
  'Heading level skipped: __from__ followed by __to__':
    'Heading level skipped: __from__ followed by __to__',
  'Repeated alternative texts': 'Repeated alternative texts',
  'No alternative text repeats the text next to it':
    'No alternative text repeats the text next to it',
  'Alternative text repeats the text next to the image: __alt__':
    'Alternative text repeats the text next to the image: __alt__',
  'quality-title-emojis': 'Emojis',
  'Emojis sit at the end of sentences': 'Emojis sit at the end of sentences',
  'Several emojis in a row: screen readers read each name':
    'Several emojis in a row: screen readers read each name',
  'Emoji in the middle of a sentence: screen readers read its name there':
    'Emoji in the middle of a sentence: screen readers read its name there',
  'Forbidden code': 'Forbidden code',
  'No code the email clients refuse': 'No code the email clients refuse',
  'Code that email clients never run, and filters distrust: __code__':
    'Code that email clients never run, and filters distrust: __code__',
  'HTML structure': 'HTML structure',
  'The code of HTML code blocks is well formed':
    'The code of HTML code blocks is well formed',
  'Tag never closed in the HTML code: <__tag__>':
    'Tag never closed in the HTML code: <__tag__>',
  'Closing tag with no opening one in the HTML code: </__tag__>':
    'Closing tag with no opening one in the HTML code: </__tag__>',
  'Tag closed in the wrong order in the HTML code: <__tag__>':
    'Tag closed in the wrong order in the HTML code: <__tag__>',
  'Email-safe code': 'Email-safe code',
  'The code of HTML code blocks only uses what email clients support':
    'The code of HTML code blocks only uses what email clients support',
  'HTML code uses what some email clients ignore: __features__':
    'HTML code uses what some email clients ignore: __features__',
  'Addresses and colours in HTML code': 'Addresses and colours in HTML code',
  'The HTML code uses full addresses and valid colours':
    'The HTML code uses full addresses and valid colours',
  'Relative address in the HTML code, it only works on its original site: __urls__':
    'Relative address in the HTML code, it only works on its original site: __urls__',
  'Address without protocol in the HTML code (//…), some email clients cannot open it: __urls__':
    'Address without protocol in the HTML code (//…), some email clients cannot open it: __urls__',
  'Colour an email client cannot read in the HTML code: __colors__':
    'Colour an email client cannot read in the HTML code: __colors__',
  'Send a test': 'Send a test',
  'The quality checks have not run on this version yet':
    'The quality checks have not run on this version yet',
  'The saved lists of addresses could not be loaded':
    'The saved lists of addresses could not be loaded',
  'Stop ignoring': 'Stop ignoring',
  'Ignored: __title__': 'Ignored: __title__',
  'The change could not be saved': 'The change could not be saved',
  'Broken links': 'Broken links',
  'Links checked: __count__, all answer':
    'Links checked: __count__, all answer',
  'Broken link (__status__): __label__': 'Broken link (__status__): __label__',
  'Link to a domain that does not exist: __label__':
    'Link to a domain that does not exist: __label__',
  'Link did not answer in time, check it by hand: __label__':
    'Link did not answer in time, check it by hand: __label__',
  'Link could not be checked (__status__), check it by hand: __label__':
    'Link could not be checked (__status__), check it by hand: __label__',
  'Link could not be checked, check it by hand: __label__':
    'Link could not be checked, check it by hand: __label__',
  'Image weight': 'Image weight',
  'Images checked: __count__, each under __max__':
    'Images checked: __count__, each under __max__',
  'Image could not be downloaded: the export will leave it out (__name__)':
    'Image could not be downloaded: the export will leave it out (__name__)',
  'Heavy GIF (__size__ KB): keep it under __max__':
    'Heavy GIF (__size__ KB): keep it under __max__',
  'Heavy image (__size__ KB): keep it under __max__':
    'Heavy image (__size__ KB): keep it under __max__',
  'Heavy GIF (at least __size__ KB): keep it under __max__':
    'Heavy GIF (at least __size__ KB): keep it under __max__',
  'Heavy image (at least __size__ KB): keep it under __max__':
    'Heavy image (at least __size__ KB): keep it under __max__',
  'Total image weight': 'Total image weight',
  'Images weigh __size__ KB in all, under __max__':
    'Images weigh __size__ KB in all, under __max__',
  'Images weigh __size__ KB in all: over __max__':
    'Images weigh __size__ KB in all: over __max__',
  '__size__ KB': '__size__ KB',
  '__size__ MB': '__size__ MB',
  'Image dimensions': 'Image dimensions',
  'No image is much larger than it is shown':
    'No image is much larger than it is shown',
  'Image is __width__ px wide, shown at __shown__ px':
    'Image is __width__ px wide, shown at __shown__ px',
  'Blocklisted domains': 'Blocklisted domains',
  'No link points to a blocklisted domain':
    'No link points to a blocklisted domain',
  'Domain on a blocklist (__lists__), filters may send the email to spam: __domain__':
    'Domain on a blocklist (__lists__), filters may send the email to spam: __domain__',
  'Domain could not be checked against the blocklists: __domain__':
    'Domain could not be checked against the blocklists: __domain__',
  'Checking links and images…': 'Checking links and images…',
  'Dangerous links': 'Dangerous links',
  'Google lists none of the links as dangerous':
    'Google lists none of the links as dangerous',
  'Google lists this link as phishing: __label__':
    'Google lists this link as phishing: __label__',
  'Google lists this link as malware: __label__':
    'Google lists this link as malware: __label__',
  'Google lists this link as unwanted software: __label__':
    'Google lists this link as unwanted software: __label__',
  'Google lists this link as unsafe: __label__':
    'Google lists this link as unsafe: __label__',
  'Google could not check this link, check it by hand: __label__':
    'Google could not check this link, check it by hand: __label__',
  'quality-share-title': 'Preview link',
  'Anyone with the link sees the last saved version of the email, without an account.':
    'Anyone with the link sees the last saved version of the email, without an account.',
  'quality-share-valid-for': 'Valid for',
  '1 day': '1 day',
  '__count__ days': '__count__ days',
  'Create a link': 'Create a link',
  'Preview link': 'Preview link',
  'gallery-upload-title': 'Drop your images here',
  'gallery-upload-hint': 'or click to browse',
  'upload-heavy-image': 'This image weighs {size} MB: aim for 1 MB at most',
  'quality-share-line-created': 'Created __created__',
  'quality-share-line-by': 'By __name__',
  'quality-share-line-until': 'Valid until __date__',
  'quality-share-copied': 'Copied',
  'Copy it now: it will not be shown again.':
    'Copy it now: it will not be shown again.',
  'Active links': 'Active links',
  'quality-share-turn-off': 'Turn off the link',
  'quality-share-turn-off-confirm':
    'Turn this link off? It will stop working, and it cannot be turned back on.',
  'The link could not be created': 'The link could not be created',
  'Copy failed: select the link and copy it':
    'Copy failed: select the link and copy it',
  'The link could not be turned off': 'The link could not be turned off',
  'quality-share-copy': 'Copy',
  'Created __created__ by __name__, until __date__':
    'Created __created__ by __name__, until __date__',
  'Created __created__, until __date__': 'Created __created__, until __date__',
  'Turn off the link: __link__': 'Turn off the link: __link__',
  'quality-share-expired': 'Created __created__, expired since __date__',
  'quality-share-expired-by':
    'Created __created__ by __name__, expired since __date__',
  'quality-share-expired-links': 'Expired links',
  'This email already has __count__ active links: turn one off first':
    'This email already has __count__ active links: turn one off first',
  'Copy the link: __link__': 'Copy the link: __link__',
  'The link could not be copied': 'The link could not be copied',
  'The links could not be loaded': 'The links could not be loaded',

  // text generation (epic #1163)
  // AI panel, « Actions IA » (ADR 0010)
  'right-panel-close': 'Close the panel',
  'ai-panel-back': 'Back to the actions',
  'ai-panel-correct-field': 'Correct this field',
  'ai-panel-correct-block': 'Correct this block',
  'ai-panel-correct-email': 'Correct the whole email',
  'ai-panel-correct-field-desc': 'Spelling and grammar of the field',
  'ai-panel-correct-block-desc': 'The text fields of the block',
  'ai-panel-correct-block-desc-count': 'The __count__ text fields of the block',
  'ai-panel-correct-block-desc-count-one': 'The text field of the block',
  'ai-panel-correct-email-desc': 'Spelling and grammar, block by block',
  'ai-panel-subject-desc': 'Three proposals from the content',
  'ai-panel-preheader-desc': 'Consistent with the subject',
  'ai-panel-list-note': 'Nothing changes in the email without your consent.',
  'ai-panel-accept-all-count': 'Accept all (__count__)',
  'ai-panel-done': 'Done',
  'ai-panel-current-subject': 'Current subject',
  'ai-panel-current-preheader': 'Current preheader',
  'ai-panel-current-subject-empty': 'No subject yet',
  'ai-panel-current-preheader-empty': 'No preheader yet',
  'ai-panel-review': 'Review',
  'ai-panel-analysis-done': 'Analysis finished',
  'ai-panel-tally-corrections': 'Corrections',
  'ai-panel-tally-accepted': 'Accepted',
  'ai-panel-tally-ignored': 'Ignored',
  'ai-panel-tally-stale': 'Not applied: the text changed since the analysis',
  'ai-panel-tally-sample': 'Fields still holding sample text',
  'ai-panel-tally-too-long': 'Fields over 5,000 characters',
  'ai-panel-tally-dropped': 'Corrections left out: they touched formatting',
  'ai-panel-analysis-stopped': 'Analysis stopped',
  'ai-panel-tally-accepted-one': 'Accepted',
  'ai-panel-tally-ignored-one': 'Ignored',
  'ai-panel-tally-stale-one':
    'Not applied: the text changed since the analysis',
  'ai-panel-tally-sample-one': 'Field still holding sample text',
  'ai-panel-tally-too-long-one': 'Field over 5,000 characters',
  'ai-panel-tally-dropped-one': 'Correction left out: it touched formatting',
  'ai-panel-tally-not-analysed-one': 'Block not analysed',
  'ai-panel-tally-not-analysed': 'Blocks not analysed',
  'ai-panel-tally-failed-one': 'Block that failed',
  'ai-panel-tally-failed': 'Blocks that failed',
  'ai-panel-blocks-count-zero': '0 blocks',
  'ai-panel-blocks-count-one': '1 block',
  'ai-panel-blocks-count': '__count__ blocks',
  'ai-panel-fields-read-zero': '0 fields read',
  'ai-panel-fields-read-one': '1 field read',
  'ai-panel-fields-read': '__count__ fields read',
  'ai-panel-title': 'AI actions',
  'ai-panel-action-subject': 'Generate the subject',
  'ai-panel-action-preheader': 'Generate the preheader',
  'ai-panel-copy-only':
    'No field in this email: the proposal will be for you to copy into your sending platform.',
  'ai-panel-select-invite': 'Select a block or a field',
  'ai-panel-no-subject':
    'The preheader complements it: better start with the subject.',
  'ai-panel-no-subject-title': 'This email has no subject yet',
  'ai-panel-left-aside': 'Left aside',
  'ai-panel-rewrites-one-by-one': 'Rewrites are accepted one by one.',
  'ai-panel-subject-first': 'Generate the subject first',
  'ai-panel-preheader-anyway': 'Generate the preheader anyway',
  'ai-panel-next-preheader': 'Generate preheader',
  'ai-panel-loading': 'Generating…',
  'ai-panel-action-correct': 'Correct',
  'ai-panel-target': 'Target',
  'ai-panel-target-subject': 'Subject',
  'ai-panel-target-preheader': 'Preheader',
  // The mailbox summary simulation (ADR 0042).
  'ai-panel-action-mailbox-summary': 'Simulate the email client summaries',
  'ai-panel-mailbox-summary-desc':
    'What Apple Mail, Gmail and Outlook would keep of the email',
  'mailbox-summary-run': 'Run the simulation',
  'mailbox-summary-running': 'Simulating… It may take a minute.',
  'mailbox-summary-empty-email':
    'This email has no text yet: add some content before running the simulation.',
  'mailbox-summary-done': 'Simulation ready.',
  'mailbox-summary-warning':
    'A simulation, based on what email clients publish about their summaries: the real summary varies from one recipient to another and changes without notice.',
  'mailbox-summary-no-action': 'No action understood',
  'mailbox-summary-understood-action': 'Action understood:',
  'mailbox-summary-unread': 'What email clients do not read (__count__)',
  'mailbox-summary-facts-at-risk':
    'Advice to help email clients understand the email',
  'mailbox-summary-at-risk-count': '__count__ facts may be lost',
  'mailbox-summary-at-risk-count-one': '1 fact may be lost',
  'mailbox-summary-see-advice': 'See the advice',
  'mailbox-summary-summary': 'Summary',
  'mailbox-summary-copilot': 'Summary by Copilot',
  'mailbox-summary-key-facts': 'What each summary keeps',
  'mailbox-summary-key-fact': 'Fact of the email',
  'mailbox-summary-kept': 'Kept',
  'mailbox-summary-lost': 'Lost',
  'mailbox-summary-short-apple-mail-list': 'Apple, list',
  'mailbox-summary-short-apple-mail-open': 'Apple, opened',
  'mailbox-summary-no-fact-at-risk':
    'No fact of the offer seems at risk in these summaries.',
  'mailbox-summary-risk-not-read': 'Not read',
  'mailbox-summary-risk-left-out': 'Likely left out',
  'mailbox-summary-risk-ambiguous': 'Ambiguous',
  'mailbox-summary-mailbox-apple-mail': 'Apple Mail',
  'mailbox-summary-fixed-by': 'Rule:',
  'mailbox-summary-conditions': 'When does it show?',
  'mailbox-summary-conditions-apple-mail-list':
    'On iPhone, iPad and Mac with Apple Intelligence on, in a language it supports: the summary replaces the message preview in the list.',
  'mailbox-summary-conditions-apple-mail-open':
    'With Apple Intelligence on, when the recipient taps “Summarize” at the top of the opened message.',
  'mailbox-summary-conditions-gmail':
    'With Gemini in Gmail (Google Workspace or a Google AI plan), mostly on mobile and for long messages; the recipient can also ask for it.',
  'mailbox-summary-conditions-outlook':
    'With Copilot in Outlook, when the recipient asks for a summary of the message.',
  'mailbox-summary-verified-on': 'Behaviours verified on',
  'mailbox-summary-limits': 'Limits of this simulation (__count__)',
  'mailbox-summary-changed':
    'The email changed since this simulation: run it again to see what email clients would keep of it now.',
  'mailbox-summary-cut':
    'This email is very long: the simulation covers its beginning only.',
  'mailbox-summary-apple-mail-list': 'Apple Mail, in the list',
  'mailbox-summary-apple-mail-open': 'Apple Mail, when opened',
  'mailbox-summary-gmail': 'Gmail',
  'mailbox-summary-outlook': 'Outlook',
  'ai-panel-selected-field': 'Selected field',
  'ai-panel-correcting': 'Checking…',
  'ai-panel-no-correction': 'No mistake found.',
  'ai-panel-corrections-count': '__count__ corrections',
  'ai-panel-corrections-count-one': '1 correction',
  'ai-panel-accept': 'Accept',
  'ai-panel-ignore': 'Ignore',
  'ai-panel-correction-accepted': 'Accepted',
  'ai-panel-correction-ignored': 'Ignored',
  'ai-panel-correction-undone': 'Undone',
  'ai-panel-correction-undo': 'Undo',
  'ai-panel-correction-undo-stale': 'The text changed since: fix it by hand.',
  'ai-panel-correction-stale': 'Not applied: the text changed since the check.',
  'ai-panel-corrections-accepted': '__count__ corrections accepted.',
  'ai-panel-corrections-accepted-one': '1 correction accepted.',
  'ai-panel-corrections-stale':
    '__count__ not applied: the text changed since the check.',
  'ai-panel-corrections-stale-one':
    '1 not applied: the text changed since the check.',
  'ai-panel-correction-undo-hint':
    '__keys__ undoes the last accepted correction.',
  'ai-panel-correcting-blocks': 'Checking: block __done__ of __total__…',
  'ai-panel-correction-paused':
    'Paused: usage limit reached, resuming in __seconds__ s.',
  'ai-panel-correction-stop': 'Stop the check',
  'ai-panel-correction-stopped':
    'Check stopped after __done__ blocks of __total__.',
  'ai-panel-correction-stopped-one':
    'Check stopped after 1 block of __total__.',
  'ai-panel-correction-finished':
    'Check done: __count__ corrections to review.',
  'ai-panel-correction-finished-one': 'Check done: 1 correction to review.',
  'ai-panel-blocks-failed':
    'These blocks could not be checked, try again later: __blocks__.',
  'ai-panel-go-to-block': 'Go to block',
  'ai-panel-nothing-to-correct': 'There is no text to correct here.',
  'ai-panel-field-title': 'Title',
  'ai-panel-field-text': 'Text',
  'ai-panel-field-button': 'Button',
  'ai-panel-field-alt': 'Alternative text',
  'ai-panel-left-out-sample':
    '__count__ fields still at their sample text left out.',
  'ai-panel-left-out-sample-one': '1 field still at its sample text left out.',
  'ai-panel-left-out-too-long':
    '__count__ fields too long to be checked left out.',
  'ai-panel-left-out-too-long-one': '1 field too long to be checked left out.',
  'ai-panel-corrections-dropped':
    '__count__ corrections set aside: they could not be applied safely to the formatting or the merge tags.',
  'ai-panel-corrections-dropped-one':
    '1 correction set aside: it could not be applied safely to the formatting or the merge tags.',
  'ai-panel-correction-before': 'Before:',
  'ai-panel-correction-after': 'After:',
  'ai-panel-correction-restart': 'Run again',
  'ai-panel-correction-resume': 'Resume the check',
  'ai-panel-nothing-checked': 'Nothing could be checked here.',
  'ai-panel-no-applicable-correction': 'No correction to apply.',
  'ai-panel-no-correction-in-checked': 'No mistake found in the text checked.',
  'ai-panel-unchecked': '__count__ fields could not be checked.',
  'ai-panel-unchecked-one': '1 field could not be checked.',
  'ai-panel-correction-rewrite': 'Rewrite',
  'ai-panel-correction-rewrite-hint':
    'Changes more than the spelling: read it before accepting.',
  'ai-panel-rewrites-left': '__count__ rewrites left to review.',
  'ai-panel-rewrites-left-one': '1 rewrite left to review.',
  'ai-panel-generate-subject': 'Suggest subjects',
  'ai-panel-generate-preheader': 'Suggest preheaders',
  'ai-panel-proposed-one': '__count__ proposal',
  'ai-panel-proposed': '__count__ proposals',
  'ai-panel-undo': 'Undo',
  'ai-panel-undone': 'Change undone.',
  'ai-panel-undo-changed': 'The field was changed since: nothing was undone.',
  'ai-panel-selected-block': 'Selected block',
  'ai-panel-no-action-yet': 'No AI action for this block yet.',
  'ai-panel-whole-email': 'Whole email',
  'ai-panel-selection-changed':
    'You selected another element. This action stays as it is: you will find it again when you come back to it.',
  'ai-panel-see-its-actions': 'See its AI actions',
  'ai-field-subject-label': 'Generate the subject with AI',
  'ai-field-preheader-label': 'Generate the preheader with AI',
  'ai-field-correct-label': 'Correct with AI',
  'ai-panel-action-rephrase': 'Rephrase the text',
  'ai-field-rephrase-label': 'Rephrase with AI',
  'ai-panel-rephrase-field': 'Rephrase this field',
  'ai-panel-rephrase-field-desc': 'Three versions, with the same links',
  'ai-rephrase-current': 'Current text',
  'ai-rephrase-orientation': 'How should it be said?',
  'ai-rephrase-family-clarity': 'Clarity and length',
  'ai-rephrase-family-tone': 'Tone',
  'ai-rephrase-family-angle': 'Angle',
  'ai-rephrase-plain-language': 'Plain language',
  'ai-rephrase-shorter': 'Shorter',
  'ai-rephrase-longer': 'Longer',
  'ai-rephrase-punchier': 'Punchier',
  'ai-rephrase-diplomatic': 'More diplomatic',
  'ai-rephrase-formal': 'More formal',
  'ai-rephrase-warmer': 'Warmer',
  'ai-rephrase-playful': 'More playful',
  'ai-rephrase-reader-experience': "Reader's experience",
  'ai-rephrase-reader-benefit': 'Benefit for the reader',
  'ai-rephrase-educational': 'More educational',
  'ai-rephrase-no-orientation': 'Clear the orientation',
  'ai-rephrase-instruction': 'Your instruction',
  'ai-rephrase-instruction-placeholder':
    'Your instruction, alone or with an orientation. E.g. speak to customers who have already ordered',
  'ai-rephrase-generate': 'Rephrase',
  'ai-rephrase-asked': 'Request:',
  'ai-rephrase-change-request': 'Change the request',
  'ai-rephrase-back-to-versions': 'Review',
  'ai-rephrase-questions-title': 'One detail before rephrasing',
  'ai-rephrase-questions-text':
    'Your request cannot be met with what the email says. Answer what you know, or go on without answering.',
  'ai-rephrase-answer': 'Send',
  'ai-rephrase-skip-questions': 'Go on without answering',
  'ai-panel-rephrase-block': 'Rephrase this block',
  'ai-panel-rephrase-block-desc': 'All its texts together, to read first',
  'ai-rephrase-block-version': 'Tick the texts to replace',
  'ai-rephrase-kept': 'Texts kept as they are',
  'ai-rephrase-rule-link': 'the new version did not have the same links.',
  'ai-rephrase-rule-variable':
    'the new version did not have the same personalization variables.',
  'ai-rephrase-rule-bold':
    'the new version added bold the original does not have.',
  'ai-rephrase-rule-language': 'the new version was in another language.',
  'ai-rephrase-rule-empty': 'the new version was empty.',
  'ai-rephrase-rule-missing': 'no new version.',
  'ai-rephrase-rule-unchanged': 'nothing to change.',
  'ai-rephrase-rule-unsupported': 'holds an image or a table.',
  'ai-rephrase-rule-tooLong': 'too long to be rephrased.',
  'ai-rephrase-versions': 'Pick a version',
  'ai-rephrase-versions-count': '__count__ versions',
  'ai-rephrase-versions-count-one': '1 version',
  'ai-rephrase-new-figures': 'Figure not in the text, to check: __figures__',
  'ai-rephrase-loses-style':
    'The style of a few words (color, size, italics) will be lost. Links and bold are kept.',
  'ai-rephrase-dropped':
    '__count__ versions set aside: they lost a link or a variable, changed language, or changed nothing.',
  'ai-rephrase-dropped-one':
    '1 version set aside: it lost a link or a variable, changed language, or changed nothing.',
  'ai-rephrase-none':
    'No usable version this time. Try again or change the orientation.',
  'ai-rephrase-nothing-new':
    'No new usable version this time: the previous ones are still below.',
  'ai-rephrase-replace': 'Replace',
  'ai-rephrase-duplicate': 'Duplicate',
  'ai-rephrase-duplicated': 'Block duplicated',
  'ai-rephrase-duplicated-hint':
    'The rephrased copy is right after the original, which has not changed.',
  'ai-rephrase-stale':
    'The text changed since the request: nothing was applied. Run it again to start from the current text.',
  'ai-rephrase-replaced': 'Text replaced',
  'ai-rephrase-save-hint': 'Save the email to keep it.',
  'ai-rephrase-undo-changed': 'The text was edited since: nothing was undone.',
  'ai-rephrase-error-empty': 'There is no text to rephrase here.',
  'ai-rephrase-error-sample':
    'This block still has the sample texts of the template: write yours before rephrasing them.',
  'ai-rephrase-error-unsupported':
    'This field holds an image or a table: it cannot be rephrased.',
  'ai-rephrase-error-too-long':
    'This text is too long to be rephrased at once.',
  'text-generation-applied-preheader': 'Preheader:',
  'text-generation-applied-subject': 'Subject:',
  'text-generation-long': 'long: its end will rarely be read',
  'text-generation-too-long': 'too long: inboxes cut it well before',
  'text-generation-copy-hint-preheader':
    'This template has no editable preheader: copy a proposal and paste it in your sending platform.',
  'text-generation-preheaders-title': 'Pick a preheader',
  'text-generation-brief-label': 'Instruction (optional)',
  'text-generation-brief-placeholder':
    'Instruction (optional). E.g. stress the free delivery',
  'text-generation-more': 'Suggest others',
  'text-generation-subjects-title': 'Pick a subject',
  'text-generation-length': '__count__ characters',
  'text-generation-mobile': 'on mobile: “__preview__…”',
  'text-generation-dropped':
    'Proposals set aside for breaking the copywriting rules: __count__.',
  'text-generation-repeated': 'Proposals set aside as already made: __count__.',
  'text-generation-none':
    'No new proposal respected the copywriting rules. Ask for others.',
  'text-generation-nothing-new':
    'No new proposal this time: the previous ones stay below. Ask for others or refine the instruction.',
  'text-generation-apply': 'Apply',
  'text-generation-copy': 'Copy',
  'text-generation-copied': 'Copied',
  'text-generation-copy-hint':
    "This email's subject is not managed in LePatron: copy a proposal and paste it in your sending platform.",
  'text-generation-applied': 'Applied. Save the email to keep it.',
  'text-generation-default-email':
    "The email's text is still the template's: change it before asking for proposals.",
  'text-generation-empty-email':
    'The email has no text yet: add content before asking for proposals.',
  'text-generation-error-disabled':
    "Text generation is not enabled for this email's company.",
  'text-generation-error-forbidden':
    'You can no longer edit this email, so the AI actions are unavailable. Reload the page, or ask an administrator for access.',
  'text-generation-error-unavailable':
    'Text generation is not available right now. Contact your administrator.',
  'text-generation-error-rate-limited':
    'Too many requests. Try again in a few minutes.',
  'text-generation-error-too-large':
    'The email is too long to be sent to the AI.',
  'text-generation-error-failed': 'Generation failed. Try again.',
  'text-generation-error-network': 'Network error. Check your connection.',
  'text-generation-error-signed-out':
    'Your session expired: reload the page to sign in again.',
  'text-generation-error-copy':
    'Copy failed: select the text and copy it by hand.',
};
