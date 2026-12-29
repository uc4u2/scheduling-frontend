import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import EmployeePicker from "./EmployeePicker";

const employees = [
  { id: 71, name: "Alex Wong" },
  { id: 72, name: "Tina Bennett" },
  { id: 73, name: "Tina North" },
];

function Fixture() {
  const [selected, setSelected] = useState([]);
  const [search, setSearch] = useState("");
  return <>
    <EmployeePicker employees={employees} selected={selected} onSelect={setSelected}
      search={search} onSearch={setSearch} emptyLabel="None selected" />
    <output aria-label="Assignment">{selected.join(",")}</output>
  </>;
}

test("search never changes assignment and selecting matching employees keeps the other selections", () => {
  render(<Fixture />);
  fireEvent.click(screen.getByRole("button", { name: /Select Employees/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Alex Wong" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Search employees" }), { target: { value: "tina" } });
  expect(screen.queryByRole("checkbox", { name: "Alex Wong" })).not.toBeInTheDocument();
  expect(screen.getByLabelText("Assignment")).toHaveTextContent("71");
  fireEvent.click(screen.getByRole("button", { name: "Select All Filtered" }));
  expect(screen.getByLabelText("Assignment")).toHaveTextContent("71,72,73");
  fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
  expect(screen.getByRole("checkbox", { name: "Alex Wong" })).toBeChecked();
  fireEvent.click(screen.getByRole("checkbox", { name: "Tina North" }));
  expect(screen.getByLabelText("Assignment")).toHaveTextContent("71,72");
  fireEvent.click(screen.getByRole("button", { name: "Clear Selection" }));
  expect(screen.getByLabelText("Assignment")).toBeEmptyDOMElement();
});
