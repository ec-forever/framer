const { google } = require('googleapis');
const { getAuthenticatedClient, ensureValidCredentials } = require('./googleAuth');
const { recipientEmail } = require('./config');

function createEmailBody({ subject, plainText }) {
  const messageParts = [
    `To: ${recipientEmail}`,
    'Content-Type: text/plain; charset=utf-8',
    'MIME-Version: 1.0',
    `Subject: ${subject}`,
    '',
    plainText,
  ];
  const message = messageParts.join('\n');
  return Buffer.from(message, 'utf-8').toString('base64');
}

async function sendEmail({ subject, plainText }) {
  const hasCredentials = await ensureValidCredentials();
  if (!hasCredentials) {
    throw new Error('No valid Google credentials. Please authenticate at /auth/google first.');
  }

  const auth = getAuthenticatedClient();
  const gmail = google.gmail({ version: 'v1', auth });
  const raw = createEmailBody({ subject, plainText });

  await gmail.users.messages.send({
    userId: 'me',
    requestBody: { raw },
  });
}

module.exports = { sendEmail };
