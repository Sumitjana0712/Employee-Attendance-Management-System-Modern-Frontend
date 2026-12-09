# Employee Attendance Management System

A full-stack employee attendance platform with a React/Vite frontend and a Node.js, Express, MongoDB backend. It supports password and optional face authentication, employee attendance tracking, leave requests, and HR administration.

## Features

### Employee Features

- Register and log in with email and password
- Optional face enrollment and face login
- Face verification for check-in and check-out
- Check in and check out for the current day
- View working hours and recent attendance history
- View monthly attendance summary and attendance rate
- View available leave balance
- Apply for leave
- View submitted leave requests and their status
- Use the responsive interface on desktop, tablet, or mobile
- Switch between light and dark themes

### HR Features

- View the employee directory
- Search employees by name, email, employee ID, or department
- View today's attendance overview and status counts
- Review pending leave requests
- Approve or reject leave requests
- Mark unrecorded employees as absent
- View attendance records for the current day

## Face Authentication

Face authentication is implemented with `@vladmandic/face-api` in the browser.

- Face descriptors contain 128 numeric values
- Models are loaded from the face-api CDN
- Enrollment is available during registration or from the employee dashboard
- Face login compares the captured descriptor with enrolled users
- Enrolled users must verify their face for check-in and check-out
- Password login remains available as a fallback

Camera access requires a supported browser and a secure context:

- `localhost` for local development
- HTTPS for deployed environments

## Technology Stack

### Frontend

- React 19
- Vite 8
- React Router DOM
- Axios
- `@vladmandic/face-api`
- Custom CSS
- ESLint

### Backend

- Node.js
- Express
- MongoDB with Mongoose
- JWT authentication
- bcryptjs password hashing
- CORS
- dotenv

## Project Structure

```text
Employee-Attendance-Management-System-Modern-Frontend/
├── backend/
│   ├── config/
│   │   └── db.js
│   ├── middleware/
│   │   └── auth.js
│   ├── models/
│   │   ├── Attendance.js
│   │   ├── Leave.js
│   │   └── User.js
│   ├── routes/
│   │   ├── attendance.js
│   │   ├── auth.js
│   │   ├── dashboard.js
│   │   └── leave.js
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
└── README.md
```

## Prerequisites

- Node.js 20 or newer
- npm
- MongoDB Atlas or a local MongoDB server
- A modern browser with camera support

## Environment Configuration

### Backend

Create `backend/.env` with the required settings:

```env
MONGO_URI=mongodb://127.0.0.1:27017/attendance-system
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d
PORT=5000
DEFAULT_ANNUAL_LEAVE_BALANCE=20
FULL_DAY_HOURS=8
HALF_DAY_MIN_HOURS=4
LATE_AFTER_TIME=10:00
```

Adjust the attendance values according to your organization's rules.

### Frontend

Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

For a deployed backend, set `VITE_API_URL` to the deployed API address, for example:

```env
VITE_API_URL=https://your-domain.example/api
```

Do not store MongoDB credentials or JWT secrets in the frontend environment file.

## Installation and Running

### 1. Start MongoDB

Ensure MongoDB is running locally or that `MONGO_URI` points to MongoDB Atlas.

### 2. Start the backend

```bash
cd backend
npm install
npm run dev
```

The backend runs at:

```text
http://localhost:5000
```

A health endpoint is available at:

```text
GET http://localhost:5000/api/health
```

### 3. Start the frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open:

```text
http://localhost:5173
```

Allow browser camera access before using face enrollment, face login, or face attendance verification.

## API Routes

### Authentication

| Feature | Method | Route |
|---|---|---|
| Register | `POST` | `/api/auth/register` |
| Password login | `POST` | `/api/auth/login` |
| Face login | `POST` | `/api/auth/face-login` |
| Face enrollment | `POST` | `/api/auth/face/enroll` |
| Current user | `GET` | `/api/auth/me` |

### Attendance

| Feature | Method | Route |
|---|---|---|
| Check in | `POST` | `/api/attendance/check-in` |
| Check out | `POST` | `/api/attendance/check-out` |
| Today's record | `GET` | `/api/attendance/today` |
| Attendance history | `GET` | `/api/attendance/history` |
| All attendance records | `GET` | `/api/attendance/all` |
| Mark absentees | `POST` | `/api/attendance/mark-absentees` |

### Leave

| Feature | Method | Route |
|---|---|---|
| Apply for leave | `POST` | `/api/leave/apply` |
| My leave requests | `GET` | `/api/leave/my` |
| Pending/all leave requests | `GET` | `/api/leave/all` |
| Approve or reject leave | `PUT` | `/api/leave/:id/review` |

### Dashboards

| Feature | Method | Route |
|---|---|---|
| Employee dashboard | `GET` | `/api/dashboard/employee` |
| HR dashboard | `GET` | `/api/dashboard/hr` |
| Employee directory | `GET` | `/api/dashboard/employees` |

## Attendance and Leave Rules

- An employee may check in once per day.
- An employee must check in before checking out.
- Working hours are calculated when an employee checks out.
- Less than the configured half-day minimum is recorded as `Half-day` and may deduct leave balance.
- Check-ins after `LATE_AFTER_TIME` are recorded as `Late`.
- Leave dates must be valid and cannot end before they start.
- Leave requests cannot overlap existing non-rejected requests.
- Leave balance must cover the requested number of days.
- HR approval deducts leave balance and creates `On Leave` attendance records for the approved date range.
- Rejected leave requests do not deduct leave balance.

## Recent Fixes

- Restored the employee leave submission form and date validation
- Fixed leave overlap and insufficient-balance handling
- Added past-date and date-range leave validation
- Improved face camera startup and cleanup
- Disabled face capture until the camera is ready
- Improved face model and camera error messages
- Restored complete application CSS styles after the face-authentication update
- Added safe face descriptor validation and face enrollment handling
- Improved face login and attendance verification
- Fixed normalized email handling during login and registration

## Validation

Run the frontend checks before deployment:

```bash
cd frontend
npm install
npm run build
npm run lint
```

Run the backend directly to check startup:

```bash
cd backend
npm install
npm run start
```

Also verify:

- Registration and password login
- Optional face enrollment and face login
- Employee and HR route access
- Check-in and check-out
- Leave submission and overlap prevention
- HR leave approval/rejection
- Desktop and mobile layouts
- Camera permission behavior

## Security Notes

- JWT tokens are stored by the frontend in local storage
- Passwords are hashed by bcryptjs before database storage
- Face descriptors are stored separately and are not returned in standard user objects
- Use a strong, private `JWT_SECRET` in production
- Use HTTPS for production face authentication
- Restrict MongoDB network access and use environment-specific credentials
