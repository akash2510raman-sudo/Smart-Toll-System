# Smart Toll Payment and Monthly Pass System

A responsive toll-operations application with a Java 17 / Spring Boot REST API, Spring JDBC, MySQL 8, and a Bootstrap 5 browser frontend. Payment entries are demo records only; the application does not connect to a payment gateway.

## Requirements

- Java 17 or later
- Maven 3.8+
- MySQL Server 8
- VS Code (recommended extensions: Extension Pack for Java and Live Server)

## Database setup

Create the database, then execute the scripts from the project root:

```powershell
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS smart_toll CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci"
Get-Content database\schema.sql | mysql -u root -p smart_toll
Get-Content database\sample_data.sql | mysql -u root -p smart_toll
```

The sample data inserts 12 vehicles and passes/payments covering active, expiring, and expired statuses. Inserts are repeatable.

## Start the backend

From `backend`:

```powershell
$env:DB_USER = "root"
$env:DB_PASSWORD = "your-local-mysql-password"
mvn spring-boot:run
```

The API starts at `http://localhost:8080/api`. The database connection can also be set with `DB_URL`; defaults are in `backend/src/main/resources/application.properties`. Never put production credentials in source control.

## Deploy to Railway

Create a Railway project from this GitHub repository and add a MySQL service. Railway detects the root `Dockerfile` and builds the Spring Boot app. Name the database service `MySQL`, then add these variables to the app service:

```text
DB_URL=jdbc:mysql://${{MySQL.MYSQLHOST}}:${{MySQL.MYSQLPORT}}/${{MySQL.MYSQLDATABASE}}?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=Asia/Kolkata
DB_USER=${{MySQL.MYSQLUSER}}
DB_PASSWORD=${{MySQL.MYSQLPASSWORD}}
DB_INIT_MODE=always
```

`DB_INIT_MODE=always` creates the tables and repeatable demo data on startup. Enable a public domain for the app service in Railway's Networking settings to make the website accessible.

## Start the complete website

The backend packages the files in `frontend/` and serves them as Spring Boot static resources. With the backend running, open **http://localhost:8080** to use the full website and API on the same origin.

## Optional: Live Server frontend in VS Code

For frontend-only iteration, open `frontend/index.html` with the VS Code Live Server extension (typically `http://127.0.0.1:5500`). The frontend automatically calls `http://localhost:8080/api`. If using another API URL, open **Settings** in the app and save its URL; the URL must end in `/api`.

## Main API routes

| Method | Route | Purpose |
|---|---|---|
| GET / POST | `/api/vehicles` | Search/list and register vehicles |
| PUT / DELETE | `/api/vehicles/{vehicleNo}` | Update or remove a vehicle |
| GET / POST | `/api/passes` | Search/list passes or issue one with a recorded demo payment |
| POST | `/api/passes/{passId}/renew` | Renew a pass and atomically record payment |
| GET | `/api/passes/verify?vehicleNo=...` | Verify latest pass |
| GET | `/api/renewals` | Passes expiring within seven days |
| GET | `/api/payments` | Payment history with vehicle, status, and date filters |
| GET | `/api/dashboard` | Database-backed dashboard statistics and chart data |

Pass creation and its demo payment share a database transaction. Vehicle registration numbers are normalized to uppercase. Vehicle records referenced by passes cannot be deleted.
