import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { LegacyServiceModal } from "@next/components/public/LegacyServiceModal";
import { AutoSizingTransactionalIframe } from "@next/components/public/AutoSizingTransactionalIframe";
function Fixture() {
  const [id, setId] = useState(null);
  const base = location.pathname.startsWith("/fixture/") ? "/fixture" : "";
  const legacyBase = location.hostname === "alias-fixture.test" ? "http://classic-fixture.test" : base ? "http://app.localhost/fixture" : location.origin;
  const src = `${legacyBase}/services/${id}?embed=1&dialog=1&mode=modal&site=fixture`;
  if (location.pathname === `${base}/basket`) return <AutoSizingTransactionalIframe src={`http://app.localhost/fixture/basket?embed=1&dialog=1&site=fixture&services_return_to=${encodeURIComponent(base+"/services")}`} title="Basket" companySlug="fixture" publicBasePath={base} />;
  return <main style={{ padding: 24 }}><h1>Fictional salon</h1>
    <button onClick={() => setId(12)}>Book haircut</button><button onClick={() => setId(13)}>Book treatment</button>
    {localStorage.getItem("fixture_selection_p1") === "1" && <button onClick={() => setId(14)}>Book studio</button>}
    <a href={`${base}/basket`}>Basket</a>
    <LegacyServiceModal open={id !== null} onClose={() => setId(null)} src={src} title="Salon booking" companySlug="fixture" publicBasePath={base} panelRadius="12px" />
  </main>;
}
createRoot(document.getElementById("root")).render(<Fixture />);
