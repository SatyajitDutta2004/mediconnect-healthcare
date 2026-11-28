# MediConnect deployment notes

The deployment configuration targets Vercel (frontend), Render (API), and MongoDB Atlas.

## Vercel frontend

Create a Vercel project with the repository root (`.`) as its Root Directory. The root `vercel.json` explicitly installs dependencies and builds the frontend from `mediconnect-frontend/mediconnect-frontend`, then serves its `dist` folder with the React Router fallback. Configurations are also included for the intermediate `mediconnect-frontend` folder (the path shown in the Vercel error) and the actual app folder. Leave the install/build commands to `vercel.json`; if overriding them in Vercel settings while the Root Directory is `.`, use:

- Install Command: `cd mediconnect-frontend/mediconnect-frontend && npm ci --include=dev`
- Build Command: `cd mediconnect-frontend/mediconnect-frontend && npm run build`
- Output Directory: `mediconnect-frontend/mediconnect-frontend/dist`

Alternatively, set the Root Directory to `mediconnect-frontend` or `mediconnect-frontend/mediconnect-frontend`; each folder has a matching `vercel.json`.

Set this environment variable for Production (and Preview if required):

```env
VITE_API_URL=https://mediconnect-healthcare-1.onrender.com/api/v1
VITE_ENABLE_PAYMENTS=false
```

The production frontend always uses this canonical Render API URL for any `*.onrender.com` `VITE_API_URL` value, including values left over from an older deployment. Set `VITE_API_URL` to this URL or leave it unset; the `/api/v1` proxy path is for local development only. A non-Render HTTPS API domain can still be configured explicitly.
Keep `VITE_ENABLE_PAYMENTS=false` until Razorpay test credentials are configured in Render. Set it to `true` to show the optional payment action; appointments do not depend on payment.

## Render API

Create a Render Blueprint from the repository root using `render.yaml`. The service uses the backend directory, starts with `npm start`, and exposes `/api/v1/health` for health checks. The persistent disk stores uploaded medical reports; keep one backend instance unless storage is migrated to a shared object store.

Set these values in Render's environment settings:

- `MONGO_URI`: MongoDB Atlas connection string. Configure Atlas network access for the Render service.
- `TRUST_PROXY_HOPS=1` is set by the included Render Blueprint so rate limits use the visitor IP forwarded by Render, rather than grouping all visitors under the proxy IP.
- `ADMIN_EMAIL`: email address allowed to sign in as the provisioned administrator.
- `FRONTEND_URL`: exact deployed frontend origin (no path). The current production origin `https://mediconnect-healthcare-mediconnect-seven.vercel.app`, the previous production origin, and HTTPS preview deployments for this Vercel project are allowed by default. Set this Render variable to the current production origin so production email links use it; additional comma-separated origins are supported.
- `JITSI_DOMAIN`: HTTPS Jitsi host used for video rooms. The Blueprint defaults to `meet.jit.si` for development/demo use; use an organization-managed video provider/domain before handling real patient consultations.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`: production email provider credentials.
- `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`: required to enable payments; use Razorpay test credentials until verified.

Render generates `JWT_SECRET` from the Blueprint. Never commit `.env` files or put private credentials in `VITE_` variables.
Patient and doctor registration requires working SMTP settings to send email verification. Registration and resend attempts now have bounded SMTP timeouts; if delivery fails after an account is saved, the user can request a new verification email without creating a duplicate account.

### Administrator access

The public registration route intentionally does not allow administrator accounts. If `ADMIN_EMAIL` already belongs to a patient account, select **Admin** at `/admin/login` and sign in with that account's current password. The API adds admin access to that configured patient account on successful sign-in while preserving patient access and the patient record. Only the exact `ADMIN_EMAIL` configured on the backend can use the admin role.

For a new administrator account, or to reset the password for an existing patient account, run `npm run create-admin` from the backend directory with `MONGO_URI`, `ADMIN_NAME`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` (12–72 characters) set in the process environment. On Render, run it from the service shell after deployment. The script promotes an existing patient account, resets its password, preserves patient access and the patient record, and invalidates existing sessions; it refuses to modify an existing admin or doctor account. Remove `ADMIN_NAME` and `ADMIN_PASSWORD` after bootstrap, but retain `ADMIN_EMAIL`.

## Before using real patient data

- The frontend currently stores bearer tokens in `localStorage`; replace this with an appropriately protected production session strategy before handling real health data.
- Video rooms currently use the public Jitsi Meet service. Use a provider and configuration approved for your privacy/regulatory requirements before real consultations.
- Jitsi links support browser-based participants; entering a phone number cannot place a video call to that number. Phone dial-in requires a separate telephony/SIP provider, account credentials, and explicit consent. This project does not configure phone-network calling.
- Authentication, appointment rescheduling/cancellation, notifications, reviews/moderation, hospital and department management, doctor clinical entry, medical report uploads, prescription downloads, and administrator audit-log browsing now have frontend workflows. They still require end-to-end testing with patient, doctor, and administrator accounts against a replica-set MongoDB deployment.
- Appointment invoice/PDF generation is not implemented. Email reminders and verification require valid SMTP credentials; Razorpay remains optional and cannot be tested until provider test credentials are configured.
- The project is not certified for real patient data until the session/token and video-provider privacy requirements above are addressed and deployment testing is complete.
- This workspace is not currently a Git repository; Vercel and Render need the project pushed to a connected repository before they can deploy it.

## Local setup

Run the backend from `MediConnect-Backend` with `npm run dev`, and run the frontend from `mediconnect-frontend/mediconnect-frontend` with `npm run dev`. The frontend's `/api` requests are proxied to `http://localhost:4000` by Vite.

Appointment time slots are not generated automatically: a doctor or administrator must create availability before patients can book. Consultation and review pages remain empty until a confirmed appointment gets a video consultation or a completed appointment receives patient feedback; the application does not seed fake patient data.
