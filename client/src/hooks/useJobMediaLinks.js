import { useMemo } from "react";
import {
  getAudioUrl,
  getTextDownloadUrl,
  getBundleDownloadUrl,
  getSrtDownloadUrl,
  getEpubDownloadUrl,
  getJobImageUrl,
} from "../api/client.js";

/**
 * Cookie-authenticated media/export URLs for a job.
 * No HMAC — browser sends HttpOnly owner cookie with cross-origin requests
 * when SameSite=None; Secure is configured on the API.
 */
export function useJobMediaLinks(job, { audioKey = 0 } = {}) {
  return useMemo(() => {
    if (!job?.id) {
      return {
        imageSrc: null,
        exportLinks: {
          text: "#",
          audio: "#",
          srt: "#",
          epub: "#",
          all: "#",
        },
      };
    }

    const id = job.id;
    return {
      imageSrc: job.hasImage
        ? getJobImageUrl(id, job.updatedAt ?? "")
        : null,
      exportLinks: {
        text: getTextDownloadUrl(id),
        audio: getAudioUrl(id, audioKey),
        srt: getSrtDownloadUrl(id),
        epub: getEpubDownloadUrl(id),
        all: getBundleDownloadUrl(id),
      },
    };
  }, [job?.id, job?.hasImage, job?.updatedAt, audioKey]);
}
