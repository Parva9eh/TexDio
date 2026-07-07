import { AppError } from "../middleware/errorHandler.js";
import { PublicMessages } from "./userErrors.js";

export async function azureFetch(
  url,
  init,
  unavailableMessage = PublicMessages.GENERIC_RETRY
) {
  try {
    return await fetch(url, init);
  } catch {
    throw new AppError(unavailableMessage, 502);
  }
}