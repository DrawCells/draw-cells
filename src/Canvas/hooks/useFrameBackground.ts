import { useEffect, useState } from "react";
import { loadSpriteImage } from "../../helpers";

// The current frame's background image, once loaded. Held in state and
// passed to the canvas rect as props, since the stage only mounts once the
// visible area has been measured and may not exist yet when the image arrives.
export function useFrameBackground(backgroundUrl: string | undefined) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!backgroundUrl) {
      // Drop the previous frame's image so it can't linger under the white fill.
      setImage(null);
      return;
    }
    let cancelled = false;
    loadSpriteImage(backgroundUrl).then((img) => {
      if (!cancelled && img) setImage(img);
    });
    return () => {
      cancelled = true;
    };
  }, [backgroundUrl]);

  return backgroundUrl ? image : null;
}
