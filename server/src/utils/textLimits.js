import { AppError } from "../middleware/errorHandler.js";
import { demoConfig } from "../config/demo.js";

export function assertTextWithinLimit(text, label = "text") {
  const trimmed = text?.trim() ?? "";
  if (!trimmed) {
    throw new AppError(`Please provide ${label} before continuing.`, 400);
  }

  if (demoConfig.enabled && trimmed.length > demoConfig.maxTextChars) {
    throw new AppError(
      `For this demo, ${label} is limited to ${demoConfig.maxTextChars.toLocaleString()} characters. Try a shorter excerpt.`,
      413
    );
  }

  return trimmed;
}