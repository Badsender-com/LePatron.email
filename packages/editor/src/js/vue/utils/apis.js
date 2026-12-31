const prefixApi = '/api';

function getEspIds({ mailingId }) {
  return `${prefixApi}/mailings/${mailingId}/esp-ids`;
}

function getProfileDetail({ profileId }) {
  return `${prefixApi}/profiles/${profileId}/`;
}

function getCampaignDetail({ profileId, campaignId }) {
  return `${prefixApi}/profiles/${profileId}/campaign-mail/${encodeURIComponent(campaignId)}`;
}

function getEmailGroups({ groupId }) {
  return `${prefixApi}/groups/${groupId}/email-groups`;
}

function sendTestEmails({ mailingId }) {
  return `${prefixApi}/mailings/${mailingId}/mosaico/send-test-mail`;
}

function createPersonalizedBlock() {
  return `${prefixApi}/personalized-blocks`;
}

function getPersonalizedBlocks() {
  return `${prefixApi}/personalized-blocks`;
}

function editPersonalizedBlock(id) {
  return `${prefixApi}/personalized-blocks/${id}`;
}

function deletePersonalizedBlock(blockId) {
  return `${prefixApi}/personalized-blocks/${blockId}`;
}

function translateBlock() {
  return `${prefixApi}/translation/block`;
}

function generateSubjects() {
  return `${prefixApi}/text-generation/subject`;
}

function generatePreheaders() {
  return `${prefixApi}/text-generation/preheader`;
}

function correctText() {
  return `${prefixApi}/text-generation/corrections`;
}

function simulateMailboxSummary() {
  return `${prefixApi}/text-generation/mailbox-summary`;
}

function rephraseText() {
  return `${prefixApi}/text-generation/rephrasings`;
}

function getTranslationLanguages() {
  return `${prefixApi}/translation/languages`;
}

function getFeedMappingsForTemplate(templateId) {
  return `${prefixApi}/feed-mappings?templateId=${templateId}`;
}

function getFeedItems(integrationId, limit) {
  return `${prefixApi}/integrations/${integrationId}/items?limit=${limit}`;
}

function uploadGalleryImageFromUrl(mailingId) {
  return `${prefixApi}/images/gallery/${mailingId}/from-url`;
}

function renameGalleryImageLabel(mongoId, imageName) {
  return `${prefixApi}/images/gallery/${mongoId}/${encodeURIComponent(
    imageName
  )}/label`;
}

// a stored image's own bytes, served by this application
function readStoredImage(imageName) {
  return `${prefixApi}/images/${encodeURIComponent(imageName)}`;
}

module.exports = {
  generateSubjects,
  generatePreheaders,
  correctText,
  simulateMailboxSummary,
  rephraseText,
  getEspIds,
  getProfileDetail,
  getCampaignDetail,
  getEmailGroups,
  sendTestEmails,
  createPersonalizedBlock,
  getPersonalizedBlocks,
  editPersonalizedBlock,
  deletePersonalizedBlock,
  translateBlock,
  getTranslationLanguages,
  getFeedMappingsForTemplate,
  getFeedItems,
  uploadGalleryImageFromUrl,
  renameGalleryImageLabel,
  readStoredImage,
};
