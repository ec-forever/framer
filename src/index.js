const express = require('express');
const { validateEnv, port, tokenStorePath } = require('./config');
const { generateAuthUrl, handleOAuthCallback, ensureValidCredentials } = require('./googleAuth');
const { runDigestJob, runSeasonAlertJob, scheduleJobs } = require('./scheduler');
const { getStandingsSummary, getSeasonMilestones } = require('./sportsService');
const { buildDigestEmail } = require('./formatter');
const { sendEmail } = require('./emailService');

const app = express();
app.use(express.json());

try {
  validateEnv();
} catch (error) {
  console.warn('Environment validation warning:', error.message);
}

app.get('/', async (req, res) => {
  const authReady = await ensureValidCredentials();
  res.json({
    message: 'NY Sports Alerts backend is running.',
    googleAuthenticated: authReady,
    oauthUrl: authReady ? null : '/auth/google',
    routes: {
      oauthStart: '/auth/google',
      oauthCallback: '/auth/google/callback',
      manualDigest: '/send-digest',
      manualAlert: '/send-alert',
      standings: '/standings',
      seasonMilestones: '/season-milestones',
    },
    tokenStorePath,
  });
});

app.get('/auth/google', async (req, res, next) => {
  try {
    const url = await generateAuthUrl();
    res.redirect(url);
  } catch (error) {
    next(error);
  }
});

app.get('/auth/google/callback', async (req, res, next) => {
  try {
    const { code } = req.query;
    if (!code) {
      res.status(400).json({ error: 'Missing code parameter' });
      return;
    }
    await handleOAuthCallback(code);
    res.send('Google authentication successful! You can close this window.');
  } catch (error) {
    next(error);
  }
});

app.get('/standings', async (req, res, next) => {
  try {
    const standings = await getStandingsSummary();
    res.json(standings);
  } catch (error) {
    next(error);
  }
});

app.get('/season-milestones', async (req, res, next) => {
  try {
    const windowDays = Number(req.query.windowDays) || undefined;
    const milestones = await getSeasonMilestones(windowDays);
    res.json(milestones);
  } catch (error) {
    next(error);
  }
});

app.post('/send-digest', async (req, res, next) => {
  try {
    const { standings, milestones } = await runDigestJob();
    res.json({ status: 'Digest email sent', standings, milestones });
  } catch (error) {
    next(error);
  }
});

app.post('/send-alert', async (req, res, next) => {
  try {
    const milestones = await runSeasonAlertJob();
    res.json({ status: 'Season alert triggered', milestones });
  } catch (error) {
    next(error);
  }
});

app.post('/send-preview', async (req, res, next) => {
  try {
    const standings = await getStandingsSummary();
    const milestones = await getSeasonMilestones();
    const emailBody = buildDigestEmail({ standings, milestones });
    await sendEmail({
      subject: 'NY Sports Preview',
      plainText: emailBody,
    });
    res.json({ status: 'Preview email sent', emailBody });
  } catch (error) {
    next(error);
  }
});

app.use((error, req, res, next) => {
  console.error('Request failed', error);
  res.status(500).json({ error: error.message });
});

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
  scheduleJobs();
});
