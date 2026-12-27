import { z } from "zod";

/** Push services browsers use. The server sends requests to these addresses, so nothing else is accepted. */
const PUSH_HOST = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com)$/;

export const endpointSchema = z
  .url({ protocol: /^https$/ })
  .max(1000)
  .refine((v) => {
    const url = URL.parse(v);
    return url !== null && PUSH_HOST.test(url.hostname) && url.port === "" && url.username === "";
  });

export const subscriptionSchema = z.object({
  endpoint: endpointSchema,
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});
