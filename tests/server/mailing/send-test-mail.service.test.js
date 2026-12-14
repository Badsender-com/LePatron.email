'use strict';

// A test send says what it did: the addresses the email went to, those it
// could not reach, and the subject it carried. When it reached none, it is an
// error, not a success to zero recipients.

jest.mock('../../../packages/server/mailing/mailing.service.js', () => ({
  getMailNameAndCompanyByMailingIdAndUser: jest.fn(),
}));
jest.mock('../../../packages/server/emails-group/emails-group.service', () => ({
  getEmailsGroupOfGroup: jest.fn(),
}));
jest.mock('../../../packages/server/mailing/mail.service.js', () => ({
  send: jest.fn(),
}));
jest.mock(
  '../../../packages/server/utils/process-mosaico-html-render.js',
  () => (html) => html
);
jest.mock('../../../packages/server/utils/logger.js', () => ({
  log: jest.fn(),
  error: jest.fn(),
}));

const mailingService = require('../../../packages/server/mailing/mailing.service.js');
const emailsGroupService = require('../../../packages/server/emails-group/emails-group.service');
const mail = require('../../../packages/server/mailing/mail.service.js');
const ERROR_CODES = require('../../../packages/server/constant/error-codes.js');
const {
  sendTestMail,
} = require('../../../packages/server/mailing/send-test-mail.service.js');

const USER = { email: 'me@client.test', group: { id: 'c1' } };

beforeEach(() => {
  jest.clearAllMocks();
  mailingService.getMailNameAndCompanyByMailingIdAndUser.mockResolvedValue({
    name: 'Newsletter',
    subject: 'Vos soirées',
    _company: 'c1',
  });
  emailsGroupService.getEmailsGroupOfGroup.mockResolvedValue({
    emails: 'list@client.test;B@client.test',
  });
  mail.send.mockResolvedValue({ response: 'ok' });
});

const send = (rcpt, emailsGroupId) =>
  sendTestMail({
    mailingId: 'm1',
    emailsGroupId,
    rcpt,
    htmlFromEditor: '<p>hi</p>',
    user: USER,
  });

describe('sendTestMail', () => {
  it('says every address it sent to, and the subject it carried', async () => {
    const answer = await send('a@client.test;b@client.test');
    expect(answer).toEqual({
      result: ['a@client.test', 'b@client.test'],
      failed: [],
      subject: 'Vos soirées',
    });
  });

  it('falls back on the name when the email has no subject', async () => {
    mailingService.getMailNameAndCompanyByMailingIdAndUser.mockResolvedValue({
      name: 'Newsletter',
      _company: 'c1',
    });
    const answer = await send('a@client.test');
    expect(answer.subject).toBe('Newsletter');
  });

  it('sends once to an address written twice, whatever its case', async () => {
    const answer = await send('b@client.test;a@client.test', 'list-1');
    expect(mail.send.mock.calls.map(([{ to }]) => to)).toEqual([
      'b@client.test',
      'a@client.test',
      'list@client.test',
    ]);
    expect(answer.result).toHaveLength(3);
  });

  it('says apart the addresses it could not reach', async () => {
    mail.send.mockImplementation(({ to }) =>
      to === 'b@client.test'
        ? Promise.reject(new Error('550 mailbox unavailable'))
        : Promise.resolve({ response: 'ok' })
    );
    const answer = await send('a@client.test;b@client.test;c@client.test');
    expect(answer.result).toEqual(['a@client.test', 'c@client.test']);
    expect(answer.failed).toEqual(['b@client.test']);
  });

  it('is an error when it reached no one', async () => {
    mail.send.mockRejectedValue(new Error('connect ECONNREFUSED'));
    await expect(send('a@client.test;b@client.test')).rejects.toMatchObject({
      status: 502,
      message: ERROR_CODES.TEST_EMAIL_NOT_SENT,
    });
    expect(mail.send).toHaveBeenCalledTimes(2);
  });

  it('refuses an invalid address before sending anything', async () => {
    await expect(send('a@client.test;nope')).rejects.toMatchObject({
      status: 400,
      message: ERROR_CODES.EMAIL_NOT_VALID,
    });
    expect(mail.send).not.toHaveBeenCalled();
  });
});
