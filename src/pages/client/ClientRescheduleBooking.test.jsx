import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ClientRescheduleBooking from "./ClientRescheduleBooking";
import { api } from "../../utils/api";

jest.mock("../../utils/api", () => ({ api: { get: jest.fn(), post: jest.fn() } }));
jest.mock("react-router-dom", () => ({
  useParams: () => ({ slug: "fixture", bookingId: "1" }),
  useLocation: () => ({search: "?token=synthetic"}),
  useNavigate: () => jest.fn(),
}), {virtual: true});
jest.mock("./TenantTransactionalShell", () => ({ children }) => children);

test("reschedules the explicit second repeated hour with canonical UTC identity", async () => {
  const date = "2027-11-07";
  const timezone = "America/Los_Angeles";
  const slots = [
    { date, start_time:"01:30", start_utc:"2027-11-07T08:30:00Z", end_utc:"2027-11-07T09:30:00Z", availability_id:11, timezone, type:"available" },
    { date, start_time:"01:30", start_utc:"2027-11-07T09:30:00Z", end_utc:"2027-11-07T10:30:00Z", availability_id:12, timezone, type:"available" },
  ];
  api.get.mockImplementation(path => Promise.resolve({data: path.endsWith("/availability")
    ? {slots} : {services:[{id:2,recruiter_id:3,name:"Fixture service",local_date:date,local_time:"10:00",timezone,base_price:40}]}
  }));
  api.post.mockResolvedValue({data:{success:true}});
  const alert = jest.spyOn(window,"alert").mockImplementation(()=>{});
  render(<ClientRescheduleBooking />);
  const first=await screen.findByRole("button",{name:"01:30 (UTC-07:00)"});
  const second=screen.getByRole("button",{name:"01:30 (UTC-08:00)"});
  fireEvent.click(second);
  expect(first).not.toHaveClass("MuiButton-contained");
  expect(second).toHaveClass("MuiButton-contained");
  fireEvent.click(screen.getByRole("button",{name:"Confirm new slot"}));
  await waitFor(()=>expect(api.post).toHaveBeenCalledWith(
    "/public/fixture/appointment/1/reschedule?token=synthetic",
    {date,start_time:"01:30",start_utc:slots[1].start_utc,end_utc:slots[1].end_utc,availability_id:12},
    {noCompanyHeader:true}
  ));
  alert.mockRestore();
});
