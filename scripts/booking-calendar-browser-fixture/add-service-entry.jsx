import React, { useEffect } from "react";
import "../../src/i18n";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import ServiceList, { ServiceListEmbedded } from "../../src/pages/client/ServiceList";
import ServiceDetails from "../../src/pages/client/ServiceDetails";
import EmployeeProfile from "../../src/pages/client/EmployeeProfile";
import EmployeeBooking from "../../src/pages/client/EmployeeBooking";
import Checkout from "../../src/pages/client/Checkout";
import MyBasket from "../../src/pages/client/MyBasket";
import ClientPackages from "../../src/pages/client/ClientPackages";
import SettingsCheckoutPro from "../../src/pages/sections/SettingsCheckoutPro";
import { publishTransactionalMeasurement } from "../../src/utils/transactionalFrameBridge";
function Fixture() {
  useEffect(() => {
    if (window.parent === window) return;
    const root = document.getElementById("root");
    const observer = new MutationObserver(() => {
      if (root.querySelector("button")) {
        publishTransactionalMeasurement(window.parent, root);
        observer.disconnect();
      }
    });
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return <Routes>
    <Route path="/fixture/manager-settings" element={<SettingsCheckoutPro />} />
    <Route path="/:slug/client-packages" element={<ClientPackages />} />
    {["", "/fixture"].flatMap(prefix => [
      <Route key={prefix+"/"} path={prefix || "/"} element={<ServiceListEmbedded slug="fixture" />} />,
      <Route key={prefix+"/services"} path={`${prefix}/services`} element={<ServiceList slugOverride="fixture" />} />,
      <Route key={prefix+"/service"} path={`${prefix}/services/:serviceId`} element={<ServiceDetails slugOverride="fixture" />} />,
      <Route key={prefix+"/provider"} path={`${prefix}/services/:serviceId/employees/:employeeId`} element={<EmployeeProfile slugOverride="fixture" />} />,
      <Route key={prefix+"/book"} path={`${prefix}/book`} element={<EmployeeBooking slugOverride="fixture" />} />,
      <Route key={prefix+"/basket"} path={`${prefix}/basket`} element={<MyBasket slugOverride="fixture" />} />,
      <Route key={prefix+"/checkout"} path={`${prefix}/checkout`} element={<Checkout companySlug="fixture" />} />,
    ])}
  </Routes>;
}
createRoot(document.getElementById("root")).render(<BrowserRouter><ThemeProvider theme={createTheme()}><CssBaseline /><Fixture /></ThemeProvider></BrowserRouter>);
