import { AppError } from "../middleware/errorHandler.js";
import { demoConfig } from "../config/demo.js";

/** Hard ceiling for all deployments — protects Azure cost and memory. */
export const ABSOLUTE_MAX_TEXT_CHARS = 50_000;

export function getMaxTextChars(): number {
  if (demoConfig.enabled) {
    return Math.min(demoConfig.maxTextChars, ABSOLUTE_MAX_TEXT_CHARS);
  }
  return ABSOLUTE_MAX_TEXT_CHARS;
}

export function assertTextWithinLimit(
  text: string | null | undefined,
  label = "text"
): string {
  const trimmed = text?.trim() ?? "";
  if (!trimmed) {
    throw new AppError(`Please provide ${label} before continuing.`, 400);
  }

  const max = getMaxTextChars();
  if (trimmed.length > max) {
    throw new AppError(
      `${label.charAt(0).toUpperCase() + label.slice(1)} is limited to ${max.toLocaleString()} characters. Try a shorter excerpt.`,
      413
    );
  }

  return trimmed;
}
