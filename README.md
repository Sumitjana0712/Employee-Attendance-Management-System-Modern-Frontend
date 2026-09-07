# Employee Attendance Management System

A full-stack Employee Attendance Management System built with React, Vite, Node.js, Express, MongoDB and JWT authentication. The existing backend has been preserved; this version focuses on a modern, professional frontend and clean API integration.

## Assignment Requirements Covered

The frontend supports the assignment requirements:

- Employee Login & Registration
- Attendance Check-In / Check-Out
- Working Hours display
- Leave balance and leave deduction visibility
- HR Dashboard
- Employee Dashboard
- Attendance Status Tracking
- Leave application and HR approval/rejection

The business rules and calculations remain in the existing backend.

## Project Structure

```text
Attendance_System-main/
├── backend/                 # Existing Express + MongoDB backend
└── frontend/                # Updated React + Vite frontend
    ├── .env
    ├── .env.example
    ├── src/
    │   ├── api/              # Axios API client
    │   ├── components/       # Reusable UI components
    │   ├── context/          # Authentication state
    │   └── pages/            # Login, Register, Employee and HR dashboards
    └── vite.config.js
```

## Frontend Changes

Only the frontend was redesigned. The backend source files were not changed.

### UI/UX

- Modern professional dashboard layout
- Responsive sidebar navigation
- Clean login and registration screens
- Employee attendance action card
- HR attendance overview
- Employee directory
- Leave request cards and status badges
- Attendance history tables
- Loading states and user-friendly API error messages
- Responsive layout for desktop, tablet and mobile

### Backend Integration

The frontend uses Axios with a centralized API client. JWT authentication is automatically added to authenticated requests.

Frontend environment file:

```env
VITE_API_URL=http://localhost:5000/api
```

If your backend runs on another host or port, change only `VITE_API_URL` in `frontend/.env`.

## How to Run

### 1. Start the backend

```bash
cd backend
npm install
npm run dev
```

The backend normally runs at:

```text
http://localhost:5000
```

The backend requires MongoDB and its own environment configuration. Use the existing backend `.env.example` if present.

### 2. Start the frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Then open:

```text
http://localhost:5173
```

## API Routes Used by the Frontend

| Feature | API |
|---|---|
| Login | `POST /api/auth/login` |
| Registration | `POST /api/auth/register` |
| Current user | `GET /api/auth/me` |
| Check-in | `POST /api/attendance/check-in` |
| Check-out | `POST /api/attendance/check-out` |
| Today's attendance | `GET /api/attendance/today` |
| Attendance history | `GET /api/attendance/history` |
| Employee dashboard | `GET /api/dashboard/employee` |
| HR dashboard | `GET /api/dashboard/hr` |
| Employee directory | `GET /api/dashboard/employees` |
| My leaves | `GET /api/leave/my` |
| Apply leave | `POST /api/leave/apply` |
| HR leave requests | `GET /api/leave/all?status=Pending` |
| Review leave | `PUT /api/leave/:id/review` |
| Mark absentees | `POST /api/attendance/mark-absentees` |

## Important Notes

- Do not put MongoDB credentials or JWT secrets in the frontend `.env`.
- `VITE_API_URL` is a frontend URL and is safe to use for the API base address.
- The frontend `.env` is intentionally included in this assignment ZIP as requested.
- For production deployment, use environment-specific configuration and HTTPS.

## Validation

The modified frontend was checked for import consistency, route/API alignment and source-level syntax issues. A production build should be run after `npm install` in a normal network-enabled environment:

```bash
cd frontend
npm install
npm run build
npm run lint
```
