# University Technology Festival — CSC336 P31

MERN application structured in the same general style as CampusBazaar: functional React pages, separate CSS, centralized Axios helpers, Express route modules, and Mongoose models.

## Setup
1. Install Node.js 20+ and have a MongoDB database ready.
2. Run `npm install` from the project root.
3. Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI`, `JWT_SECRET`, and admin credentials.
4. Run `npm run seed` once to create demo accounts, a festival, and seven sample events.
5. Run `npm run dev`.
6. Open http://localhost:5173. API health: http://localhost:5000/api/health.

## Seed accounts
Set `ADMIN_PASSWORD` and `SEED_PASSWORD` in `backend/.env` before `npm run seed`.

## Included views
Home, Events, Event Details, Sign In, Register, Participant Dashboard, My Profile, Organizer Dashboard, Manage Events, Admin Dashboard, Users. The judge can sign in and see their identity; no judge dashboard or scoring tools are added because they are not in the brief.

## Rules implemented
- Participants can self-register; admin creates organizer and judge accounts.
- JWT authentication, role checks, and event-owner checks are enforced on the server.
- Event codes are uppercase alphanumeric and immutable; new events are drafts.
- Capacity is an integer 1–20; fee is an integer PKR 0–6,500.
- Festival clock is administrator-controlled and cannot move backwards.
- Event state is derived from the stored festival clock: Upcoming, Open, Closed.
- Only the owner can manage an event. Publication/unpublication is only before opening.
- After a published event opens, only title and description can be edited.
- Maximum two overlapping published workshops at the same fee; competitions are exempt.
- Catalog defaults to Open, Upcoming, Closed; closing time then event code. Six items per page.
- Admin dashboard graphs use API aggregates, not hard-coded chart data.

## Deployment
Deploy the backend and frontend separately over HTTPS. Configure backend environment variables in the hosting provider and set `CLIENT_ORIGIN` to the frontend origin. Set frontend `VITE_API_URL` to the deployed backend URL plus `/api`. Keep the GitHub repository private. Test using a fresh browser, then record the live URL, private repository URL, final commit ID and private test credentials.

## Scope discipline
No attendee registration/payment processing, ticketing, scoring, email notifications, or file uploads are included because they are outside the stated views and rules.
