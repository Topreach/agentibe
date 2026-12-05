// Public HTTP responses must not contain driver messages, connection addresses,
// SQL text or constraint details. Domain errors carry their own public status.
export function isStorageFailure(error) {
  const code = String(error?.code || "");
  return (
    code.startsWith("ERR_SQLITE") ||
    /^(?:[0-9][0-9A-Z]|F0|HV|P0|XX)[0-9A-Z]{3}$/.test(code) ||
    [
      "ECONNREFUSED",
      "ECONNRESET",
      "ETIMEDOUT",
      "ENOTFOUND",
      "EHOSTUNREACH",
      "ENETUNREACH",
      "EPIPE",
    ].includes(code)
  );
}

export function publicStorageError(error) {
  return isStorageFailure(error)
    ? Object.assign(Error("Agentibe is temporarily unavailable. Please retry."), {status:503})
    : error;
}
