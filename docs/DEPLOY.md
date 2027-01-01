# Put it online

## Railway (recommended for the demo)

1. railway.com, sign in with GitHub, **New Project**, **Deploy from GitHub repo**, choose this repository. It finds the `Dockerfile` by itself.
2. Open the service, **Settings**, **Networking**, **Generate Domain**. If it asks for a port: 8080.
3. Optional, so that data survives a new version: right-click the canvas, **Volume**, attach it to the service with the path `/data`. Or add **Postgres** and set `DATABASE_URL` to its reference.

## Render

New, **Blueprint**, this repository. `render.yaml` holds the settings. The free plan sleeps after 15 minutes without a visitor and then needs about a minute to wake up.

## Any machine with Docker

```bash
docker build -t vendor-desk . && docker run -p 8080:8080 -v vendor-data:/data vendor-desk
```

## Before real vendors use it

- `DEMO=0`, `DESK_PASSWORD`, `INTAKE_TOKEN`, `PUBLIC_URL`
- Keys of the providers, one run against their test environment
- Mail service and sender address
- Postgres with backups, `KEEP_DAYS` as your legal team wants it
