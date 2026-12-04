"use client";

/**
 * Removes contiguous white / near-white exterior background from an image (JPG/PNG)
 * using an edge-seeded flood fill on an offscreen canvas, preserving any interior white details.
 * If the image is an SVG or already has transparent corners, it is returned untouched.
 */
export async function stripWhiteBackground(src: string, threshold = 240): Promise<string> {
  if (!src || typeof window === "undefined") return src;
  // Preserve pure vector SVGs as-is
  if (src.startsWith("data:image/svg+xml") || /\.svg($|\?)/i.test(src)) {
    return src;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) return resolve(src);

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return resolve(src);

        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        const isNearWhite = (idx: number) => {
          const a = data[idx + 3];
          if (a < 15) return false; // already transparent
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          return r >= threshold && g >= threshold && b >= threshold;
        };

        // Check if at least one border pixel is opaque near-white; if not, keep original
        let hasWhiteEdge = false;
        const visited = new Uint8Array(w * h);
        const queue: number[] = [];

        const tryEnqueue = (x: number, y: number) => {
          const pos = y * w + x;
          if (visited[pos]) return;
          const idx = pos * 4;
          if (isNearWhite(idx)) {
            hasWhiteEdge = true;
            visited[pos] = 1;
            queue.push(pos);
          }
        };

        for (let x = 0; x < w; x++) {
          tryEnqueue(x, 0);
          tryEnqueue(x, h - 1);
        }
        for (let y = 0; y < h; y++) {
          tryEnqueue(0, y);
          tryEnqueue(w - 1, y);
        }

        if (!hasWhiteEdge) {
          return resolve(src);
        }

        // BFS flood fill from edges
        let head = 0;
        while (head < queue.length) {
          const pos = queue[head++];
          const idx = pos * 4;
          data[idx + 3] = 0; // make transparent

          const x = pos % w;
          const y = (pos - x) / w;

          if (x > 0) tryEnqueue(x - 1, y);
          if (x < w - 1) tryEnqueue(x + 1, y);
          if (y > 0) tryEnqueue(x, y - 1);
          if (y < h - 1) tryEnqueue(x, y + 1);
        }

        // Soft anti-alias feather on pixels directly adjacent to removed background
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const pos = y * w + x;
            if (visited[pos]) continue;
            const idx = pos * 4;
            if (data[idx + 3] < 20) continue;
            const touchesBg =
              visited[pos - 1] || visited[pos + 1] || visited[pos - w] || visited[pos + w];
            if (touchesBg) {
              const r = data[idx];
              const g = data[idx + 1];
              const b = data[idx + 2];
              const lum = (r + g + b) / 3;
              if (lum > 215) {
                data[idx + 3] = Math.max(0, Math.round(((255 - lum) / 40) * 255));
              }
            }
          }
        }

        ctx.putImageData(imageData, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}
