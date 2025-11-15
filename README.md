# NY Sports Alerts

A Node.js web application that connects to your Google account to email you digest summaries for New York area sports teams and optionally send Twilio SMS alerts when their seasons are about to start or wrap up.

## Features

- Google OAuth2 login with Gmail API access to send emails from your account.
- Daily digest emails summarizing current standings for the Yankees, Mets, Knicks, Nets, Giants, Jets, Rangers, Islanders, and Devils.
- Season alerts for start/end milestones, delivered by email and optionally by SMS via Twilio.
- REST endpoints to manually trigger digests, preview season milestones, or check health status.
- Cron-based scheduling with configurable intervals and season alert windows.

## Prerequisites

- Node.js 18+
- A Google Cloud project with OAuth credentials and the Gmail API enabled.
- (Optional) A Twilio account with an SMS-capable phone number.

## Setup

1. **Clone and install dependencies**

   ```bash
   npm install
   ```

2. **Create OAuth credentials**

   - Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials).
   - Create an OAuth 2.0 Client ID (Web application) with an authorized redirect URI of `http://localhost:3000/auth/google/callback`.
   - Enable the Gmail API for your project.

3. **Configure environment variables**

   Copy `.env.example` to `.env` and fill in the values:

   ```bash
   cp .env.example .env
   ```

   | Variable | Description |
   | --- | --- |
   | `PORT` | Port for the Express server |
   | `RECIPIENT_EMAIL` | Email address that will receive digests and alerts |
   | `GOOGLE_CLIENT_ID` | OAuth client ID from Google |
   | `GOOGLE_CLIENT_SECRET` | OAuth client secret |
   | `GOOGLE_REDIRECT_URI` | OAuth redirect URI (defaults to `http://localhost:3000/auth/google/callback`) |
   | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`, `TWILIO_TO_NUMBER` | Twilio credentials for optional SMS alerts |
   | `SEASON_ALERT_WINDOW_DAYS` | How far ahead (in days) to look for season start/end milestones |
   | `DIGEST_CRON_SCHEDULE` | Cron expression for digest emails (default `0 9 * * *` – 9am daily) |
   | `ALERT_CRON_SCHEDULE` | Cron expression for season alert checks (default every 30 minutes) |

4. **Run the development server**

   ```bash
   npm run dev
   ```

5. **Authenticate with Google**

   - Visit `http://localhost:3000/` and follow the `oauthUrl` link to sign in with Google.
   - Approve the requested Gmail scopes.
   - The server stores the refresh token in `.token-store.json` (ignored by git).

6. **Trigger emails**

   - POST to `/send-digest` to send the full standings + season milestone digest immediately.
   - POST to `/send-alert` to send the upcoming season milestone alert.
   - GET `/standings` or `/season-milestones` to inspect raw data responses.

## Alert Scheduling

- The digest job runs on the `DIGEST_CRON_SCHEDULE` cadence and emails the combined standings + season milestone summary.
- The alert job runs on the `ALERT_CRON_SCHEDULE` cadence and emails (and optionally texts) milestones that fall within the next `SEASON_ALERT_WINDOW_DAYS` days.

## Data Providers

The service relies on public JSON endpoints from MLB, NBA, NFL, and NHL providers to retrieve standings and schedules. Those endpoints may rate-limit or require additional headers; adjust `src/sportsService.js` as needed if a provider changes its API.

## Production Notes

- Deploy behind HTTPS so Google OAuth callbacks succeed.
- Use a persistent secret store for the OAuth refresh token (currently stored at `.token-store.json`).
- Add error monitoring around scheduled jobs to catch upstream API changes.
- Consider persisting the latest digest to avoid duplicate notifications if you rerun the job frequently.

## License

MIT
