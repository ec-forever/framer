const twilio = require('twilio');
const { twilio: twilioConfig } = require('./config');

function hasTwilioConfig() {
  return Boolean(
    twilioConfig.accountSid &&
      twilioConfig.authToken &&
      twilioConfig.fromNumber &&
      twilioConfig.toNumber,
  );
}

async function sendSmsAlert(message) {
  if (!hasTwilioConfig()) {
    console.warn('Twilio configuration missing; SMS alert skipped.');
    return null;
  }

  const client = twilio(twilioConfig.accountSid, twilioConfig.authToken);
  return client.messages.create({
    to: twilioConfig.toNumber,
    from: twilioConfig.fromNumber,
    body: message,
  });
}

module.exports = {
  hasTwilioConfig,
  sendSmsAlert,
};
