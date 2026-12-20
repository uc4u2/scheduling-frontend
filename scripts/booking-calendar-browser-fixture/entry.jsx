import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import ServiceDetails from "../../src/pages/client/ServiceDetails";
import EmployeeProfile from "../../src/pages/client/EmployeeProfile";
import EmployeeBooking from "../../src/pages/client/EmployeeBooking";
import { publishTransactionalMeasurement } from "../../src/utils/transactionalFrameBridge";

function Fixture() {
  useEffect(() => {
    if (window.parent === window) return;
    // The production shell invokes this helper after the transactional content is ready.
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
    <Route path="/services/:serviceId/employees/:employeeId" element={<EmployeeProfile slugOverride="fixture" />} />
    <Route path="/fixture/services/:serviceId/employees/:employeeId" element={<EmployeeProfile slugOverride="fixture" />} />
    <Route path="/book" element={<EmployeeBooking slugOverride="fixture" />} />
    <Route path="/fixture/book" element={<EmployeeBooking slugOverride="fixture" />} />
    <Route path="*" element={<ServiceDetails companySlug="fixture" serviceId={12} />} />
  </Routes>;
}

createRoot(document.getElementById("root")).render(
  <BrowserRouter><ThemeProvider theme={createTheme()}><CssBaseline /><Fixture /></ThemeProvider></BrowserRouter>
);
