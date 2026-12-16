"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/** One-time note on the home page after someone deletes their account. */
export default function DeletedNotice() {
  const params = useSearchParams();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (params.get("account") === "deleted") {
      setShow(true);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [params]);
  if (!show) return null;
  return (
    <div role="status" style={{ maxWidth: "var(--max-w)", margin: "0 auto 12px", padding: "0 1.25rem" }}>
      <div className="alert alert-success" style={{ margin: 0 }}>
        Your account has been deleted. Thanks for travelling with us.
      </div>
    </div>
  );
}
