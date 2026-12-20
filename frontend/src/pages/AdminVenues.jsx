import React, { useContext, useState } from "react";
import DashboardLayout from "../components/DashboardLayout.jsx";
import { UserContext } from "../context/UserContext.jsx";
import { useProg, Msg } from "../prog.jsx";
function Row({ v, run }) {
  const [f, setF] = useState({ name: v.name, seats: v.seats });
  return (
    <tr>
      <td>{v.code}</td>
      <td><input className="form-control form-control-sm" aria-label="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></td>
      <td><input className="form-control form-control-sm" aria-label="Seats" type="number" value={f.seats} onChange={(e) => setF({ ...f, seats: e.target.value })} /></td>
      <td><button className="btn btn-outline-soft btn-sm" onClick={() => run("put", `/venues/${v._id}`, f)}>Save</button></td>
    </tr>
  );
}
export default function AdminVenues() {
  const { user } = useContext(UserContext);
  const { data, msg, run } = useProg("/venues");
  const [f, setF] = useState({ code: "", name: "", seats: "" });
  return (
    <DashboardLayout role="admin" user={user} title="Venues" subtitle="Maintain venue codes, names and seat counts.">
      <Msg msg={msg} />
      <div className="settings-card mb-3 d-flex gap-2 flex-wrap">
        <input className="form-control w-auto" aria-label="Code" placeholder="Code" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} />
        <input className="form-control w-auto" aria-label="Name" placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input className="form-control w-auto" aria-label="Seats" type="number" placeholder="Seats" value={f.seats} onChange={(e) => setF({ ...f, seats: e.target.value })} />
        <button className="btn btn-primary" onClick={async () => { if (await run("post", "/venues", f)) setF({ code: "", name: "", seats: "" }); }}>Create Venue</button>
      </div>
      <div className="table-responsive"><table className="table data-table">
        <thead><tr><th>Code</th><th>Name</th><th>Seats</th><th></th></tr></thead>
        <tbody>{data?.venues.map((v) => <Row key={v._id + v.seats} v={v} run={run} />)}</tbody>
      </table></div>
    </DashboardLayout>
  );
}
