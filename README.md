# FloodSense

A community flood-warning website for Taman Sri Muda, Shah Alam, built for the GBH0033 Developing Workplace Skills mini project (speculative design, set in 2035).

The site has five pages:

- **Home**: the flood alert in one sentence, what to do now, how deep the water may get at home, the river level and the latest updates
- **Map**: a colour map with flood reports, the area likely to flood, shelters, SOS requests with the rescue boat on its way, and your current location. You can remove your own reports
- **Report**: report flood water with its depth, a photo, a note and your location
- **Emergency**: send an SOS and follow the rescue, or call 999; find the nearest shelter (with directions in Google Maps) and tick off an emergency bag checklist
- **Neighbours**: ask for help or offer it, and connect people who need something with people who offer it

## Run it

You need Node.js 18.11 or newer.

```
npm install
npm start
```

Then open http://localhost:3000. Use `npm run dev` to restart the server automatically when you edit a file. Set `PORT` to use another port.

## What works, and what is simulated

| Part | Status |
| --- | --- |
| Server and REST API | Working (Express) |
| Reports, SOS requests, aid posts | Working, kept in server memory |
| Photo uploads | Working, saved to `uploads/` |
| Live updates between open pages | Working (Server-Sent Events) |
| Your location | Working (browser location). The browser asks for permission the first time you open the map. It works on `localhost`; other addresses need HTTPS |
| Removing your own report | Working. Each report gets a secret key that only your browser keeps |
| Shelters | Real flood relief centres (SK Taman Sri Muda, Dewan Kenanga Seksyen 28, CIAST Seksyen 19) with positions from OpenStreetMap. Their capacity is made up |
| SOS rescue | Simulated: the SOS goes from Received to On the way, Nearby and Arrived in about 30 seconds, and a boat moves towards you on the map. Then you answer "Yes, I'm safe" or "Not yet" |
| Checklist, your name, your SOS key | Saved in the browser (localStorage) |
| River, rain and soil readings | Simulated: switch with "Demo: try another situation" at the bottom of the page |
| Database | **Not connected.** Data resets when the server restarts |

Open the site in two browser windows, then send a report, post on the Neighbours page or switch the demo situation in one: the other window updates by itself.

## API

| Method | Path | Does |
| --- | --- | --- |
| GET | `/api/forecast` | Forecast, river readings, alerts and model inputs |
| GET | `/api/reports` | Flood reports, newest first |
| POST | `/api/reports` | New report (multipart form: `depth`, `lat`, `lng`, `note`, `trapped`, optional `photo`). Returns a secret `token` |
| DELETE | `/api/reports/:id` | Remove your report (header `X-Report-Token`) |
| GET | `/api/shelters` | Shelters with capacity |
| GET | `/api/sos` | SOS requests waiting for rescue, with the boat's start point |
| POST | `/api/sos` | Send an SOS (`people`, `vulnerable`, `lat`, `lng`). Returns a secret `token` |
| GET | `/api/sos/:id` | SOS status: `received`, `on_the_way`, `nearby`, `searching`, `arrived`, `safe` or `cancelled` |
| POST | `/api/sos/:id/answer` | Answer "Has the boat reached you?" with `answer`: `safe` or `not_yet` (header `X-SOS-Token`) |
| DELETE | `/api/sos/:id` | Cancel an SOS (header `X-SOS-Token`) |
| GET | `/api/aid` | Aid posts, with a suggested match on open requests |
| POST | `/api/aid` | New post (`kind`, `type`, `name`, `place`, `text`) |
| POST | `/api/aid/:id/respond` | Answer a request or take up an offer |
| POST | `/api/aid/:id/connect` | Match a request with an offer (`offerId`) |
| GET / PUT | `/api/simulation` | Read or set the sensor scenario (`calm`, `rain`, `warning`, `flood`) |
| GET | `/api/events` | Live change notifications (Server-Sent Events) |
| GET | `/api/health` | Server status |

Errors come back as `{ "error": "message" }` with a 4xx or 5xx status.

## Project layout

```
server.js               starts the server
src/app.js              Express app: routes, static files, error handling
src/routes/             one file per API area
src/data/store.js       in-memory data store (replace this to add a database)
src/data/seed.js        real shelters, sample reports and aid posts
src/data/scenarios.js   sensor simulator readings
src/services/           forecast builder, rescue simulator and live-update events
src/middleware/         photo upload and error handler
public/                 the website (HTML, CSS, JavaScript)
uploads/                uploaded photos (created on start)
old-prototype/          the earlier single-file prototype
```

## Connecting a database

All data access goes through `src/data/store.js`. Its functions are async and return plain objects, like database calls do. To connect a database, keep the function names and replace their bodies with queries; the routes and the website don't need to change.
