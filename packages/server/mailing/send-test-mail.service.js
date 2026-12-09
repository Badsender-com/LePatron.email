'use strict';

const isEmail = require('validator/lib/isEmail');
const ERROR_CODES = require('../constant/error-codes.js');
const logger = require('../utils/logger.js');
const mailingService = require('./mailing.service.js');
const emailsGroupService = require('../emails-group/emails-group.service');
const processMosaicoHtmlRender = require('../utils/process-mosaico-html-render.js');

const { BadRequest, BadGateway } = require('http-errors');
const mail = require('../mailing/mail.service.js');

module.exports = {
  sendTestMail,
};

async function sendTestMail({
  mailingId,
  emailsGroupId,
  rcpt,
  htmlFromEditor,
  user,
}) {
  const mailing = await mailingService.getMailNameAndCompanyByMailingIdAndUser({
    mailingId,
    user,
  });

  // TODO: add back group check
  // if (!isFromCompany(user, mailing._company)) throw new createError.Unauthorized()

  // body.html is the result of viewModel.exportHTML()
  // • in /src/js/ext/badsender-server-storage.js
  const html = processMosaicoHtmlRender(htmlFromEditor);

  let adresses = rcpt.split(';');

  if (!!emailsGroupId && typeof emailsGroupId !== 'undefined') {
    // A list of the email's company: the sender's own, or for a super admin
    // the company of the email it is working on.
    const emailGroups = await emailsGroupService.getEmailsGroupOfGroup({
      groupId: mailing._company,
      emailsGroupId,
    });

    if (emailGroups && emailGroups.emails) {
      adresses = [...adresses, ...emailGroups.emails.split(';')];
    }
  }

  // Each address once, whatever its case: « A@x.fr » and « a@x.fr » are one
  // mailbox, and one recipient in the count the editor shows.
  const seen = new Set();
  adresses = adresses
    .map((email) => email.trim())
    .filter((email) => {
      const key = email.toLowerCase();
      if (!email || seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  for (const mail of adresses) {
    if (!isEmail(mail)) {
      throw new BadRequest(ERROR_CODES.EMAIL_NOT_VALID);
    }
  }

  // Now that an email carries a real subject, a test send should show it.
  // Falls back on the mailing name, which is what every existing mailing
  // has and what this used to send unconditionally.
  const subject = mailing.subject || mailing.name;
  const sent = [];
  const failed = [];

  for (const address of adresses) {
    try {
      const mailInfo = await mail.send({
        to: address,
        replyTo: user?.email,
        subject,
        html,
      });

      logger.log('Message sent: ', mailInfo.response);
      sent.push(address);
    } catch (error) {
      logger.error('Error occured while sent email: ', address);
      logger.error('Error ', error.message);
      failed.push(address);
    }
  }

  // Reaching no one is not a test sent to zero recipients.
  if (adresses.length && !sent.length) {
    throw new BadGateway(ERROR_CODES.TEST_EMAIL_NOT_SENT);
  }

  // `result`: the addresses the email went to, as it always was.
  return { result: sent, failed, subject };
}
