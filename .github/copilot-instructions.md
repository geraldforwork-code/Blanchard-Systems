# BandASystems — Copilot Instructions

## Project Overview

**BandASystems** is a band management web application.

- **Frontend**: React 18 + Vite + TypeScript (`frontend/`)
- **Backend**: ASP.NET Core 9 Web API + Entity Framework Core + SQL Server (`backend/BandASystems.Api/`)
- **Features**: Tasks, Roles, Documents, Bookkeeping

## Progress Checklist

- [x] Verify that the copilot-instructions.md file in the .github directory is created.
- [x] Clarify Project Requirements
- [x] Scaffold the Project
- [x] Customize the Project
- [x] Install Required Extensions
- [x] Compile the Project
- [x] Create and Run Task
- [x] Launch the Project
- [x] Ensure Documentation is Complete

## Development Guidelines

- Backend API runs on `http://localhost:5000`
- Frontend dev server runs on `http://localhost:5173`
- Connection string is in `backend/BandASystems.Api/appsettings.json` — update `Server=` for your SQL Server instance
- Run `dotnet ef database update` in `backend/BandASystems.Api/` to apply migrations before first run
- Use **Terminal > Run Task > Start All** to launch both frontend and backend together

## Conventions

- Backend controllers use `api/[controller]` route pattern
- All EF models live in `Models/`, DbContext in `Data/`
- Frontend pages live in `src/pages/`
- Axios base URL is hardcoded to `http://localhost:5000/api/` — adjust in each page file if needed

