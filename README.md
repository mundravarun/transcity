# Transcity

Mumbai journey planner (local train, metro, monorail, BEST bus, ferry, auto and taxi) from official, owner-supplied static timetables.

Live at **https://transcity.in/app/** on Hostinger.

## Layout
- `app/` the web app (static files; no build step)
- `api/` the backend: one PHP file, data in SQLite outside the web folder (`../transcity-data/transcity.sqlite`)
- `.htaccess` HTTPS, compression, caching, `/` opens the app

## Deploy
Hostinger pulls this repository into `public_html`. Push to `main`, then pull on Hostinger (Git section of hPanel, or ask Claude).

## Admin
Open `https://transcity.in/app/#/admin` and paste the admin key. Only its SHA-256 hash is in `api/index.php`; to change the key, put the hash of a new one there.

## Data
Profiles (name, mobile, home station), usage counts and city requests are stored in the SQLite file. Back it up from hPanel File Manager (`domains/transcity.in/transcity-data/`).
