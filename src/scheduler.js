const cron = require('node-cron');
const { sendEmail } = require('./emailService');
const { buildDigestEmail, formatSeasonMilestonesText } = require('./formatter');
const { getStandingsSummary, getSeasonMilestones } = require('./sportsService');
const { scheduling } = require('./config');
const { sendSmsAlert, hasTwilioConfig } = require('./alertService');

async function runDigestJob() {
  const standings = await getStandingsSummary();
  const milestones = await getSeasonMilestones(scheduling.seasonWindowDays);
  const emailBody = buildDigestEmail({ standings, milestones });
  await sendEmail({
    subject: 'NY Sports Digest',
    plainText: emailBody,
  });
  return { standings, milestones };
}

async function runSeasonAlertJob() {
  const milestones = await getSeasonMilestones(scheduling.seasonWindowDays);
  if (!milestones.length) return milestones;
  const milestoneText = formatSeasonMilestonesText(milestones);
  await sendEmail({
    subject: 'NY Season Alert',
    plainText: milestoneText,
  });
  if (hasTwilioConfig()) {
    const smsSnippet = milestones
      .filter((game) => !game.error)
      .map((milestone) => {
        const date = new Date(milestone.date).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        });
        return `${milestone.league}: ${milestone.teamName} ${milestone.milestone} (${date})`;
      })
      .join('\n')
      .slice(0, 1500);
    if (smsSnippet) {
      await sendSmsAlert(`Upcoming NY season milestones:\n${smsSnippet}`);
    }
  }
  return milestones;
}

function scheduleJobs() {
  cron.schedule(scheduling.digestCron, () => {
    console.log(`[Scheduler] Running digest job at ${new Date().toISOString()}`);
    runDigestJob().catch((error) => console.error('Digest job failed', error));
  });

  cron.schedule(scheduling.alertCron, () => {
    console.log(`[Scheduler] Running season alert job at ${new Date().toISOString()}`);
    runSeasonAlertJob().catch((error) => console.error('Season alert job failed', error));
  });

  console.log(`Digest cron schedule: ${scheduling.digestCron}`);
  console.log(`Season alert cron schedule: ${scheduling.alertCron}`);
}

module.exports = {
  runDigestJob,
  runSeasonAlertJob,
  scheduleJobs,
};
