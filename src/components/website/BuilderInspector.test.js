import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { InspectorColumn } from "./BuilderInspector";

test("typing into a section keeps the same focused field across editor updates", () => {
  function Editor() {
    const [heading, setHeading] = React.useState("");
    return <InspectorColumn render={() => (
      <input aria-label="Heading" value={heading} onChange={event => setHeading(event.target.value)} />
    )} />;
  }
  render(<Editor />);
  const field = screen.getByLabelText("Heading");
  field.focus();
  fireEvent.change(field, { target: { value: "Willow" } });
  expect(document.activeElement).toBe(field);
  expect(field.value).toBe("Willow");
});
