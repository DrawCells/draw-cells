import { RefObject, useEffect, useRef, useState } from "react";

// Keys typed here belong to the field, not the canvas.
function isTypingTarget(target: EventTarget | null) {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

// Panning the canvas: holding Space and dragging, or dragging with the middle
// button, scrolls it.
//
// Wire `onMouseDown` in before drag-select and skip it when it returns true;
// `consumeClick` tells the stage's click handler that the click ended a pan,
// so it doesn't deselect.
export function usePanning(scrollContainerRef: RefObject<HTMLDivElement | null>) {
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const suppressClick = useRef(false);
  // Removes the window listeners of the pan under way, if any.
  const endGesture = useRef<(() => void) | null>(null);

  // HOLD SPACE TO PAN
  // Space is left to fields, and to buttons so it still presses them from the
  // keyboard.
  useEffect(() => {
    const handles = (e: KeyboardEvent) => {
      if (e.code !== "Space" || isTypingTarget(e.target)) return false;
      const el = e.target instanceof HTMLElement ? e.target : null;
      return !el?.closest("button, a[href], [role='button'], [role='menuitem'], [role='tab'], [role='option']");
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!handles(e)) return;
      e.preventDefault();
      if (!e.repeat) setSpaceHeld(true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      if (handles(e)) e.preventDefault();
      setSpaceHeld(false);
    };
    const release = () => setSpaceHeld(false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", release);
    };
  }, []);

  useEffect(() => () => endGesture.current?.(), []);

  // Follows the mouse until the button comes up (or Escape stops it), wherever
  // the pointer goes.
  const startPan = (evt: MouseEvent) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    endGesture.current?.();
    const from = { x: evt.clientX, y: evt.clientY };
    const scroll = { left: el.scrollLeft, top: el.scrollTop };
    setIsPanning(true);
    const onMove = (e: MouseEvent) => {
      el.scrollLeft = scroll.left - (e.clientX - from.x);
      el.scrollTop = scroll.top - (e.clientY - from.y);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") stop();
    };
    const stop = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", stop);
      window.removeEventListener("keydown", onKey);
      endGesture.current = null;
      setIsPanning(false);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", stop);
    window.addEventListener("keydown", onKey);
    endGesture.current = stop;
  };

  const onMouseDown = (e: any): boolean => {
    suppressClick.current = false;
    const evt: MouseEvent = e.evt;
    const middle = evt.button === 1;
    if (!middle && !(spaceHeld && evt.button === 0)) return false;
    // Stops the middle button's autoscroll.
    evt.preventDefault();
    suppressClick.current = true;
    startPan(evt);
    return true;
  };

  const consumeClick = () => {
    const suppressed = suppressClick.current;
    suppressClick.current = false;
    return suppressed;
  };

  return {
    // Objects on the canvas don't take the mouse while Space is held.
    objectsInteractive: !spaceHeld && !isPanning,
    cursor: isPanning ? "grabbing" : spaceHeld ? "grab" : null,
    onMouseDown,
    consumeClick,
  };
}
