# API operations (base: `/api`, JSON, `Authorization: Bearer <token>`)
All writes are serialized by the lock middleware; the festival clock (never real time) drives every rule.

## Task 1–2 (unchanged)
`/auth/*`, `/festival`, `/events*`, `/users`, `/registration/*` (entries, teams, invitations, withdraw, notices, organizer inspection).

## Task 3 — `/program`
| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | /venues | public | List venues |
| POST | /venues | admin | Create venue (code, name, seats) |
| PUT | /venues/:id | admin | Edit name/seats; reductions must keep allocations |
| GET | /schedule | public | Program by day/venue, remaining places, unscheduled/cancelled flags |
| GET | /events/:id/allocation | organizer (owner) | Current allocation and version |
| PUT | /events/:id/schedule | organizer (owner) | Allocate/move `{venueId,day,startTime,endTime,version}`; 409 on conflict or obsolete version |
| GET | /judges | organizer | Judge accounts |
| PUT | /events/:id/judges | organizer (owner) | Assign three distinct judges |
| POST | /events/:id/attendance/open | organizer (owner) | Open attendance after close |
| GET | /events/:id/attendance | organizer (owner) | Roster and decisions |
| POST | /events/:id/attendance/mark | organizer (owner) | `{entryId,userId,present}` |
| POST | /events/:id/attendance/final | organizer (owner) | Finalize; computes qualification |
| GET | /statements | participant | Invoices, payments, refunds |
| POST | /entries/:id/pay | participant (payer) | Simulated payment `{reference}` |
| GET | /payments | admin | Payments (`?status=Pending`) |
| POST | /payments/:id/verify, /reject | admin | Decide payment (reject needs reason) |
| POST | /refunds | admin | Installment `{entryId,amount,txId}` |
| GET | /admin/statement | admin | By `entryId` or `ref` |
| GET | /admin/report | admin | `?organizer=&event=` totals |
| GET | /admin/events | admin | Event list for filters |
| GET | /admin/audit | admin | `?event=&action=` trail |
| POST | /events/:id/cancel | admin | Cancel `{reason}` |
| GET | /judge/events | judge | Assigned competitions, eligible teams, progress |
| POST | /judge/draft, /judge/submit | judge | Private draft / versioned submission |
| POST | /events/:id/publish-results | organizer (owner) | First publication |
| GET | /results, /results/:id | public | Publications; `?version=` |
| POST | /appeals | participant (captain) | `{eventId,criterion,grounds}` |
| GET | /appeals | admin | Appeals |
| POST | /appeals/:id/rule | admin | `{accept,newScore,reason,reviewedVersion}` |
| GET | /my-schedule | participant | Sessions, waiting, unscheduled |
