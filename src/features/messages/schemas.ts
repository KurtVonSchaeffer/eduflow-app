import { z } from "zod";

export const MESSAGE_MAX = 2000;

export const messageSchema = z.object({
  body: z
    .string("Write a message.")
    .trim()
    .min(1, "Write a message.")
    .max(MESSAGE_MAX, `Keep the message to ${MESSAGE_MAX} characters or fewer.`),
});
