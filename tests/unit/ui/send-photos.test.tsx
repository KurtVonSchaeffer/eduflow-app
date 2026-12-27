import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
const uploadAttachment = vi.fn();
vi.mock("@/features/attachments/upload", () => ({
  uploadAttachment: (...a: unknown[]) => uploadAttachment(...a),
  shrinkPhoto: async (f: File) => (f.name.startsWith("bad") ? null : f),
}));

const { SendPhotos } = await import("@/features/attachments/components/SendPhotos");

const learners = [
  { id: "a", name: "Amara Adeyemi" },
  { id: "b", name: "Bongani Dube" },
  { id: "c", name: "Chloe Smith" },
];
const photo = (name: string) => new File(["x"], name, { type: "image/jpeg" });

beforeEach(() => uploadAttachment.mockReset());

test("sends each photo only to the ticked learners", async () => {
  uploadAttachment.mockResolvedValue({ id: "saved" });
  render(<SendPhotos learners={learners} />);
  await userEvent.upload(screen.getByTestId("photo-input"), [photo("1.jpg"), photo("2.jpg")]);
  await screen.findByRole("dialog", { name: "Who is in the photo?" });
  expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();

  await userEvent.click(screen.getByRole("checkbox", { name: "Amara Adeyemi" }));
  await userEvent.click(screen.getByRole("checkbox", { name: "Chloe Smith" }));
  await userEvent.click(screen.getByRole("button", { name: "Send to the parents of 2 learners" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(uploadAttachment.mock.calls.map(([target, file]) => `${target.kind}:${target.id}:${file.name}`)).toEqual([
    "learner:a:1.jpg", "learner:a:2.jpg", "learner:c:1.jpg", "learner:c:2.jpg",
  ]);
});

test("trying again after a failure does not send a photo twice", async () => {
  uploadAttachment.mockResolvedValueOnce({ id: "saved" }).mockResolvedValueOnce("The file did not upload. Please try again.").mockResolvedValue({ id: "saved" });
  render(<SendPhotos learners={[learners[0]]} />);
  await userEvent.upload(screen.getByTestId("photo-input"), [photo("1.jpg"), photo("2.jpg")]);
  await userEvent.click(await screen.findByRole("button", { name: "Send" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Not sent to Amara Adeyemi's parents");
  await userEvent.click(screen.getByRole("button", { name: "Send" }));
  await waitFor(() => expect(uploadAttachment).toHaveBeenCalledTimes(3));
  expect(uploadAttachment.mock.calls.map(([, file]) => file.name)).toEqual(["1.jpg", "2.jpg", "2.jpg"]);
});

test("says when a file is not a photo, and sends nothing", async () => {
  render(<SendPhotos learners={[learners[0]]} />);
  await userEvent.upload(screen.getByTestId("photo-input"), [photo("bad.jpg")]);
  expect(await screen.findByRole("alert")).toHaveTextContent("1 file could not be read as a photo.");
  expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
});
