function formatStandingsText(standings) {
  if (!standings.length) {
    return 'No standings data available.\n';
  }

  const grouped = standings.reduce((acc, entry) => {
    const key = entry.league || 'Unknown';
    if (!acc[key]) acc[key] = [];
    acc[key].push(entry);
    return acc;
  }, {});

  let output = 'Current Standings for NY Area Teams:\n';
  Object.entries(grouped).forEach(([league, entries]) => {
    output += `\n${league}:\n`;
    entries.forEach((entry) => {
      if (entry.error) {
        output += `  - ${entry.teamName || 'Unknown'}: Unable to load (${entry.error})\n`;
      } else {
        const recordParts = [`${entry.wins}-${entry.losses}`];
        if (entry.overtime !== undefined) {
          recordParts[0] = `${entry.wins}-${entry.losses}-${entry.overtime}`;
        }
        if (entry.winPct) recordParts.push(`Win% ${entry.winPct}`);
        if (entry.gamesBack) recordParts.push(`${entry.gamesBack} GB`);
        if (entry.note) recordParts.push(entry.note);
        output += `  - ${entry.teamName}: ${recordParts.join(' | ')}\n`;
      }
    });
  });

  return `${output}\n`;
}

function formatSeasonMilestonesText(milestones) {
  if (!milestones.length) {
    return 'No season milestones within the alert window.\n';
  }

  let output = 'Upcoming Season Milestones:\n';
  milestones.forEach((item) => {
    if (item.error) {
      output += `  - ${item.league}: Unable to load (${item.error})\n`;
      return;
    }
    const dateTime = new Date(item.date).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    });
    let countdown = '';
    if (typeof item.daysUntil === 'number') {
      if (item.daysUntil <= 0) {
        countdown = ' (today)';
      } else {
        const plural = item.daysUntil === 1 ? '' : 's';
        countdown = ` (in ${item.daysUntil} day${plural})`;
      }
    }
    output += `  - [${item.league}] ${item.teamName} ${item.milestone} — ${dateTime}${countdown}\n`;
  });

  return `${output}\n`;
}

function buildDigestEmail({ standings, milestones }) {
  return (
    `${formatStandingsText(standings)}\n` +
    `${formatSeasonMilestonesText(milestones)}`
  );
}

module.exports = {
  formatStandingsText,
  formatSeasonMilestonesText,
  buildDigestEmail,
};
