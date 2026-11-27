# MediConnect Frontend

React + Vite frontend for the MediConnect healthcare platform.

## Requirements
- Node.js 20 or later
- MediConnect backend running at `http://localhost:4000`
- MongoDB connection working in the backend

## Setup

```bash
cd mediconnect-frontend
npm install
```

Create `.env` in the project root:

```env
VITE_API_URL=/api/v1
```

Vite proxies `/api` to `http://localhost:4000` in development and preview, avoiding browser CORS issues. Set `VITE_API_PROXY_TARGET` if your backend runs elsewhere. For production deployments that do not use this proxy, set `VITE_API_URL` to the backend `/api/v1` URL and allow the deployed frontend origin in backend `FRONTEND_URL`.

Start frontend:

```bash
npm run dev
```

Open `http://localhost:5173`.

Build for production:

```bash
npm run build
npm run preview
```

## Backend integration assumptions

This frontend uses the API prefix `/api/v1` and these route contracts:

- `POST /auth/login`, `POST /auth/register`, `POST /auth/logout`, `GET /auth/me`
- `GET /doctors`
- `GET /appointments/my`, `GET /appointments/doctor`, `POST /appointments`
- `PATCH /appointments/:id/status`, `PATCH /appointments/:id/cancel`
- `GET /medical-records`
- `GET /patients/prescriptions`
- `GET/PUT /patients/profile`
- `GET /doctors/profile`
- `GET /admin/dashboard`, `GET /admin/doctors`
- `PATCH /admin/doctors/:id/approve`, `PATCH /admin/doctors/:id/reject`
- `POST /payments/create-order`, `POST /payments/verify`

Your actual backend routes may differ. Confirm them against your Express route files before testing. If the backend uses different route names, update `src/services/healthService.js`.

## Authentication

The frontend supports JWT returned as `token` from login and sends it as:
`Authorization: Bearer <token>`

It also sends cookies using Axios `withCredentials: true`.

For production, prefer secure HTTP-only cookies over storing JWTs in localStorage. This starter uses localStorage because the backend login response has previously returned a token in JSON.

## Video consultations

Doctors can create a video room for a confirmed appointment, start or cancel a scheduled call, and mark an ongoing call complete. Patients can join once their doctor starts the call. Admins can filter and page through consultation status without being shown private meeting links. Video rooms are hosted by Jitsi Meet.

The backend allows `http://localhost:5173` and `http://127.0.0.1:5173` for local development. Set `FRONTEND_URL` in the backend `.env` to the deployed frontend origin; multiple allowed origins can be comma-separated.

## Razorpay

Razorpay Key Secret must remain in the backend `.env` only. The frontend must receive the public Key ID and an order ID from the backend's create-order endpoint. The frontend must send Razorpay's returned signature fields to the backend verification endpoint. The backend must verify the signature using the secret.

If your create-order response uses different property names, adjust `pay()` in `src/pages/Appointments.jsx`.

## Important integration notes

1. Appointment booking form fields depend on the exact `appointmentController` validation in your backend. The doctor directory is included; wire its booking action to the exact required payload once confirmed.
2. Admin approval route names and response shapes must match your backend. Adjust the two methods in `healthService.js` if needed.
3. Do not put MongoDB URI, JWT secret, Razorpay secret, or other private credentials in any `VITE_` variable. Vite exposes `VITE_` variables to browser code.
4. Backend CORS should allow `http://localhost:5173` and credentials if using cookies.
