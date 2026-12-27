"use client";

import React, { RefObject, useEffect, useRef, useState } from "react";
import { Circle, Rect } from "react-konva";
import { useDispatch, useSelector } from "react-redux";
import { updateSpriteById } from "../../Frames/actions";
import { ArrowSprite, isArrowSprite, Position, Sprite } from "../../Frames/reducers/frames";
import { arrowEnds, arrowFromPoints, ArrowTarget, MIN_ARROW_LENGTH, targetAt } from "../../Sprites/arrow";
import State from "../../stateInterface";
import { color } from "../../ui/tokens";
import { ALIGN_DISTANCE } from "../alignment";
import { snapToGrid } from "../grid";
import { placeArrowNode } from "../hooks/useArrowFollowing";

type Side = "start" | "end";

// Turned to the nearest multiple of 45° around `from`.
function inSteps(from: Position, to: Position): Position {
  const step = Math.PI / 4;
  const angle = Math.round(Math.atan2(to.y - from.y, to.x - from.x) / step) * step;
  const reach = Math.hypot(to.x - from.x, to.y - from.y);
  return { x: from.x + Math.cos(angle) * reach, y: from.y + Math.sin(angle) * reach };
}

// The handles on a selected arrow's two ends. Dragging one moves that end:
// dropped on an object it connects to it, and the arrow then follows the
// object. Elsewhere it snaps level with the other end, or to the grid; Shift
// keeps the arrow to 45° steps. Alt/Option neither connects nor snaps.
export default function ArrowEnds({
  arrow,
  shapeRefs,
  scale,
  onCursor,
}: {
  arrow: ArrowSprite;
  shapeRefs: RefObject<Record<string, any>>;
  scale: number;
  onCursor: (cursor: string) => void;
}) {
  const dispatch = useDispatch();
  const sprites = useSelector((state: State) => state.frames.currentFrame.sprites);
  const showGrid = useSelector((state: State) => state.canvas.showGrid);
  const gridSnap = useSelector((state: State) => state.canvas.gridSnap);
  const gridSize = useSelector((state: State) => state.canvas.gridSize);

  const handles = { start: useRef<any>(null), end: useRef<any>(null) };
  // The object the dragged end would connect to, outlined meanwhile.
  const [over, setOver] = useState<Sprite | null>(null);
  const drag = useRef<{ target?: ArrowTarget; fixed: Position; at: Position } | null>(null);

  const nodeOf = () => shapeRefs.current?.[arrow.id]?.current;
  const endsNow = () => {
    const node = nodeOf();
    return arrowEnds(
      node
        ? { position: { x: node.x(), y: node.y() }, width: node.width(), rotation: node.rotation() }
        : arrow,
    );
  };

  // The handles follow the arrow's node, which moves without a render while
  // the arrow is dragged.
  useEffect(() => {
    const node = nodeOf();
    const place = () => {
      const ends = endsNow();
      handles.start.current?.position(ends.start);
      handles.end.current?.position(ends.end);
    };
    place();
    const events = ["x", "y", "width", "rotation"].map((a) => `${a}Change.arrowEnds`).join(" ");
    node?.on(events, () => {
      // While an end is dragged the drag places the handles.
      if (!drag.current) place();
    });
    return () => {
      node?.off(".arrowEnds");
    };
  });

  const startDrag = (side: Side) => {
    const ends = endsNow();
    // Hides the object toolbar, as dragging the arrow itself does.
    nodeOf()?.setAttr("endDragged", true);
    drag.current = {
      target: undefined,
      fixed: side === "start" ? ends.end : ends.start,
      at: ends[side],
    };
  };

  const moveEnd = (side: Side, e: any) => {
    const state = drag.current;
    const node = nodeOf();
    if (!state || !node) return;
    const handle = handles[side].current;
    const pointer: Position = { x: handle.x(), y: handle.y() };
    const free = !!e.evt?.altKey;

    // The frontmost object under the end: the last one in stacking order.
    let target: ArrowTarget | null = null;
    let object: Sprite | null = null;
    if (!free && !e.evt?.shiftKey) {
      for (const s of sprites) {
        if (isArrowSprite(s)) continue;
        const hit = targetAt(s, pointer);
        if (hit) [target, object] = [hit, s];
      }
    }

    let at = pointer;
    if (!free && !target) {
      if (e.evt?.shiftKey) {
        at = inSteps(state.fixed, pointer);
      } else {
        const near = ALIGN_DISTANCE / scale;
        const snap = (value: number, other: number) =>
          Math.abs(value - other) <= near ? other : showGrid && gridSnap ? snapToGrid(value, gridSize) : value;
        at = { x: snap(pointer.x, state.fixed.x), y: snap(pointer.y, state.fixed.y) };
      }
    }

    // Too short to have a direction: the end stays where it last was.
    if (Math.hypot(at.x - state.fixed.x, at.y - state.fixed.y) >= MIN_ARROW_LENGTH) {
      state.at = at;
      state.target = target ?? undefined;
      const [start, end] = side === "start" ? [at, state.fixed] : [state.fixed, at];
      placeArrowNode(node, arrowFromPoints(start, end, arrow.height));
      if (object?.id !== over?.id) setOver(object);
    }
    handle.position(state.at);
  };

  const endDrag = (side: Side) => {
    const state = drag.current;
    drag.current = null;
    nodeOf()?.setAttr("endDragged", false);
    setOver(null);
    if (!state) return;
    const [start, end] = side === "start" ? [state.at, state.fixed] : [state.fixed, state.at];
    const { position, width, rotation } = arrowFromPoints(start, end, arrow.height);
    dispatch(
      updateSpriteById({
        id: arrow.id,
        fields: {
          positionX: position.x,
          positionY: position.y,
          width,
          rotation,
          // Both are named, so the store keeps the other end's connection.
          startTarget: side === "start" ? state.target : arrow.startTarget,
          endTarget: side === "end" ? state.target : arrow.endTarget,
        },
      }),
    );
  };

  const connected = (side: Side) => {
    const target = side === "start" ? arrow.startTarget : arrow.endTarget;
    return !!target && sprites.some((s) => s.id.toString() === target.id.toString());
  };

  return (
    <>
      {over && (
        <Rect
          x={over.position.x}
          y={over.position.y}
          width={over.width}
          height={over.height}
          offsetX={over.width / 2}
          offsetY={over.height / 2}
          rotation={over.rotation}
          stroke={color.accent}
          strokeWidth={2 / scale}
          cornerRadius={4 / scale}
          listening={false}
        />
      )}
      {(["start", "end"] as const).map((side) => (
        <Circle
          key={side}
          ref={handles[side]}
          radius={4.5 / scale}
          // A connected end is filled in.
          fill={connected(side) ? color.accent : "#fff"}
          stroke={connected(side) ? "#fff" : color.accent}
          strokeWidth={1.5 / scale}
          hitStrokeWidth={12 / scale}
          draggable
          onMouseEnter={() => onCursor("crosshair")}
          onMouseLeave={() => onCursor("default")}
          onDragStart={() => startDrag(side)}
          onDragMove={(e: any) => moveEnd(side, e)}
          onDragEnd={() => endDrag(side)}
        />
      ))}
    </>
  );
}
