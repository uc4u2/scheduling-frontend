import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { LegacyServiceModal } from "@next/components/public/LegacyServiceModal";
function Fixture() {
  const [open, setOpen] = useState(false);
  const src = new URLSearchParams(location.search).get("src") || "/services/12?embed=1";
  return <main style={{ padding: 24 }}><h1>Fictional salon</h1>
    <button type="button" onClick={() => setOpen(true)}>Open booking</button>
    <LegacyServiceModal open={open} onClose={() => setOpen(false)} src={`http://booking-fixture.test${src}`} title="Salon booking" companySlug="fixture" panelRadius="12px" />
  </main>;
}
createRoot(document.getElementById("root")).render(<Fixture />);
