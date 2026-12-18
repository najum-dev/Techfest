import { useEffect, useState } from "react";
import { handleGetFestivalFunction } from "./api.js";
export function useFestival() {
  const [festival, setFestival] = useState(null);
  useEffect(() => {
    const load = () => handleGetFestivalFunction().then((r) => setFestival(r.data.festival)).catch(() => {});
    load();
    window.addEventListener("clock", load);
    return () => window.removeEventListener("clock", load);
  }, []);
  return festival;
}
