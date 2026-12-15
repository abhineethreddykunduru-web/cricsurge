# CricSurge — Live Scores, Commentary, Rankings & Analysis

**Live site:** https://cricsurge7.xo.je/

**Every ball. Every league. One home for cricket.**

CricSurge is a free cricket hub for fans: live scores, ball-by-ball commentary, full scorecards, results, upcoming fixtures, ICC rankings and player stats — for internationals and franchise leagues, men's and women's cricket, all in one place.

It is a small, independent project built by one student developer in November–December 2026. It is a website, not a downloadable package, so it has no downloads, no dependent packages and no dependent repos. It is honest about that below.

---

## What you can do on the site

- **Live scores** — scores refresh from the live feed every 60 seconds, free, no sign-up.
- **Full scorecard** — every innings, fall of wickets, bowling figures. A finished match always shows its final result, never as live.
- **Match Centre** — today's matches, men and women, international and franchise.
- **Latest results** — finished matches from the last round of play.
- **Upcoming fixtures** — the next three weeks, with live countdown timers.
- **Leagues & tournaments** — WBBL, ILT20, BBL, Super Smash, WPL, SA20, Border–Gavaskar Trophy, U19 World Cups, IPL, World Cup 2027 and more.
- **ICC rankings** — top 5 in every list, men and women, Test / ODI / T20I (teams, batting, bowling).
- **Star Players** — career profiles for 12 players, men and women on one stage, with official ICC headshots. Tap a player for full stats.
- **Stats Leaders** — all-time leader lists in men's and women's international cricket, with Men's/Women's jump buttons. Men: most Test runs, ODI runs, T20I runs, Test wickets, ODI wickets, T20I wickets, most international hundreds. Women (top 10 each, as of 15 December 2026): most ODI runs, ODI wickets, T20I runs, T20I wickets, Test runs, Test wickets, and most ODI centuries — each card links its source.
- **Fantasy game** — pick your XI from 24 players, predict match winners, vote in fan polls and climb the leaderboard.
- **Cricket News** — the latest headlines, men's and women's, each with its source and date.
- **Tournament Centre** — points tables for the tournaments running now (BBL, ILT20), with upcoming leagues and their start dates.
- **Match of the Day, Player of the Day, On This Day** — the day's big match, standout performance and cricket history for the date.
- **Daily quiz** — five questions from the site's verified stats, best score saved in your browser.
- **Search** — filter players by name and fixtures by team as you type.
- **Deep Analysis** — the stories behind the scorecard, written from the match.

### Star Players (stats as of early December 2026)

Kohli, Rohit Sharma, Bumrah, Gill, Root, Smith, Williamson, Ravindra, Mandhana, Perry, Wolvaardt, Sciver-Brunt.

Stats were checked against ESPNcricinfo profile data (via moneycontrol player pages), cross-checked against Wikipedia, cricket.com.au and Cricsheet-based sources. Where sources disagreed, the disagreement is shown on the site instead of hidden — for example Bumrah's Test wickets are listed as 238 by one source and 239 by another. The women's all-time leader lists were researched and added on 15 December 2026 from ESPNcricinfo records and cross-checked sources; where sources disagree (for example Stafanie Taylor's ODI runs, 6,396 vs 6,398) the disagreement is shown on the card. Active players' totals will move during the India Women tour of South Africa (16–30 December 2026), so those cards carry that warning.

---

## How the live scores work

- The page checks the live feed every 60 seconds and updates by itself.
- Live data comes through `api/live.php`, a small server-side proxy on the site's own server. It calls the CricketData (CricAPI) live-score feed and caches the result for 15 minutes, so one shared upstream call serves every visitor.
- The API key lives only on the server and is never in the page. The proxy strips any key fields from its responses before sending them to the browser.
- The free CricketData tier allows 100 hits per day — the 15-minute cache keeps the site inside that limit.
- A free live-scores widget (CricTimes) is also embedded on the page as a second free feed, so scores keep updating even if the proxy feed is empty or unreachable. If either feed goes down, the dated snapshot, scorecard, rankings and analysis on the page stay as they are.

---

## Project structure

```
index.html          The whole CricSurge site (single file: HTML, CSS, JavaScript)
sitemap.xml         Sitemap for Google (points at the live site)
robots.txt          Crawler rules + sitemap location
README.md           This file — features, live-feed design, status
CHANGELOG.md        Dated history of site and repo updates
LICENSE             MIT licence
.gitignore          Keeps private/server-only files out of the repo
api/live.php        Server-side proxy for the CricketData live feed (see note below)
drone-show/         A separate creative experiment in this repo: a drone light-show
                    portrait page (drone-show.js, photo.js, style.css, index.html)
```

> **Note on `api/live.php`:** this file is not in this public repo. It contains a private API key, and a private key must never be published on GitHub. The live site runs its own copy on its server. If you want to run the live feed yourself, copy the shape of the proxy described above, put your own CricketData key in a server-side file that is never committed, and keep it out of the browser.

---

## Run it locally

No build step, no install.

```bash
# Static preview (live scores will not work — the proxy needs a PHP server)
python3 -m http.server 8000
# then open http://localhost:8000
```

For live scores, serve the site from a PHP server with your own CricketData key in a server-side-only file (see the note above), and point the page at your proxy.

---

## Tech used

- HTML, CSS and JavaScript — one single-file site, dark navy + lime design
- PHP — the small `api/live.php` proxy on the server
- CricketData (CricAPI) — live scores and ball-by-ball, Lifetime Free tier (100 hits/day)
- CricTimes widget — free embedded live-scores feed
- ESPNcricinfo data (via moneycontrol player pages) and ICC rankings — player stats and leader lists, each labelled with its as-of date

---

## How the website and this repo stay in sync

The live website and this repository are updated together: when a new version of the site is deployed, the same `index.html` and an updated README/CHANGELOG are committed here, so the repo always shows the current site — never an old copy.

Code changes are reviewed before they land: CodeRabbit is connected to this repository (15 December 2026) and reviews pull requests for bugs, security issues and code quality. The private `api/live.php` key file is never committed (see the note above).

## Project status — stated honestly

- Built by one person, November–December 2026. First version live 30 November 2026; player pages added 3 December 2026; official ICC headshots and the fantasy game added 10 December 2026; news section, tournament points tables, homepage spotlight fix, daily quiz, search, sticky mobile nav, footer pages, SEO tags and a clean-design pass added 15 December 2026; women's all-time leader lists (7 top-10 cards with sources) added later the same day.
- Public repo, main branch. As of 7 December 2026: **0 stars, 0 forks, no external contributors yet.**
- No downloads, no dependents: it is a website people visit, not a library other projects install.
- The work is real and verifiable: open the live site and every feature above is there to use — live scores, the full drawn-Test scorecard (New Zealand vs India, Christchurch, 1 December 2026), rankings, 12 player profiles with ICC headshots, the leader lists and the fantasy game.
- Stats on the site carry as-of dates and are refreshed when the source data moves. Fast-moving lists (for example most T20I wickets) are labelled with their date.
- See `CHANGELOG.md` for the dated update history.

## Contributing

Issues and pull requests are welcome. Please keep stats honest: every figure needs a source and an as-of date, and disagreements between sources should be shown, not smoothed over.

## License

MIT — see `LICENSE`.
