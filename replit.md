# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Includes a family car booking web app.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui + wouter

## Artifacts

### Familienauto-Verwaltung (`artifacts/familienauto`)
Mobile-first family car booking app with:
- 3 cars: VW Golf, Ford Transit, Toyota Yaris
- Booking system with conflict detection
- Weekly recurring bookings (8 weeks ahead)
- Name saving via localStorage
- Current user display and visual availability indicators

### API Server (`artifacts/api-server`)
Express 5 REST API with routes:
- `GET /api/cars` — all cars with current booking status
- `GET /api/cars/:carId/bookings` — bookings for a car
- `POST /api/cars/:carId/bookings` — create booking (checks conflicts)
- `DELETE /api/bookings/:bookingId` — delete booking

## Database Schema
- `cars` — id, name, description, color (3 rows seeded)
- `bookings` — id, carId, userName, startDateTime, endDateTime, isRecurring, recurringDayOfWeek, createdAt

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
