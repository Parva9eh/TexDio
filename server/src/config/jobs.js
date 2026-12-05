/** Unset or any value other than false keeps the TexDio jobs and share routes. */
export function jobsEnabled() {
  const value = process.env.JOBS_ENABLED;
  if (value == null || String(value).trim() === "") return true;
  const normalized = String(value).trim().toLowerCase();
  return normalized !== "false" && normalized !== "0";
}
