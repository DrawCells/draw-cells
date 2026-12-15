"use client";

import React from "react";
import { useDispatch } from "react-redux";
import { updateSpriteById } from "../../Frames/actions";
import { setSelectionTab } from "../../Sidebars/actions";
import { Sprite } from "../../Frames/reducers/frames";
import CanvasArrow from "../../Sprites/CanvasArrow";
import CanvasSprite from "../../Sprites/CanvasSprite";
import CanvasText from "../../Sprites/CanvasText";
import AnimationCanvasPreview from "./AnimationCanvasPreview";

interface CanvasSpriteNodeProps {
  sprite: Sprite;
  // The same sprite in the next frame, if it's there: a selected sprite shows
  // its path to it.
  nextFrameSprite?: Sprite;
  isSelected: boolean;
  // Receives the Konva node, for the transformer.
  nodeRef: React.RefObject<any>;
  onSelect: (e: any, id: Sprite["id"]) => void;
  onDragMove: (e: any) => void;
  onDragEnd: (e: any, originalPos: { x: number; y: number }) => void;
  onCursor: (cursor: string) => void;
}

// One sprite on the editor canvas: an image, a text box or an arrow, with the
// handlers every kind shares. Selected sprites can be dragged.
export default function CanvasSpriteNode({
  sprite: s,
  nextFrameSprite,
  isSelected,
  nodeRef,
  onSelect,
  onDragMove,
  onDragEnd,
  onCursor,
}: CanvasSpriteNodeProps) {
  const dispatch = useDispatch();

  const shared = {
    ref: nodeRef,
    spriteId: s.id,
    x: s.position.x,
    y: s.position.y,
    width: s.width,
    height: s.height,
    rotation: s.rotation,
    // As playback and thumbnails draw it (set in the properties panel or by the AI).
    opacity: s.opacity ?? 1,
    offsetX: s.width / 2,
    offsetY: s.height / 2,
    draggable: isSelected,
    onSelect: (e: any) => onSelect(e, s.id),
    onMouseEnter: () => onCursor(isSelected ? "move" : "pointer"),
    onMouseLeave: () => onCursor("default"),
    onDragMove,
    onDragEnd: (e: any) => onDragEnd(e, s.position),
  };

  // A double-click opens the properties (on text it edits the text instead).
  const openProperties = () => dispatch(setSelectionTab("design", true));

  return (
    <>
      {isSelected && nextFrameSprite && (
        <AnimationCanvasPreview from={s} to={nextFrameSprite} />
      )}
      {s.kind === "text" ? (
        <CanvasText
          {...shared}
          text={s.text}
          fontSize={s.fontSize}
          fontFamily={s.fontFamily}
          fill={s.fill}
          align={s.align}
          fontStyle={s.fontStyle}
          onCommit={(fields: Record<string, any>) =>
            dispatch(updateSpriteById({ id: s.id, fields }))
          }
        />
      ) : s.kind === "arrow" ? (
        <CanvasArrow {...shared} stroke={s.stroke} onDblClick={openProperties} />
      ) : (
        <CanvasSprite {...shared} backgroundUrl={s.backgroundUrl} onDblClick={openProperties} />
      )}
    </>
  );
}
