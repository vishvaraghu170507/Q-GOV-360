# NAMMA TN 360 Q-GOV

**Quantum-Powered Public Fund Transparency, Utilization & Smart Governance Platform**

A complete smart governance platform combining Government Fund Management, AI, Quantum Computing, GIS Mapping, Citizen Participation, and Transparency into one integrated system.

## Features

- **Three-Role Architecture**: Fund Admin, Project Admin, Citizen (no contractor login, no citizen self-registration)
- **9 Fund Categories**: MLA, MP, Panchayat, Municipality, State/Central Schemes, CSR, Disaster Relief, Other
- **Every Rupee Transparency**: Detailed expenditure breakdown per project category
- **Quantum Optimization Engine**: Decision-support for fund allocation prioritization
- **AI Corruption Detection**: Budget overruns, delays, duplicate projects, contractor performance
- **GIS Smart Mapping**: Projects, complaints, development heat maps
- **SMS Transparency**: Simulated SMS notifications for rural citizens
- **Citizen Audit**: Post-completion quality verification
- **Complaint Management**: Linked to projects with status tracking
- **Development Scoring**: Area-wise infrastructure scores

## Tech Stack

- **Backend**: Node.js, Express, TypeScript, Prisma, SQLite
- **Frontend**: React, Vite, TypeScript, Tailwind CSS, Leaflet, Recharts
- **Auth**: JWT with role-based access control

## Quick Start

### Backend

```bash
cd backend
npm install
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```

API runs at `http://localhost:3001`

### Frontend

```bash
cd frontend
npm install
npm run dev
```

App runs at `http://localhost:5173`

## Reset to empty dashboards

```bash
cd backend
npm run db:reset
```

This clears all demo data and keeps only admin accounts + empty fund categories.

## Admin Accounts (no built-in demo emails)

| Role | How to get access |
|------|-------------------|
| **Fund Admin** | First visit → **Fund Admin** tab → one-time registration with your official email |
| **Project Admin** | Fund Admin creates your account with your real official email |
| **Citizen** | **Citizen** tab → Sign Up → Fund Admin verifies once → login with OTP |

## Architecture

```
Fund Release → Quantum Optimization → Project Creation → Contractor Uploads
    → Project Admin Verification → AI Analysis → Citizen Dashboard → Citizen Audit
```

Quantum Computing acts as **decision-support** — Project Admin makes final funding decisions.

## License

Built for Smart Governance Hackathon — Tamil Nadu
