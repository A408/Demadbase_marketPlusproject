# Local MongoDB setup

The backend defaults to `mongodb://127.0.0.1:27017/marketpulse`. The API cannot start until a MongoDB server is listening at that address.

## Option A: Docker (recommended for a consistent local setup)

Requirements: Docker Desktop installed and running.

From the repository root:

```bash
docker compose up -d mongodb
docker compose ps
```

Wait until the MongoDB container reports `healthy`, then start the application:

```bash
npm run dev
```

Convenience scripts are also available:

```bash
npm run db:up
npm run db:down
```

The named Docker volume `marketpulse-mongodb-data` preserves local database data when the container is stopped or recreated. `npm run db:down` stops the container but does not delete the volume. To intentionally delete local database data, run `docker compose down -v`.

## Option B: Existing local MongoDB installation (Windows)

Open PowerShell as Administrator and run:

```powershell
Get-Service MongoDB
Start-Service MongoDB
```

If the service name is different, inspect installed services:

```powershell
Get-Service *mongo*
```

Verify the server:

```bash
mongosh "mongodb://127.0.0.1:27017/marketpulse"
```

If `mongosh` is not recognized, install MongoDB Community Server and MongoDB Shell, or use Docker Option A.

## Verify the backend configuration

Check `backend/.env` and make sure it contains:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/marketpulse
```

Copy the template if the file does not exist:

```bash
cp backend/.env.example backend/.env
```

Do not commit `backend/.env` or production credentials.

## Troubleshooting

- `ECONNREFUSED 127.0.0.1:27017`: MongoDB is stopped, Docker Desktop is stopped, or the container/service failed to start.
- Container is unhealthy: inspect `docker compose logs mongodb`.
- Port already allocated: another MongoDB instance may already be using 27017. Use that instance, or change the host port in `compose.yaml` and update `MONGODB_URI` to match.
- Atlas URI: use the exact connection string from MongoDB Atlas in `backend/.env`; ensure the database user's credentials and network access are configured.

The API intentionally fails fast when the database is unavailable. Starting without MongoDB would leave core CRM, authentication and analytics operations unusable.
