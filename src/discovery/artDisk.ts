import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export type ArtKind = "release" | "release-group" | "artist";

export type ArtFile = {
  body: Buffer;
  contentType: string;
  /** Relative path under the art root, for logging. */
  rel: string;
};

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export function extFor(contentType: string): string {
  return EXT[contentType.toLowerCase().split(";")[0]!.trim()] ?? "jpg";
}

export function contentTypeForExt(ext: string): string {
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  return "image/jpeg";
}

/** On-disk cache: `{root}/{kind}/{id}.{ext}`. */
export class ArtDisk {
  constructor(private readonly root: string) {
    mkdirSync(this.root, { recursive: true });
  }

  private dir(kind: ArtKind) {
    const d = join(this.root, kind);
    mkdirSync(d, { recursive: true });
    return d;
  }

  /** Returns the first matching file for this id, any known extension. */
  read(kind: ArtKind, id: string): ArtFile | null {
    const base = join(this.dir(kind), id);
    for (const ext of ["jpg", "png", "webp", "gif"]) {
      const path = `${base}.${ext}`;
      if (!existsSync(path)) continue;
      return {
        body: readFileSync(path),
        contentType: contentTypeForExt(ext),
        rel: `${kind}/${id}.${ext}`,
      };
    }
    return null;
  }

  write(kind: ArtKind, id: string, body: Buffer, contentType: string): ArtFile {
    const ext = extFor(contentType);
    const rel = `${kind}/${id}.${ext}`;
    const path = join(this.dir(kind), `${id}.${ext}`);
    writeFileSync(path, body);
    return { body, contentType: contentTypeForExt(ext), rel };
  }
}
