import React, { useCallback, useEffect, useState } from "react";
import { registrationApi } from "./api.js";
export function useReg(path) {
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState(null);
  const load = useCallback(
    () => registrationApi("get", path).then((r) => setData(r.data)).catch((e) => setMsg({ type: "danger", text: e.response?.data?.message || "Unable to load." })),
    [path],
  );
  useEffect(() => { load(); }, [load]);
  const run = async (method, p, body) => {
    try {
      const r = await registrationApi(method, p, body);
      setMsg({ type: "success", text: r.data.message || "Done." });
      await load();
      return true;
    } catch (e) {
      setMsg({ type: "danger", text: e.response?.data?.message || "Action failed." });
      await load();
      return false;
    }
  };
  return { data, msg, run };
}
export const Msg = ({ msg }) => (msg ? <div className={`alert alert-${msg.type}`} role="alert">{msg.text}</div> : null);
export const names = (list) => (list || []).map((m) => m.name).join(", ");
