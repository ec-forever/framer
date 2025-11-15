const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

dotenv.config();

const requiredEnv = ['PORT', 'RECIPIENT_EMAIL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI'];

function validateEnv() {
  const missing = requiredEnv.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

const TOKEN_STORE_PATH = path.resolve(process.cwd(), '.token-store.json');

function readTokenStore() {
  try {
    if (fs.existsSync(TOKEN_STORE_PATH)) {
      const raw = fs.readFileSync(TOKEN_STORE_PATH, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (error) {
    console.error('Failed to read token store', error);
  }
  return null;
}

function writeTokenStore(tokens) {
  try {
    fs.writeFileSync(TOKEN_STORE_PATH, JSON.stringify(tokens, null, 2));
  } catch (error) {
    console.error('Failed to write token store', error);
  }
}

module.exports = {
  validateEnv,
  readTokenStore,
  writeTokenStore,
  tokenStorePath: TOKEN_STORE_PATH,
  port: Number(process.env.PORT) || 3000,
  recipientEmail: process.env.RECIPIENT_EMAIL,
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    redirectUri: process.env.GOOGLE_REDIRECT_URI,
  },
  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID,
    authToken: process.env.TWILIO_AUTH_TOKEN,
    fromNumber: process.env.TWILIO_FROM_NUMBER,
    toNumber: process.env.TWILIO_TO_NUMBER,
  },
  scheduling: {
    digestCron: process.env.DIGEST_CRON_SCHEDULE || '0 9 * * *',
    alertCron: process.env.ALERT_CRON_SCHEDULE || '*/30 * * * *',
    seasonWindowDays: Number(process.env.SEASON_ALERT_WINDOW_DAYS) || 7,
  },
};
