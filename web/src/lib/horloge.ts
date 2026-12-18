import { useEffect, useState } from "react";

/** Date courante, rafraîchie à chaque seconde (ou minute) pile. */
export function useMaintenant(pas: "seconde" | "minute" = "minute"): Date {
  const [d, setD] = useState(() => new Date());
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const caler = () => {
      const now = new Date();
      setD(now);
      const ms = pas === "seconde" ? 1000 - now.getMilliseconds() : 60000 - now.getSeconds() * 1000 - now.getMilliseconds();
      t = setTimeout(caler, ms + 5);
    };
    caler();
    return () => clearTimeout(t);
  }, [pas]);
  return d;
}
