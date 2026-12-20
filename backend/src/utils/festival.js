import Festival from "../models/Festival.js";
import Event from "../models/Event.js";
import httpError from "./httpError.js";
export async function getFestival() {
  const festival = await Festival.findOne();
  if (!festival) throw httpError(409, "Festival has not been configured.");
  return festival;
}
export function eventState(event, clock) {
  if (event.isCancelled) return "Cancelled";
  if (!event.published) return "Draft";
  if (+clock < +event.openingAt) return "Upcoming";
  if (+clock < +event.closingAt) return "Open";
  return "Closed";
}
export function eventAllocationState(event) {
  if (!event.published) return "Draft";
  // An event awaiting allocation (no venue/day scheduled yet) is "Unscheduled"
  if (!event.venue || !event.day) return "Unscheduled";
  return eventState(event, new Date());
}
export function asPublicEvent(event, clock) {
  const value = event.toObject ? event.toObject() : event;
  delete value.judges; delete value.appeals;
  return {
    ...value,
    state: eventState(value, clock),
    owner:
      value.owner && typeof value.owner === "object"
        ? { _id: value.owner._id, name: value.owner.name }
        : value.owner,
  };
}
export function validateEventDates(openingAt, closingAt, festival) {
  const open = new Date(openingAt), close = new Date(closingAt);
  if (Number.isNaN(+open) || Number.isNaN(+close)) throw httpError(400, "Enter valid opening and closing date-times.");
  open.setSeconds(0, 0); close.setSeconds(0, 0);
  if (+open >= +close) throw httpError(400, "Opening must be earlier than closing.");
  if (+close >= +new Date(festival.firstDate + "T00:00:00+05:00")) throw httpError(400, "Closing must be before 00:00 on the first festival date.");
  return { open, close };
}
export async function assertWorkshopLimit(candidate, excludeId = null) {
  if (candidate.format !== "Workshop" || !candidate.published) return;
  const filter = { published: true, format: "Workshop", fee: candidate.fee };
  if (excludeId) filter._id = { $ne: excludeId };
  const peers = await Event.find(filter);
  const start = +new Date(candidate.openingAt),
    end = +new Date(candidate.closingAt);
  const points = [
    start,
    ...peers
      .flatMap((event) => [+event.openingAt, +event.closingAt])
      .filter((time) => time > start && time < end),
  ].sort((a, b) => a - b);
  for (const point of points) {
    const active = peers.filter(
      (event) => +event.openingAt <= point && point < +event.closingAt,
    ).length;
    if (active >= 2)
      throw httpError(
        409,
        "Publication rejected: no more than two published workshops with the same entry fee may overlap.",
      );
  }
}
