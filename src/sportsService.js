const fetch = require('node-fetch');

const USER_AGENT = 'NY-Sports-Alerts/1.0 (+https://github.com/)';

const TEAM_DEFINITIONS = {
  mlb: {
    league: 'MLB',
    seasonOffset: 0,
    teams: [
      { id: 147, name: 'New York Yankees', displayName: 'Yankees' },
      { id: 121, name: 'New York Mets', displayName: 'Mets' },
    ],
    async fetchStandings(seasonYear) {
      const url = `https://statsapi.mlb.com/api/v1/standings?leagueId=103,104&season=${seasonYear}&standingsType=regularSeason`;
      const data = await fetchJson(url);
      const lookup = new Map(this.teams.map((team) => [String(team.id), team]));
      const standings = [];
      (data.records || []).forEach((record) => {
        (record.teamRecords || []).forEach((teamRecord) => {
          if (lookup.has(String(teamRecord.team.id))) {
            standings.push({
              league: this.league,
              teamName: teamRecord.team.name,
              wins: teamRecord.wins,
              losses: teamRecord.losses,
              winPct: Number(teamRecord.winningPercentage).toFixed(3),
              gamesBack: teamRecord.gamesBack,
              note: `${record.division?.nameShort || 'Overall'} rank ${teamRecord.divisionRank}`,
            });
          }
        });
      });
      return standings;
    },
    async fetchSeasonMilestones(seasonYear) {
      const teamIds = this.teams.map((team) => team.id).join(',');
      const startDate = `${seasonYear - 1}-01-01`;
      const endDate = `${seasonYear + 1}-12-31`;
      const url = `https://statsapi.mlb.com/api/v1/schedule?sportId=1&teamId=${teamIds}&startDate=${startDate}&endDate=${endDate}`;
      const data = await fetchJson(url);
      const milestones = initMilestoneMap(this.teams, this.league, (team) => String(team.id));
      (data.dates || []).forEach((dateEntry) => {
        (dateEntry.games || []).forEach((game) => {
          const gameIso = normalizeIso(game.gameDate);
          updateMilestoneRecord(milestones, String(game.teams.home.team.id), gameIso);
          updateMilestoneRecord(milestones, String(game.teams.away.team.id), gameIso);
        });
      });
      return Array.from(milestones.values());
    },
  },
  nba: {
    league: 'NBA',
    seasonOffset: -1, // NBA season year typically starts previous calendar year
    teams: [
      { id: '1610612752', name: 'New York Knicks', displayName: 'Knicks' },
      { id: '1610612751', name: 'Brooklyn Nets', displayName: 'Nets' },
    ],
    async fetchStandings(seasonYear) {
      const url = `https://data.nba.com/data/v2015/json/mobile_teams/nba/${seasonYear}/league/00_standings.json`;
      const data = await fetchJson(url);
      const east = data?.conference?.east || data?.league?.standard?.conference?.east || [];
      const west = data?.conference?.west || data?.league?.standard?.conference?.west || [];
      const teams = [...east, ...west];
      const lookup = new Map(this.teams.map((team) => [String(team.id), team]));
      return teams
        .filter((team) => lookup.has(String(team.teamId || team.team?.teamId)))
        .map((team) => ({
          league: this.league,
          teamName: team.teamName || team.team?.teamName || lookup.get(String(team.teamId))?.name,
          wins: Number(team.wins ?? team.record?.wins ?? team.w),
          losses: Number(team.losses ?? team.record?.losses ?? team.l),
          winPct: Number(team.winPct ?? team.record?.winPct ?? team.percentage || 0).toFixed(3),
          gamesBack: team.gamesBack || team.record?.gamesBack,
          note: `Conference rank ${team.confRank || team.conferenceRank || team.rank}`,
        }));
    },
    async fetchSeasonMilestones(seasonYear) {
      const results = [];
      await Promise.all(
        this.teams.map(async (team) => {
          const url = `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/${team.id}/schedule?season=${seasonYear}`;
          const data = await fetchJson(url);
          const record = createEmptyMilestone(this.league, team.displayName || team.name);
          (data.events || []).forEach((event) => {
            const dateIso = normalizeIso(event.date || event.competitions?.[0]?.date);
            if (!dateIso) return;
            updateMilestoneDates(record, dateIso);
          });
          results.push(record);
        }),
      );
      return results;
    },
  },
  nfl: {
    league: 'NFL',
    seasonOffset: 0,
    teams: [
      { id: '19', name: 'New York Giants', displayName: 'Giants' },
      { id: '20', name: 'New York Jets', displayName: 'Jets' },
    ],
    async fetchStandings(seasonYear) {
      const url = `https://site.api.espn.com/apis/v2/sports/football/nfl/standings?season=${seasonYear}`;
      const data = await fetchJson(url);
      const lookup = new Set(this.teams.map((team) => team.name));
      const standings = [];
      (data.children || []).forEach((child) => {
        (child.standings?.entries || []).forEach((entry) => {
          if (lookup.has(entry.team?.displayName)) {
            const stats = entry.stats || [];
            const stat = (name) => stats.find((s) => s.name === name)?.displayValue;
            standings.push({
              league: this.league,
              teamName: entry.team.displayName,
              wins: Number(stat('wins') || 0),
              losses: Number(stat('losses') || 0),
              winPct: Number(stat('winPercent') || 0).toFixed(3),
              gamesBack: stat('gamesBehind'),
              note: `${child.name} rank ${entry.standings?.summary || stat('playoffSeed')}`,
            });
          }
        });
      });
      return standings;
    },
    async fetchSeasonMilestones(seasonYear) {
      const results = [];
      await Promise.all(
        this.teams.map(async (team) => {
          const url = `https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/${team.id}/schedule?season=${seasonYear}`;
          const data = await fetchJson(url);
          const record = createEmptyMilestone(this.league, team.displayName || team.name);
          (data.events || []).forEach((event) => {
            const dateIso = normalizeIso(event.date || event.competitions?.[0]?.date);
            if (!dateIso) return;
            updateMilestoneDates(record, dateIso);
          });
          results.push(record);
        }),
      );
      return results;
    },
  },
  nhl: {
    league: 'NHL',
    seasonOffset: 0,
    teams: [
      { id: 3, name: 'New York Rangers', displayName: 'Rangers' },
      { id: 2, name: 'New York Islanders', displayName: 'Islanders' },
      { id: 1, name: 'New Jersey Devils', displayName: 'Devils' },
    ],
    async fetchStandings(seasonYear) {
      const url = `https://statsapi.web.nhl.com/api/v1/standings?season=${formatNhlSeason(seasonYear)}`;
      const data = await fetchJson(url);
      const lookup = new Map(this.teams.map((team) => [String(team.id), team.name]));
      const standings = [];
      (data.records || []).forEach((record) => {
        (record.teamRecords || []).forEach((teamRecord) => {
          if (lookup.has(String(teamRecord.team.id))) {
            standings.push({
              league: this.league,
              teamName: teamRecord.team.name,
              wins: teamRecord.leagueRecord?.wins,
              losses: teamRecord.leagueRecord?.losses,
              overtime: teamRecord.leagueRecord?.ot,
              winPct: Number(teamRecord.pointsPercentage || 0).toFixed(3),
              gamesBack: teamRecord.gamesBack,
              note: `${record.division?.nameShort || 'Overall'} rank ${teamRecord.divisionRank}`,
            });
          }
        });
      });
      return standings;
    },
    async fetchSeasonMilestones(seasonYear) {
      const teamIds = this.teams.map((team) => team.id).join(',');
      const startDate = `${seasonYear - 1}-01-01`;
      const endDate = `${seasonYear + 1}-12-31`;
      const url = `https://statsapi.web.nhl.com/api/v1/schedule?teamId=${teamIds}&startDate=${startDate}&endDate=${endDate}`;
      const data = await fetchJson(url);
      const milestones = initMilestoneMap(this.teams, this.league, (team) => String(team.id));
      (data.dates || []).forEach((dateEntry) => {
        (dateEntry.games || []).forEach((game) => {
          const gameIso = normalizeIso(game.gameDate);
          updateMilestoneRecord(milestones, String(game.teams.home.team.id), gameIso);
          updateMilestoneRecord(milestones, String(game.teams.away.team.id), gameIso);
        });
      });
      return Array.from(milestones.values());
    },
  },
};

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json',
    },
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Failed to fetch ${url}: ${response.status} ${response.statusText} - ${text.slice(0, 120)}`);
  }
  return response.json();
}

function normalizeIso(dateLike) {
  if (!dateLike) return null;
  const date = new Date(dateLike);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function initMilestoneMap(teams, league, idSelector) {
  const map = new Map();
  teams.forEach((team) => {
    const id = String(typeof idSelector === 'function' ? idSelector(team) : team[idSelector]);
    map.set(id, createEmptyMilestone(league, team.displayName || team.name));
  });
  return map;
}

function createEmptyMilestone(league, teamName) {
  return {
    league,
    teamName,
    firstGame: null,
    lastGame: null,
  };
}

function updateMilestoneRecord(map, teamId, dateIso) {
  if (!dateIso) return;
  const record = map.get(String(teamId));
  if (!record) return;
  updateMilestoneDates(record, dateIso);
}

function updateMilestoneDates(record, dateIso) {
  if (!dateIso) return;
  if (!record.firstGame || new Date(dateIso) < new Date(record.firstGame)) {
    record.firstGame = dateIso;
  }
  if (!record.lastGame || new Date(dateIso) > new Date(record.lastGame)) {
    record.lastGame = dateIso;
  }
}

function formatNhlSeason(year) {
  const startYear = year - 1;
  const endYear = year;
  return `${startYear}${endYear}`;
}

function currentSeasonYear(offset = 0) {
  const now = new Date();
  return now.getFullYear() + offset;
}

async function getStandingsSummary() {
  const summaries = [];
  await Promise.all(
    Object.entries(TEAM_DEFINITIONS).map(async ([key, config]) => {
      try {
        const season = currentSeasonYear(config.seasonOffset);
        const data = await config.fetchStandings(season);
        summaries.push(...data);
      } catch (error) {
        summaries.push({
          league: config.league || key.toUpperCase(),
          teamName: 'N/A',
          error: error.message,
        });
      }
    }),
  );
  return summaries;
}

async function getSeasonMilestones(windowDays = 7) {
  const now = new Date();
  const horizon = new Date(now.getTime() + windowDays * 86400000);
  const milestones = [];

  await Promise.all(
    Object.entries(TEAM_DEFINITIONS).map(async ([key, config]) => {
      try {
        const season = currentSeasonYear(config.seasonOffset);
        const teamMilestones = await config.fetchSeasonMilestones(season);
        teamMilestones.forEach((record) => {
          ['firstGame', 'lastGame'].forEach((field) => {
            const iso = record[field];
            if (!iso) return;
            const date = new Date(iso);
            if (date >= now && date <= horizon) {
              milestones.push({
                league: record.league,
                teamName: record.teamName,
                milestone: field === 'firstGame' ? 'Season start' : 'Season finale',
                date: iso,
                daysUntil: Math.ceil((date.getTime() - now.getTime()) / 86400000),
              });
            }
          });
        });
      } catch (error) {
        milestones.push({
          league: config.league || key.toUpperCase(),
          teamName: 'N/A',
          error: error.message,
        });
      }
    }),
  );

  return milestones.sort((a, b) => {
    if (!a.date) return 1;
    if (!b.date) return -1;
    return new Date(a.date) - new Date(b.date);
  });
}

module.exports = {
  getStandingsSummary,
  getSeasonMilestones,
};
