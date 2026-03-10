# BandASystems

A band management web application for tracking tasks, roles, documents, and bookkeeping.

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + TypeScript |
| Backend | ASP.NET Core 9 Web API (C#) |
| Database | SQL Server + Entity Framework Core |

## Getting Started

### Prerequisites

- [.NET 9 SDK](https://dotnet.microsoft.com/download)
- [Node.js 18+](https://nodejs.org/)
- SQL Server (local or remote)

### 1. Configure the database connection

Edit `backend/BandASystems.Api/appsettings.json` and update the connection string:

```json
"DefaultConnection": "Server=YOUR_SERVER;Database=BandASystems;Trusted_Connection=True;TrustServerCertificate=True;"
```

### 2. Apply migrations

```bash
cd backend/BandASystems.Api
dotnet ef database update
```

### 3. Run the app

Use **Terminal > Run Task > Start All** in VS Code to start both servers, or run manually:

```bash
# Backend (http://localhost:5000)
cd backend/BandASystems.Api
dotnet run

# Frontend (http://localhost:5173)
cd frontend
npm run dev
```

## Features

- **Tasks** — Create and manage band tasks with priority, status, and assignments
- **Roles** — Define roles within the band or organization
- **Documents** — Track contracts, riders, invoices, and other files
- **Bookkeeping** — Record income and expenses with category breakdowns and balance summary

## API Endpoints

| Resource | Endpoints |
|---|---|
| Tasks | `GET/POST /api/tasks`, `GET/PUT/DELETE /api/tasks/{id}` |
| Roles | `GET/POST /api/roles`, `GET/PUT/DELETE /api/roles/{id}` |
| Documents | `GET/POST /api/documents`, `GET/PUT/DELETE /api/documents/{id}` |
| Bookkeeping | `GET/POST /api/bookkeeping`, `GET/PUT/DELETE /api/bookkeeping/{id}`, `GET /api/bookkeeping/summary` |
