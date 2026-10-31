import { render, screen } from "@testing-library/react";
import { createRef } from "react";
import { expect, test } from "vitest";
import { Checkbox, Field, FormError, Input, Select, Textarea } from "@/components/ui/field";

test("Field wires label, hint and error", () => {
  render(
    <Field label="Work email" hint="We'll reply here" error="Enter a valid email.">
      <Input name="email" />
    </Field>,
  );
  const input = screen.getByLabelText("Work email");
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(input.getAttribute("aria-describedby")!.split(" ")).toHaveLength(2);
  expect(screen.getByText("Enter a valid email.")).toBeInTheDocument();
});

test("Field without error is not invalid", () => {
  render(<Field label="Phone"><Input name="phone" /></Field>);
  expect(screen.getByLabelText("Phone")).not.toHaveAttribute("aria-invalid");
});

test("Field shows the first of several errors", () => {
  render(<Field label="Name" error={["Too short.", "Other"]}><Input name="fullName" /></Field>);
  expect(screen.getByText("Too short.")).toBeInTheDocument();
});

test("Field forwards name and defaultValue", () => {
  render(<Field label="School"><Input name="schoolName" defaultValue="Saint Jude's" /></Field>);
  expect(screen.getByLabelText("School")).toHaveAttribute("name", "schoolName");
  expect(screen.getByLabelText("School")).toHaveValue("Saint Jude's");
});

test("Input forwards its ref", () => {
  const ref = createRef<HTMLInputElement>();
  render(<Input ref={ref} name="x" />);
  expect(ref.current).toBeInstanceOf(HTMLInputElement);
});

test("Textarea and Select work inside Field", () => {
  render(
    <>
      <Field label="Message"><Textarea name="message" /></Field>
      <Field label="Learners"><Select name="learnerBand"><option value="a">A</option></Select></Field>
    </>,
  );
  expect(screen.getByLabelText("Message").tagName).toBe("TEXTAREA");
  expect(screen.getByLabelText("Learners")).toHaveValue("a");
});

test("Checkbox is labelled", () => {
  render(<Checkbox name="consent" label="I agree" />);
  expect(screen.getByRole("checkbox", { name: "I agree" })).toHaveAttribute("name", "consent");
});

test("FormError announces", () => {
  render(<FormError message="Try again." />);
  expect(screen.getByRole("alert")).toHaveTextContent("Try again.");
});

test("FormError renders nothing without a message", () => {
  const { container } = render(<FormError />);
  expect(container).toBeEmptyDOMElement();
});
