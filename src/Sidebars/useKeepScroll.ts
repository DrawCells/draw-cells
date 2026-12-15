import { RefObject, useLayoutEffect, useRef } from "react";

// Browsers drop a scroll position while its element is `display: none`, so
// a list hidden behind another tab comes back at the top. This remembers
// where it was and puts it back when it shows again, before it paints.
// Pass the returned handler as the list's `onScroll`.
export function useKeepScroll(ref: RefObject<HTMLElement | null>, visible: boolean) {
  const saved = useRef(0);
  useLayoutEffect(() => {
    if (visible && ref.current) ref.current.scrollTop = saved.current;
  }, [visible, ref]);
  return () => {
    if (visible && ref.current) saved.current = ref.current.scrollTop;
  };
}
