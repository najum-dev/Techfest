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
- **P1**: Participants enter workshops individually and competitions as teams. (Already implemented)
- **P2**: Each entry occupies one place in its event. (Already implemented)
- **P3**: View vacancies/queue/status, request/join waiting, review confirmations and allowance. (Already implemented)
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
- **P4**: Organizers may inspect only their own events. For each, they see capacity, occupancy, vacancies, queue size, ordered claims, rosters, entry status and every member blocking a claim. Eligible waiting entries precede new applicants. No place remains vacant while an eligible claim exists.
- **P5**: Only the captain may invite registered participants by email or revoke an outstanding invitation. A team cannot have two outstanding invitations for the same person. An invitation reserves no place. Only its recipient may accept or decline it. Invitees receive notice of invitations and revocations. Captains receive acceptance and refusal notices.
- **P6**: Before registration closes, the workshop entrant, the captain recorded on a team entry or the event owner may withdraw an active entry. The owner must give a reason. After a withdrawal, all eligible waiting claims across open events must be settled without displacing existing confirmations. Among open events with vacancies, the event with the smallest entry capacity takes precedence. Ties follow ascending event code, compared as text.
- **P7**: Only the captain may enter a team, submitting all 2 to 4 accepted members together. An event accepts entries only while open. When a place is available, a request must be declined if anyone on the entry has reached that limit. These rules apply equally to simultaneous requests. Duplicate submissions must never create a second active entry. Invalid or unauthorized actions leave all records unchanged.
- **P8**: Each member's history retains the entry ID, event code, original roster and captain, submission time, actual confirmation time where applicable and current status. Promotion preserves the original ID and submission time.
- **P9**: Within each event, division A ranks ahead of division B, followed by division C. The division belongs to the workshop entrant or the captain recorded at submission. Within a division, earlier waiting requests take precedence even when recorded in the same minute. An entry blocked by any member's limit retains its position.
- **P10**: Joining or forming a team causes the participant's other pending invitations for that competition to expire. Their records must distinguish invitations received from those sent and retain the competition, team, sender, recipient, time and outcome, including declines, revocations and expirations.
- **P11**: Confirmation or placement on the waiting list locks the roster and captaincy and expires the team's outstanding invitations. Both statuses count as active. Nobody may appear in two active entries for the same event. Withdrawal unlocks the team, but only a confirmed entry releases a place and personal allowance. Repeating a withdrawal has no further effect. A fresh entry receives a new ID and no former priority.
- **P12**: Each entrant receives the initial decision, promotion, withdrawal with any reason, and waiting-list expiry as applicable. Each change generates one dated notice per recipient identifying the event, action and team or entry. Rejected or repeated actions generate none. Participants can mark notices as read. Read status and unread counts persist across sessions.
- **P13**: Members may leave while the roster is unlocked. A captain who wishes to leave must first transfer leadership to another accepted member. Membership changes are permitted only during open registration. The festival clock governs all activity. At each closing time, outstanding invitations and waiting entries expire, waiting teams unlock and confirmations stand. Every closing time crossed by a clock advance takes effect.
- **P14**: Outcomes must be current on refresh. Access must respect roles, support mobile navigation and allow direct links to each view.
- **P15**: Deploy over HTTPS and push the same version to main. Leave a workshop and competition open. Privately submit the live and repository URLs, commit ID and dedicated access for the administrator, both organizers and a participant. Keep credentials out of GitHub.

## Deployment
Deploy the backend and frontend separately over HTTPS. Configure backend environment variables in the hosting provider and set `CLIENT_ORIGIN` to the frontend origin. Set frontend `VITE_API_URL` to the deployed backend URL plus `/api`. Keep the GitHub repository private. Test using a fresh browser, then record the live URL, private repository URL, final commit ID and private test credentials.

## Scope discipline
No attendee registration/payment processing, ticketing, scoring, email notifications, or file uploads are included because they are outside the stated views and rules.
P4-P15 rules 
