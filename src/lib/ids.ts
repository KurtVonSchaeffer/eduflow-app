const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Route params are user input: anything that isn't a UUID is simply "not found". */
export function isUuid(value: string): boolean {
  return UUID.test(value);
}
