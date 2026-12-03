import { RefObject, useState } from "react";

export interface ContextMenuState {
  mouseX: number | null;
  mouseY: number | null;
}

const CLOSED: ContextMenuState = { mouseX: null, mouseY: null };

// The right-click menu for sprites. Right-clicking empty stage does nothing.
export function useContextMenu(stageRef: RefObject<any>) {
  const [menuState, setMenuState] = useState(CLOSED);

  const onContextMenu = (e: any) => {
    e.evt.preventDefault();
    if (e.target === stageRef.current) return;
    // Anchor off the raw pointer event: MUI's anchorPosition is viewport-based,
    // and stage coordinates would need the workspace's own offset added back in
    // now that the editor is inset inside the card.
    setMenuState({ mouseX: e.evt.clientX, mouseY: e.evt.clientY });
  };

  return { menuState, setMenuState, onContextMenu };
}
