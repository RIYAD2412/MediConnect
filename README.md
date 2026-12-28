# MediConnect

MediConnect is a React and Vite appointment-booking demo. Firebase Authentication handles sign-in; the app does not require a backend API.

## Demo data

- The 20 synthetic doctor profiles are in [`json/doctors.json`](./json/doctors.json).
- Doctor search, appointment requests, notifications and profile changes use browser `localStorage`.
- Demo changes are local to the current browser and are not shared between users or devices.
- To reset demo data, clear the `mediconnect-demo-data-v1` entry from the browser's local storage.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and enter your Firebase web app configuration. Enable Email/Password and Google providers in Firebase Authentication.

3. Start the app:

   ```bash
   npm run dev
   ```

## Validation

```bash
npm run build
npm run lint
```
