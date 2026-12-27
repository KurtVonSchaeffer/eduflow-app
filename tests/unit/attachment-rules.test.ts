import { describe, expect, it } from "vitest";
import {
  ATTACHMENT_MAX_BYTES,
  attachmentPath,
  displayFileName,
  formatFileSize,
  isPathFor,
  safeFileName,
  sniffMimeType,
  uploadProblem,
} from "@/features/attachments/rules";

const bytes = (...xs: number[]) => new Uint8Array(xs);
const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));

const SCHOOL = "00000000-0000-4000-8000-000000000010";
const ITEM = "00000000-0000-4000-8000-000000000051";
const FILE = "11111111-2222-4333-8444-555555555555";

describe("sniffMimeType", () => {
  it("recognises JPEG, PNG, WebP and PDF by their first bytes", () => {
    expect(sniffMimeType(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0))).toBe("image/jpeg");
    expect(sniffMimeType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe("image/png");
    expect(sniffMimeType(bytes(...ascii("RIFF"), 1, 2, 3, 4, ...ascii("WEBPVP8 ")))).toBe("image/webp");
    expect(sniffMimeType(bytes(...ascii("%PDF-1.4\n")))).toBe("application/pdf");
  });

  it("rejects other files, whatever they are called", () => {
    expect(sniffMimeType(bytes(...ascii("GIF89a")))).toBeNull();
    expect(sniffMimeType(bytes(...ascii("<svg xmlns")))).toBeNull();
    expect(sniffMimeType(bytes(...ascii("RIFF"), 1, 2, 3, 4, ...ascii("WAVE")))).toBeNull();
    expect(sniffMimeType(bytes(...ascii("%PD")))).toBeNull();
    expect(sniffMimeType(bytes(0x89, 0x50, 0x4e, 0x47))).toBeNull(); // truncated PNG signature
    expect(sniffMimeType(new Uint8Array())).toBeNull();
  });
});

describe("displayFileName", () => {
  it("keeps the base name without control characters", () => {
    expect(displayFileName("C:\\fakepath\\Class photo.png")).toBe("Class photo.png");
    expect(displayFileName("../../etc/passwd")).toBe("passwd");
    expect(displayFileName("bad\u0000name\n.pdf")).toBe("badname.pdf");
    expect(displayFileName("   ")).toBe("file");
  });

  it("shortens long names to 120 characters and keeps the extension", () => {
    const long = `${"a".repeat(200)}.pdf`;
    const shown = displayFileName(long);
    expect(Array.from(shown)).toHaveLength(120);
    expect(shown.endsWith(".pdf")).toBe(true);
  });
});

describe("safeFileName", () => {
  it("uses only safe ASCII and the extension of the real type", () => {
    expect(safeFileName("Thabo's report (final).PDF", "application/pdf")).toBe("Thabo-s-report-final.pdf");
    expect(safeFileName("Zoë été.jpeg", "image/jpeg")).toBe("Zoe-ete.jpg");
    expect(safeFileName("photo.pdf", "image/png")).toBe("photo.png");
    expect(safeFileName("...hidden", "image/webp")).toBe("hidden.webp");
    expect(safeFileName("日本語.png", "image/png")).toBe("file.png");
  });

  it("is at most 100 characters", () => {
    const name = safeFileName(`${"x".repeat(300)}.png`, "image/png");
    expect(name.length).toBeLessThanOrEqual(100);
    expect(name.endsWith(".png")).toBe(true);
    expect(name).toMatch(/^[A-Za-z0-9._-]{1,100}$/);
  });
});

describe("attachment paths", () => {
  it("builds {school}/{kind}/{item}/{uuid}-{name} and checks it belongs to the item", () => {
    const path = attachmentPath(SCHOOL, "incident", ITEM, FILE, "photo.png");
    expect(path).toBe(`${SCHOOL}/incident/${ITEM}/${FILE}-photo.png`);
    expect(isPathFor(path, SCHOOL, "incident", ITEM)).toBe(true);
    expect(isPathFor(path, SCHOOL, "announcement", ITEM)).toBe(false);
    expect(isPathFor(path, ITEM, "incident", ITEM)).toBe(false);
    expect(isPathFor(`${SCHOOL}/incident/${ITEM}/${FILE}-../x.png`, SCHOOL, "incident", ITEM)).toBe(false);
    expect(isPathFor(`${SCHOOL}/incident/${ITEM}/photo.png`, SCHOOL, "incident", ITEM)).toBe(false);
  });
});

describe("learner photo paths", () => {
  it("sit in the learner's own folder", () => {
    const path = attachmentPath(SCHOOL, "learner", ITEM, FILE, "photo.jpg");
    expect(isPathFor(path, SCHOOL, "learner", ITEM)).toBe(true);
    expect(isPathFor(path, SCHOOL, "learner", FILE)).toBe(false);
    expect(isPathFor(path, SCHOOL, "incident", ITEM)).toBe(false);
  });
});

describe("uploadProblem", () => {
  it("allows up to 5 files of up to 5 MB", () => {
    expect(uploadProblem({ size: ATTACHMENT_MAX_BYTES }, 4)).toBeNull();
    expect(uploadProblem({ size: ATTACHMENT_MAX_BYTES + 1 }, 0)).toBe("That file is bigger than 5 MB.");
    expect(uploadProblem({ size: 10 }, 5)).toBe("You can add up to 5 files.");
    expect(uploadProblem({ size: 0 }, 0)).toBe("That file is empty.");
  });
});

describe("formatFileSize", () => {
  it("shows KB below 1 MB and MB above", () => {
    expect(formatFileSize(100)).toBe("1 KB");
    expect(formatFileSize(340 * 1024)).toBe("340 KB");
    expect(formatFileSize(1.25 * 1024 * 1024)).toBe("1.3 MB");
  });
});
