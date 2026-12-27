import type { DownloadItem } from "./items";

/** What a download is doing right now, in plain words. */
export function statusText(d: Pick<DownloadItem, "status" | "progress" | "error">): string {
  switch (d.status) {
    case "queued":
      if (d.error === "no_candidates") {
        return "Nobody sharing yet — will try another search.";
      }
      if (d.error === "stuck_retry") return "Download stalled — trying again.";
      return "Waiting for its turn";
    case "searching":
      return "Looking for it on Soulseek…";
    case "downloading":
      return `Downloading · ${percent(d.progress)}%`;
    case "validating":
      return "Checking the file…";
    case "ready":
      return "In your library";
    default:
      return "Could not download";
  }
}

/** The job's progress runs 0.1-0.9 while the file transfers; this is the transfer alone. */
export function percent(progress: number): number {
  return Math.round(Math.min(1, Math.max(0, (progress - 0.1) / 0.8)) * 100);
}

/** Why a download failed, without the internal error code. */
export function failureText(error: string | null): string {
  const code = error ?? "";
  if (code === "cancelled") return "Stopped looking for this song.";
  if (code === "no_candidates") return "Nobody on Soulseek is sharing this song right now.";
  if (code.startsWith("duration_mismatch")) return "The file found was a different version of the song.";
  if (code.startsWith("stuck")) return "The download stopped moving.";
  if (code === "completed_file_missing") return "The file went missing after it arrived.";
  if (code.startsWith("slskd")) return "The Soulseek app did not answer.";
  return "Something went wrong.";
}

/** Free space as a warning level: plenty, getting low (under 10%), nearly full (under 2%). */
export function diskLevel(freeBytes: number, totalBytes: number): "ok" | "low" | "full" {
  const share = totalBytes > 0 ? freeBytes / totalBytes : 1;
  return share < 0.02 ? "full" : share < 0.1 ? "low" : "ok";
}
