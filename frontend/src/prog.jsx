import React, { useCallback, useEffect, useState } from "react";
import { progApi } from "./api.js";
import Navbar from "./components/Navbar.jsx";
export function useProg(path) {
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState(null);
  const [conflicts, setConflicts] = useState([]);
  const load = useCallback(() => (path ? progApi("get", path).then((r) => setData(r.data)).catch((e) => setMsg({ type: "danger", text: e.response?.data?.message || "Unable to load." })) : Promise.resolve()), [path]);
  useEffect(() => { load(); }, [load]);
  const run = async (method, p, body) => {
    try {
      const r = await progApi(method, p, body);
      setMsg({ type: "success", text: r.data.message || "Done." }); setConflicts([]);
      await load();
      return r.data;
    } catch (e) {
      setMsg({ type: "danger", text: e.response?.data?.message || "Action failed." }); setConflicts(e.response?.data?.conflicts || []);
      await load();
      return null;
    }
  };
  return { data, msg, run, conflicts, load, setMsg };
}
export const Msg = ({ msg }) => (msg ? <div className={`alert alert-${msg.type}`} role="alert">{msg.text}</div> : null);
export const Conflicts = ({ list }) => (list?.length ? <ul>{list.map((c, i) => <li key={i}>{c.type === "venue" ? `Venue in use by ${c.eventCode} (${c.title}) ${c.time}` : c.type === "participant" ? `Confirmed participant ${c.name} is also confirmed in ${c.eventCode} (entry ${c.entryId})` : `Judge ${c.name} is booked in ${c.eventCode}`}</li>)}</ul> : null);
export const PublicPage = ({ title, intro, children }) => (
  <>
    <Navbar />
    <main className="catalog-page">
      <div className="catalog-intro"><h1>{title}</h1><p>{intro}</p></div>
      {children}
    </main>
  </>
);
export const slots = Array.from({ length: 19 }, (_, i) => `${String(9 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
export const money = (n) => `PKR ${Number(n || 0).toLocaleString()}`;
