/** Minimal shims for JS modules imported from TypeScript. */

declare module "../middleware/errorHandler.js" {
  export class AppError extends Error {
    status: number;
    constructor(message: string, status?: number);
  }
  export function asyncHandler(
    fn: (req: unknown, res: unknown, next: unknown) => unknown
  ): (req: unknown, res: unknown, next: unknown) => void;
  export function errorHandler(
    err: Error,
    req: unknown,
    res: unknown,
    next: unknown
  ): void;
}

declare module "../config/voices.js" {
  export const regions: Array<{
    locale: string;
    lang: string;
    gender: string;
    voice: string;
  }>;
}

declare module "../config/demo.js" {
  export const demoConfig: {
    enabled: boolean;
    maxTextChars: number;
    maxOcrPerHour: number;
    maxTtsPerHour: number;
    maxTranslatePerHour: number;
    maxRequestsPerHour: number;
    disableUrlUpload: boolean;
    disableWordTts: boolean;
    disableVoicePreviewApi: boolean;
    jobTtlHours: number;
    maxStoredJobs: number;
  };
  export function getPublicDemoInfo(): Record<string, unknown>;
}

declare module "./userErrors.js" {
  export const PublicMessages: Record<string, string>;
}
