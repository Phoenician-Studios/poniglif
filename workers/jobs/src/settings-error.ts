/** A setting is missing or wrong. The message never holds its value. */
export class SettingsError extends Error {
  override name = "SettingsError";
}
