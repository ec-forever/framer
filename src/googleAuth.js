const { google } = require('googleapis');
const { google: googleConfig, readTokenStore, writeTokenStore } = require('./config');

const SCOPES = [
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/userinfo.email',
];

const oauth2Client = new google.auth.OAuth2(
  googleConfig.clientId,
  googleConfig.clientSecret,
  googleConfig.redirectUri,
);

function setCredentialsFromStore() {
  const stored = readTokenStore();
  if (stored) {
    oauth2Client.setCredentials(stored);
  }
}

async function generateAuthUrl() {
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',
  });
}

async function handleOAuthCallback(code) {
  const { tokens } = await oauth2Client.getToken(code);
  oauth2Client.setCredentials(tokens);
  writeTokenStore(tokens);
  return tokens;
}

function getAuthenticatedClient() {
  setCredentialsFromStore();
  return oauth2Client;
}

async function ensureValidCredentials() {
  setCredentialsFromStore();
  try {
    await oauth2Client.getAccessToken();
    return true;
  } catch (error) {
    console.warn('Unable to refresh access token automatically:', error.message);
    return false;
  }
}

module.exports = {
  getAuthenticatedClient,
  generateAuthUrl,
  handleOAuthCallback,
  ensureValidCredentials,
};
