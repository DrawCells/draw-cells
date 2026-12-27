"use client";

import React, { RefObject, useEffect, useRef, useState } from "react";
import { Circle, Rect } from "react-konva";
import { useDispatch, useSelector } from "react-redux";
import { updateSpriteById } from "../../Frames/actions";
import { ArrowSprite, isArrowSprite, Position, Sprite } from "../../Frames/reducers/frames";
import {
  ArrowBow,
  arrowBow,
  arrowEnds,
  arrowFromPoints,
  arrowMiddle,
  arrowPath,
  ArrowStyle,
  ArrowTarget,
  bowTowards,
  elbowSlide,
  isBendable,
  MIN_ARROW_LENGTH,
  targetAt,
} from "../../Sprites/arrow";
import State from "../../stateInterface";
import { color } from "../../ui/tokens";
import { ALIGN_DISTANCE } from "../alignment";
import { snapToGrid } from "../grid";
import { placeArrowNode } from "../hooks/useArrowFollowing";

type Side = "start" | "end";

// Shorter than this on screen, the middle handle would crowd the ends and
// leave nothing to drag the arrow by.
const MIN_LENGTH_TO_BEND = 60;
// The shortest middle stretch of an elbow, on screen, that gets a handle.
const MIN_ELBOW = 16;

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
//
// A straight or curved arrow also has a handle on its middle, which bends it
// to either side and leans the curve towards either end. It snaps to halfway
// between the ends, and near flat to a straight line, unless Alt/Option is
// held. An elbow's handle slides its middle stretch between the ends, and
// snaps to halfway and to either end.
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

  const path = arrowPath(arrow);
  const slide = path === "elbow" ? elbowSlide(arrow, MIN_ELBOW / scale) : null;
  const hasMiddle = isBendable(arrow) || slide !== null;
  const middle = useRef<any>(null);
  // The bow being dragged to.
  const bending = useRef<ArrowBow | null>(null);

  const nodeOf = () => shapeRefs.current?.[arrow.id]?.current;
  const placedNow = () => {
    const node = nodeOf();
    return node
      ? { position: { x: node.x(), y: node.y() }, width: node.width(), rotation: node.rotation() }
      : arrow;
  };
  const endsNow = () => arrowEnds(placedNow());

  // The handles follow the arrow's node, which moves without a render while
  // the arrow is dragged.
  useEffect(() => {
    const node = nodeOf();
    const place = () => {
      const ends = endsNow();
      handles.start.current?.position(ends.start);
      handles.end.current?.position(ends.end);
      placeMiddle();
    };
    const placeMiddle = () => {
      middle.current?.position(arrowMiddle(placedNow(), bending.current ?? arrowBow(arrow), path));
    };
    place();
    const events = ["x", "y", "width", "rotation"].map((a) => `${a}Change.arrowEnds`).join(" ");
    node?.on(events, () => {
      // While an end is dragged the drag places the handles.
      if (drag.current) placeMiddle();
      else place();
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

  // Flat is a straight arrow, so the Path control says so too.
  const bentStyle = ({ bend, lean }: ArrowBow): Pick<ArrowStyle, "path" | "bend" | "lean"> =>
    path === "elbow"
      ? { path, lean }
      : bend === 0
        ? { path: "straight", bend: undefined, lean: undefined }
        : { path: "curved", bend, lean };

  const moveMiddle = (e: any) => {
    const node = nodeOf();
    const handle = middle.current;
    if (!node || !handle) return;
    const placed = placedNow();
    const bow = bowTowards(placed, { x: handle.x(), y: handle.y() }, path);
    const snap = (v: number, length: number, stops = [0]) =>
      e.evt?.altKey ? v : stops.find((stop) => Math.abs(v - stop) * length <= ALIGN_DISTANCE / scale) ?? v;
    if (path === "elbow") {
      const ends = arrowEnds(placed);
      const length = Math.max(Math.abs(ends.end.x - ends.start.x), Math.abs(ends.end.y - ends.start.y));
      bow.lean = snap(bow.lean, length, [0, -0.5, 0.5]);
    } else {
      bow.bend = snap(bow.bend, placed.width);
      // A straight line has nothing to lean.
      bow.lean = bow.bend === 0 ? 0 : snap(bow.lean, placed.width);
    }
    bending.current = bow;
    node.setAttr("arrowStyle", { ...node.getAttr("arrowStyle"), ...bentStyle(bow) });
    handle.position(arrowMiddle(placed, bow, path));
  };

  const endMiddle = () => {
    const bow = bending.current;
    bending.current = null;
    nodeOf()?.setAttr("endDragged", false);
    if (bow) dispatch(updateSpriteById({ id: arrow.id, fields: bentStyle(bow) }));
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
      {hasMiddle && arrow.width * scale >= MIN_LENGTH_TO_BEND && (
        <Circle
          ref={middle}
          radius={4 / scale}
          fill={color.mint}
          stroke={color.accent}
          strokeWidth={1.5 / scale}
          hitStrokeWidth={8 / scale}
          draggable
          onMouseEnter={() => onCursor(slide === "x" ? "ew-resize" : slide === "y" ? "ns-resize" : "grab")}
          onMouseLeave={() => onCursor("default")}
          onDragStart={() => nodeOf()?.setAttr("endDragged", true)}
          onDragMove={moveMiddle}
          onDragEnd={endMiddle}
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
