import { generateId } from "../../helpers";
import { ArrowStyle, ArrowTarget, fitElbow, followTargets } from "../../Sprites/arrow";
import { Actions } from "../actions";
import {
  backgroundFields,
  frameBackground,
  FrameBackgroundFields,
  sameBackground,
  withBackground,
} from "../background";

const initialFrame = {
  id: generateId(),
  title: "",
  sprites: [],
};

const initialState: FramesState = {
  frames: [initialFrame],
  currentFrame: initialFrame,
  prevFrame: null,
  nextFrame: null,
  currentSprites: [],
  title: "",
  _past: [],
  _future: [],
  _undoGroup: null,
};

interface Action {
  type: string;
  payload: any;
}

export interface Position {
  x: number;
  y: number;
}
// Fields shared by every item that lives on the canvas (geometry + animation).
export interface BaseSprite {
  id: number | string;
  position: Position;
  animationType?: string | undefined;
  scale?: number | undefined;
  duration?: number | undefined;
  minTravelDistance?: number | undefined;
  rangeOfMovement?: number | undefined;
  nrOfIterations?: number | undefined;
  circleDirection?: number | undefined;
  angle?: number | undefined;
  opacity?: number;
  zIndex?: any;
  width: number;
  height: number;
  rotation: number;
  groupId?: string;
}

// An image-backed sprite (the historical default). `kind` is optional so that
// pre-existing persisted sprites without a `kind` field deserialize as images.
export interface ImageSprite extends BaseSprite {
  kind?: "image";
  backgroundUrl?: string | undefined;
  // Catalogue name, when known. Optional: sprites dragged from the sidebar and
  // everything persisted before this field existed have only backgroundUrl.
  name?: string;
}

// A text box rendered with a Konva Text node.
export interface TextSprite extends BaseSprite {
  kind: "text";
  text: string;
  fontSize: number;
  fontFamily?: string;
  fill?: string;
  align?: string;
  fontStyle?: string;
}

// An arrow. Like an image sprite it is box-based (position/width/height/
// rotation): most run across the middle of their box, from its left side to its
// right (see arrowDrawing in Sprites/arrow).
export interface ArrowSprite extends BaseSprite, ArrowStyle {
  kind: "arrow";
  // The objects the arrow's ends are connected to, and follow. An object that
  // isn't on the frame is ignored.
  startTarget?: ArrowTarget;
  endTarget?: ArrowTarget;
}

// The canvas accepts all of these; branch on `kind` to render the right node.
export type Sprite = ImageSprite | TextSprite | ArrowSprite;

export const isTextSprite = (s: Sprite): s is TextSprite => s.kind === "text";

export const isArrowSprite = (s: Sprite): s is ArrowSprite =>
  s.kind === "arrow";

// Image sprites are the default: `kind` is "image" or absent (for sprites
// persisted before the discriminant existed).
export const isImageSprite = (s: Sprite): s is ImageSprite =>
  s.kind === undefined || s.kind === "image";

// The background lives in the FrameBackgroundFields (see Frames/background).
export interface Frame extends FrameBackgroundFields {
  id: number | string | null;
  title: string;
  sprites: Array<Sprite>;
  preview?: any;
}

interface FramesSnapshot {
  frames: Array<Frame>;
  currentFrame: Frame;
}

const MAX_HISTORY = 50;

// How far a duplicate lands from its original, down and to the right, in
// canvas units.
export const DUPLICATE_OFFSET = 16;

export interface FramesState {
  frames: Array<Frame>;
  currentFrame: Frame;
  prevFrame: Frame | null;
  nextFrame: Frame | null;
  currentSprites: Array<Sprite>;
  title: string;
  _past: Array<FramesSnapshot>;
  _future: Array<FramesSnapshot>;
  // Set while an undo group is open (see beginUndoGroup). `dirty` records
  // whether the group has already saved its one snapshot.
  _undoGroup?: { dirty: boolean } | null;
}

const computeNextFrame = (
  frames: Array<Frame>,
  crtFrame: Frame,
): Frame | null => {
  const crtFrameIndex = frames.map((f) => f.id).indexOf(crtFrame.id);
  const nextFrame =
    crtFrameIndex + 1 < frames.length ? frames[crtFrameIndex + 1] : null;
  return nextFrame;
};

// Normalises a payload id list into a lookup set. Ids are opaque strings
// compared via toString (see generateId), so membership is tested on strings.
const idSet = (ids: Array<number | string> | undefined): Set<string> =>
  new Set((ids ?? []).map((id) => id.toString()));

// Position must end up numeric, but its two callers disagree on input type: the
// properties sidebar's text Inputs emit strings, while the canvas emits floats
// from Konva node coordinates. parseFloat (rather than the parseInt the sidebar
// path used to do) keeps the canvas's sub-pixel precision intact.
const toCoordinate = (value: any): number =>
  typeof value === "number" ? value : parseFloat(value);

// Applies a field patch to a sprite. `positionX` / `positionY` are addressed as
// flat fields by callers but live under `position`, so they are mapped here
// rather than at every call site. Every other field is assigned as given.
const applySpriteFields = (
  sprite: Sprite,
  fields: Record<string, any>,
): Sprite => {
  let next: Sprite = { ...sprite };
  for (const [field, value] of Object.entries(fields)) {
    if (field === "positionX") {
      next = {
        ...next,
        position: { ...next.position, x: toCoordinate(value) },
      };
    } else if (field === "positionY") {
      next = {
        ...next,
        position: { ...next.position, y: toCoordinate(value) },
      };
    } else {
      next = { ...next, [field]: value };
    }
  }
  return next;
};

// Moving, resizing or turning an arrow by itself takes its ends off the objects
// they were connected to. Moved together with one of them it stays connected.
const GEOMETRY_FIELDS = ["positionX", "positionY", "position", "width", "rotation"];
const withDetachedEnds = (
  sprite: Sprite,
  fields: Record<string, any>,
  isPatched: (id: Sprite["id"]) => boolean,
): Record<string, any> => {
  if (!isArrowSprite(sprite) || !(sprite.startTarget || sprite.endTarget)) return fields;
  if ("startTarget" in fields || "endTarget" in fields) return fields;
  if (!GEOMETRY_FIELDS.some((f) => f in fields)) return fields;
  const targets = [sprite.startTarget, sprite.endTarget];
  if (targets.some((t) => t && isPatched(t.id))) return fields;
  return { ...fields, startTarget: undefined, endTarget: undefined };
};

// An arrow resized or turned as a whole takes its elbow along in proportion.
// Moving one of its ends sets the elbow itself (see ArrowEnds).
const withFittedElbow = (sprite: Sprite, fields: Record<string, any>): Record<string, any> => {
  if (!isArrowSprite(sprite) || !sprite.elbow || "elbow" in fields) return fields;
  if (!("width" in fields || "rotation" in fields)) return fields;
  return { ...fields, elbow: fitElbow(sprite.elbow, sprite, { ...sprite, ...fields }) };
};

// Writes an edited current frame back into the frames list, with connected
// arrows moved along with their objects. Motion between
// frames is no longer stored on sprites: src/Animation/sample.ts derives it
// from the two frames' sprites whenever it is drawn.
const replaceFrame = (
  frames: Array<Frame>,
  crtFrame: Frame,
): { frames: Array<Frame>; currentFrame: Frame } => {
  const crtFrameClone = structuredClone(crtFrame);
  // Not every caller's frame has sprites yet (see SET_INITIAL_DATA).
  if (crtFrameClone.sprites) crtFrameClone.sprites = followTargets(crtFrameClone.sprites);
  return {
    frames: frames.map((f) => (f.id === crtFrameClone.id ? crtFrameClone : f)),
    currentFrame: crtFrameClone,
  };
};

// Presentations saved before motion was derived on the fly carry it in these
// fields. Dropping them on load means the next save no longer stores them.
const withoutStoredMotion = (sprite: Sprite): Sprite => {
  const { animationProps, reverseAnimationProps, ...rest } = sprite as Sprite & {
    animationProps?: unknown;
    reverseAnimationProps?: unknown;
  };
  return rest;
};

const TRACKED_ACTIONS = new Set([
  'ADD_SPRITE',
  'UPDATE_SPRITES',
  'REMOVE_SPRITES_BY_IDS',
  'REMOVE_SPRITES_BY_IDS_FROM_ALL_FRAMES',
  'COPY_SPRITES_INTO_FRAME',
  'DUPLICATE_SPRITES_BY_IDS',
  'ADD_FRAME',
  'REMOVE_FRAME',
  'REORDER_FRAMES',
  'MOVE_SPRITE_IN_STACK',
  'SEND_SPRITES_TO_BACK',
  'BRING_SPRITES_TO_FRONT',
  'SET_CURRENT_FRAME_BACKGROUND',
  'APPLY_BACKGROUND_TO_ALL_FRAMES',
  'SET_FRAME_TITLE',
  'GROUP_SPRITES_BY_IDS',
  'UNGROUP_SPRITES_BY_IDS',
]);

const snapshot = (state: FramesState): FramesSnapshot => ({
  frames: state.frames,
  currentFrame: state.currentFrame,
});

// A frame's display label: its custom title, or "Frame N" from its position.
// Frames created before titles were editable stored an automatic "Frame N"
// title that drifts out of sync with position after reorders and deletions, so
// that legacy pattern counts as "no custom title" too.
const LEGACY_AUTO_TITLE = /^Frame \d+$/;

export const getFrameLabel = (
  frame: Pick<Frame, "title"> | null | undefined,
  index: number,
): string => {
  const title = frame?.title?.trim() ?? "";
  return title && !LEGACY_AUTO_TITLE.test(title) ? title : `Frame ${index + 1}`;
};

const restoreSnapshot = (state: FramesState, snap: FramesSnapshot): FramesState => {
  const nextFrame = computeNextFrame(snap.frames, snap.currentFrame);
  return {
    ...state,
    frames: snap.frames,
    currentFrame: snap.currentFrame,
    nextFrame,
    currentSprites: [],
  };
};

export const frames = (
  state: FramesState = initialState,
  action: Action,
): FramesState => {
  const { type, payload } = action;

  if (type === Actions.BEGIN_UNDO_GROUP) {
    return { ...state, _undoGroup: { dirty: false } };
  }

  if (type === Actions.END_UNDO_GROUP) {
    return state._undoGroup ? { ...state, _undoGroup: null } : state;
  }

  // An undo or redo inside an open group re-arms it, so the group's next
  // change records a fresh snapshot instead of having no way back.
  const rearmedGroup = state._undoGroup ? { dirty: false } : null;

  if (type === Actions.UNDO) {
    if (state._past.length === 0) return state;
    const previous = state._past[state._past.length - 1];
    const newPast = state._past.slice(0, -1);
    return {
      ...restoreSnapshot(state, previous),
      _past: newPast,
      _future: [snapshot(state), ...state._future],
      _undoGroup: rearmedGroup,
    };
  }

  if (type === Actions.REDO) {
    if (state._future.length === 0) return state;
    const next = state._future[0];
    const newFuture = state._future.slice(1);
    return {
      ...restoreSnapshot(state, next),
      _past: [...state._past, snapshot(state)].slice(-MAX_HISTORY),
      _future: newFuture,
      _undoGroup: rearmedGroup,
    };
  }

  if (type === Actions.SET_INITIAL_DATA) {
    // payload can be null when the presentation doesn't exist yet or the DB
    // read returns nothing — fall back to a fresh empty presentation.
    const data = payload || {};
    if (!data.frames || data.frames.length <= 0) {
      return { ...initialState, title: data.title };
    }
    // Persisted frames may omit `sprites` entirely, so normalise first.
    const loadedFrames: Array<Frame> = data.frames.map((f: Frame) => ({
      ...f,
      sprites: (f.sprites || []).map(withoutStoredMotion),
    }));
    const currentFrame = loadedFrames[0];
    return {
      ...initialState,
      title: data.title,
      frames: loadedFrames,
      currentFrame,
      nextFrame: computeNextFrame(loadedFrames, currentFrame),
    };
  }

  const shouldTrack = TRACKED_ACTIONS.has(type);

  const result = ((): FramesState => {
    switch (type) {
    case Actions.ADD_SPRITE: {
      const newSprite = {
        duration: 1,
        minTravelDistance: 15,
        rangeOfMovement: 40,
        nrOfIterations: 30,
        animationType: "LINEAR",
        scale: { x: 1, y: 1 },
        circleDirection: 1,
        angle: 90,
        opacity: 1,
        zIndex: 1,
        width: payload.width || 50,
        height: payload.height || 50,
        ...payload,
        // The reducer is the single source of truth for ids: always assign a
        // fresh unique id, ignoring any id the caller may have supplied, so two
        // sprites can never share an id.
        id: generateId(),
      };
      const crtFrame = {
        ...state.currentFrame,
        sprites: [...structuredClone(state.currentFrame.sprites), newSprite],
      };
      const { frames: newFrames, currentFrame: newCurrentFrame } =
        replaceFrame(state.frames, crtFrame);
      return {
        ...state,
        frames: newFrames,
        currentFrame: newCurrentFrame,
      };
    }
    // The single sprite-editing case. Callers name the sprites to change, so
    // editing never depends on (or disturbs) the user's selection. Applying the
    // whole patch list in one pass means N sprites cost one frame recompute and
    // one undo entry, not N of each.
    case Actions.UPDATE_SPRITES: {
      const patches: Array<{ id: string | number; fields: Record<string, any> }> =
        payload.patches || [];

      // Collapse to one merged patch per sprite so several patches naming the
      // same sprite apply in order rather than the last one winning.
      const patchById = new Map<string, Record<string, any>>();
      for (const patch of patches) {
        if (patch?.id == null) continue;
        const key = patch.id.toString();
        patchById.set(key, { ...(patchById.get(key) ?? {}), ...(patch.fields ?? {}) });
      }
      if (patchById.size === 0) return state;

      const patched = (sprite: Sprite): Sprite | null => {
        const fields = patchById.get(sprite.id.toString());
        if (!fields) return null;
        return applySpriteFields(
          sprite,
          withDetachedEnds(sprite, withFittedElbow(sprite, fields), (id) => patchById.has(id.toString())),
        );
      };

      const crtFrame = {
        ...state.currentFrame,
        sprites: state.currentFrame.sprites.map(
          (s) => patched(s) ?? structuredClone(s),
        ),
      };
      const { frames: newFrames, currentFrame: newCurrentFrame } =
        replaceFrame(state.frames, crtFrame);
      const byId = new Map(newCurrentFrame.sprites.map((s) => [s.id.toString(), s]));
      return {
        ...state,
        frames: newFrames,
        currentFrame: newCurrentFrame,
        // Keep the selection in sync when an edited sprite, or an arrow that
        // follows one, is also selected, so the properties sidebar reflects
        // the new values.
        currentSprites: state.currentSprites.map((s) => byId.get(s.id.toString()) ?? s),
      };
    }
    case Actions.REMOVE_SPRITES_BY_IDS: {
      const removed = idSet(payload.ids);
      if (removed.size === 0) return state;

      const crtFrame = {
        ...state.currentFrame,
        sprites: state.currentFrame.sprites.filter(
          (s) => !removed.has(s.id.toString()),
        ),
      };
      const { frames: newFrames, currentFrame: newCurrentFrame } =
        replaceFrame(state.frames, crtFrame);
      return {
        ...state,
        frames: newFrames,
        currentFrame: newCurrentFrame,
        // Drop only the removed sprites from the selection; anything else the
        // user had selected stays selected.
        currentSprites: state.currentSprites.filter(
          (s) => !removed.has(s.id.toString()),
        ),
      };
    }
    case Actions.REMOVE_SPRITES_BY_IDS_FROM_ALL_FRAMES: {
      const removed = idSet(payload.ids);
      if (removed.size === 0) return state;

      const keep = (f: Frame): Frame => ({
        ...f,
        sprites: f.sprites.filter((s) => !removed.has(s.id.toString())),
      });
      const newFrames = state.frames.map(keep);
      return {
        ...state,
        frames: newFrames,
        // Take the current frame from the rebuilt list so it and `frames` stay
        // the same object rather than two separately-filtered copies.
        currentFrame:
          newFrames.find(
            (f) => f.id?.toString() === state.currentFrame.id?.toString(),
          ) ?? keep(state.currentFrame),
        currentSprites: state.currentSprites.filter(
          (s) => !removed.has(s.id.toString()),
        ),
      };
    }
    // Copies keep their source sprite's id on purpose: playback and export
    // pair sprites between adjacent frames by id to derive motion, so a copy sharing
    // its origin's id is what makes the sprite animate across the two frames.
    case Actions.COPY_SPRITES_INTO_FRAME: {
      const toCopy = idSet(payload.ids);
      if (toCopy.size === 0) return state;

      const target = state.frames.find(
        (f) => f.id?.toString() === payload.frameId?.toString(),
      );
      if (!target || target.id?.toString() === state.currentFrame.id?.toString()) {
        return state;
      }

      // Skip sprites the target already holds: two sprites sharing an id in one
      // frame would make the id-keyed motion pairing ambiguous.
      const present = idSet(target.sprites.map((s) => s.id));
      const spritesToCopy = state.currentFrame.sprites.filter(
        (s) => toCopy.has(s.id.toString()) && !present.has(s.id.toString()),
      );
      if (spritesToCopy.length === 0) return state;

      const newFrames = state.frames.map((f) =>
        f === target
          ? { ...f, sprites: followTargets([...f.sprites, ...structuredClone(spritesToCopy)]) }
          : f,
      );
      return {
        ...state,
        frames: newFrames,
        currentFrame:
          newFrames.find(
            (f) => f.id?.toString() === state.currentFrame.id?.toString(),
          ) ?? state.currentFrame,
        nextFrame: computeNextFrame(newFrames, state.currentFrame),
      };
    }
    case Actions.DUPLICATE_SPRITES_BY_IDS: {
      const ids = idSet(payload.ids);
      const originals = state.currentFrame.sprites.filter((s) => ids.has(s.id.toString()));
      if (originals.length === 0) return state;

      // A duplicated group becomes a new group of its own, rather than the
      // copies joining the original's.
      const newGroupIds = new Map<string, string>();
      const copies: Sprite[] = originals.map((s) => {
        const copy = structuredClone(s);
        copy.id = generateId();
        copy.position = {
          x: s.position.x + DUPLICATE_OFFSET,
          y: s.position.y + DUPLICATE_OFFSET,
        };
        if (s.groupId) {
          if (!newGroupIds.has(s.groupId)) {
            newGroupIds.set(s.groupId, `group_${generateId()}`);
          }
          copy.groupId = newGroupIds.get(s.groupId);
        }
        return copy;
      });

      // A copied arrow connects to the copies of its objects, and isn't
      // connected to the ones that weren't copied.
      const copyIdOf = new Map(originals.map((s, i) => [s.id.toString(), copies[i].id]));
      const copiedTarget = (target: ArrowTarget | undefined) => {
        const id = target && copyIdOf.get(target.id.toString());
        return target && id !== undefined ? { ...target, id } : undefined;
      };
      for (const copy of copies) {
        if (!isArrowSprite(copy)) continue;
        if (copy.startTarget) copy.startTarget = copiedTarget(copy.startTarget);
        if (copy.endTarget) copy.endTarget = copiedTarget(copy.endTarget);
      }

      // On top of everything else, in the originals' stacking order.
      const crtFrame = {
        ...state.currentFrame,
        sprites: [...state.currentFrame.sprites, ...copies],
      };
      const { frames: newFrames, currentFrame: newCurrentFrame } =
        replaceFrame(state.frames, crtFrame);
      const copyIds = idSet(copies.map((c) => c.id));
      return {
        ...state,
        frames: newFrames,
        currentFrame: newCurrentFrame,
        currentSprites: newCurrentFrame.sprites.filter((s) => copyIds.has(s.id.toString())),
      };
    }
    case Actions.ADD_FRAME: {
      const { frame: incomingFrame, afterId } = payload;
      // Assign the new frame's id here so it is globally unique. New frames
      // start without a custom title; the UI labels them by position.
      const frame = {
        ...incomingFrame,
        id: generateId(),
        title: "",
      };
      let baseFrames: Array<Frame>;
      if (afterId != null) {
        const insertAt = state.frames.findIndex((f) => f.id === afterId);
        baseFrames = [...state.frames];
        baseFrames.splice(insertAt + 1, 0, frame);
      } else {
        baseFrames = [...state.frames, frame];
      }
      const { frames: newFrames, currentFrame: newCurrentFrame } =
        replaceFrame(baseFrames, frame);
      const nextFrame = computeNextFrame(newFrames, newCurrentFrame);

      return {
        ...state,
        currentFrame: newCurrentFrame,
        nextFrame: nextFrame,
        frames: newFrames,
      };
    }
    case Actions.REMOVE_FRAME:
      if (state.frames.length === 1) {
        return {
          ...state,
          frames: [initialFrame],
          currentFrame: initialFrame,
          prevFrame: null,
          nextFrame: null,
          currentSprites: [],
        };
      }

      const crtFrame = state.frames.find((f) => f.id === payload.id);
      if (crtFrame === undefined || crtFrame === null) return { ...state };

      const nextFrame = computeNextFrame(state.frames, crtFrame);
      const frames = state.frames.filter((f) => f.id !== payload.id);
      const currentFrame =
        payload.id === state.currentFrame.id ? frames[0] : state.currentFrame;

      return {
        ...state,
        frames: frames,
        currentFrame: currentFrame,
        nextFrame: nextFrame,
      };
    case Actions.SET_CURRENT_FRAME: {
      const crtFrame =
        state.frames.find((f) => f.id === payload) || initialState.frames[0];
      const newCurrentSprites =
        crtFrame.sprites.filter((s) =>
          state.currentSprites.find((crtSprite) => crtSprite.id === s.id),
        ) || [];

      const nextFrame = computeNextFrame(state.frames, crtFrame);

      return {
        ...state,
        currentFrame: crtFrame,
        nextFrame: nextFrame,
        currentSprites: newCurrentSprites,
      };
    }
    case Actions.SET_CURRENT_SPRITE: {
      const crtSprite = state.currentFrame.sprites.find(
        (s) => s.id === payload,
      );
      const shouldRemove = !!state.currentSprites.find((s) => s.id === payload);
      return {
        ...state,
        currentSprites: crtSprite && !shouldRemove ? [crtSprite] : [],
      };
    }
    case Actions.ADD_CURRENT_SPRITE: {
      const crtSprite = state.currentFrame.sprites.find(
        (s) => s.id === payload,
      );
      const shouldRemove = !!state.currentSprites.find((s) => s.id === payload);
      return {
        ...state,
        currentSprites: crtSprite
          ? shouldRemove
            ? state.currentSprites.filter((s) => s.id !== payload)
            : [...state.currentSprites, crtSprite]
          : state.currentSprites,
      };
    }
    case Actions.REMOVE_ALL_CURRENT_SPRITES:
      return {
        ...state,
        currentSprites: [],
      };
    case Actions.GROUP_SPRITES_BY_IDS: {
      const ids = idSet(payload.ids);
      if (ids.size < 2) return state;
      const groupId = `group_${Date.now()}`;
      const applyGroup = (sprites: Sprite[]) =>
        sprites.map((s) =>
          ids.has(s.id.toString()) ? { ...s, groupId } : s,
        );
      return {
        ...state,
        currentFrame: { ...state.currentFrame, sprites: applyGroup(state.currentFrame.sprites) },
        frames: state.frames.map((f) => ({ ...f, sprites: applyGroup(f.sprites) })),
        currentSprites: applyGroup(state.currentSprites),
      };
    }
    case Actions.UNGROUP_SPRITES_BY_IDS: {
      const ids = idSet(payload.ids);
      if (ids.size === 0) return state;
      // Dissolve every group the named sprites belong to, so ungrouping one
      // member ungroups the whole group rather than orphaning the rest.
      const groupIds = new Set(
        state.currentFrame.sprites
          .filter((s) => ids.has(s.id.toString()) && s.groupId)
          .map((s) => s.groupId as string),
      );
      if (groupIds.size === 0) return state;
      const removeGroup = (sprites: Sprite[]) =>
        sprites.map((s) => (s.groupId && groupIds.has(s.groupId) ? { ...s, groupId: undefined } : s));
      return {
        ...state,
        currentFrame: { ...state.currentFrame, sprites: removeGroup(state.currentFrame.sprites) },
        frames: state.frames.map((f) => ({ ...f, sprites: removeGroup(f.sprites) })),
        currentSprites: removeGroup(state.currentSprites),
      };
    }
    case Actions.NEXT_FRAME: {
      let newCrtFrame = state.currentFrame;
      const crtFrameIndex = state.frames.findIndex(
        (f) => f.id === state.currentFrame.id,
      );
      if (crtFrameIndex < state.frames.length - 1)
        newCrtFrame = state.frames[crtFrameIndex + 1];
      const newCurrentSprites =
        newCrtFrame.sprites.filter((s) =>
          state.currentSprites.find((crtSprite) => crtSprite.id === s.id),
        ) || [];
      return {
        ...state,
        currentFrame: newCrtFrame,
        prevFrame: state.currentFrame,
        currentSprites: newCurrentSprites,
      };
    }
    case Actions.PREV_FRAME: {
      let newCrtFrame = state.currentFrame;
      const crtFrameIndex = state.frames.findIndex(
        (f) => f.id === state.currentFrame.id,
      );
      if (crtFrameIndex > 0) newCrtFrame = state.frames[crtFrameIndex - 1];
      const newCurrentSprites =
        newCrtFrame.sprites.filter((s) =>
          state.currentSprites.find((crtSprite) => crtSprite.id === s.id),
        ) || [];
      return {
        ...state,
        currentFrame: newCrtFrame,
        prevFrame: state.currentFrame,
        currentSprites: newCurrentSprites,
      };
    }
    case "TOGGLE_MODAL": {
      return {
        ...state,
        prevFrame: null,
      };
    }
    case Actions.UPDATE_PRESENTATION_TITLE: {
      return {
        ...state,
        title: payload,
      };
    }
    case Actions.SET_FRAME_PREVIEW: {
      const newFrames = state.frames.map((x) =>
        x.id === payload.frameId ? { ...x, preview: payload.preview } : x,
      );
      const newCurrentFrame =
        state.currentFrame.id === payload.frameId
          ? { ...state.currentFrame, preview: payload.preview }
          : state.currentFrame;
      return {
        ...state,
        frames: newFrames,
        currentFrame: newCurrentFrame,
      };
    }
    // Array order is z-order, back to front. Both directions partition the
    // frame's sprites and re-concatenate, which keeps the moved sprites in their
    // existing relative order (the previous unshift-in-a-loop reversed them when
    // sending several to the back) and reorders the frame's own sprite objects
    // rather than splicing in possibly-stale copies from the selection.
    case Actions.SEND_SPRITES_TO_BACK:
    case Actions.BRING_SPRITES_TO_FRONT: {
      const ids = idSet(payload.ids);
      if (ids.size === 0) return state;

      const moving = state.currentFrame.sprites.filter((s) =>
        ids.has(s.id.toString()),
      );
      if (moving.length === 0) return state;
      const rest = state.currentFrame.sprites.filter(
        (s) => !ids.has(s.id.toString()),
      );

      const updatedFrame = {
        ...state.currentFrame,
        sprites:
          type === Actions.SEND_SPRITES_TO_BACK
            ? [...moving, ...rest]
            : [...rest, ...moving],
      };
      return {
        ...state,
        currentFrame: updatedFrame,
        frames: state.frames.map((f) =>
          f.id?.toString() === updatedFrame.id?.toString() ? updatedFrame : f,
        ),
      };
    }
    case Actions.SET_CURRENT_FRAME_BACKGROUND: {
      const currentFrame = withBackground(state.currentFrame, payload);
      return {
        ...state,
        currentFrame,
        frames: state.frames.map((x) =>
          x.id === state.currentFrame.id ? withBackground(x, payload) : x,
        ),
      };
    }
    case Actions.APPLY_BACKGROUND_TO_ALL_FRAMES: {
      const source = frameBackground(state.currentFrame);
      const fields = backgroundFields(source);
      // A frame whose background changes loses its thumbnail, so it's drawn
      // again (useMissingThumbnails).
      const apply = (f: Frame): Frame => {
        if (sameBackground(frameBackground(f), source)) return f;
        const next = withBackground(f, fields);
        return f.id === state.currentFrame.id ? next : { ...next, preview: undefined };
      };
      return {
        ...state,
        currentFrame: withBackground(state.currentFrame, fields),
        frames: state.frames.map(apply),
      };
    }
    case Actions.SET_FRAME_TITLE: {
      const { frameId, title } = payload;
      const matches = (f: Frame) => f.id?.toString() === frameId?.toString();
      return {
        ...state,
        frames: state.frames.map((f) => (matches(f) ? { ...f, title } : f)),
        currentFrame: matches(state.currentFrame)
          ? { ...state.currentFrame, title }
          : state.currentFrame,
      };
    }
    case Actions.MOVE_SPRITE_IN_STACK: {
      const { id, toIndex } = payload;
      const sprites = [...state.currentFrame.sprites];
      const from = sprites.findIndex((s) => s.id.toString() === id.toString());
      const to = Math.max(0, Math.min(toIndex, sprites.length - 1));
      if (from === -1 || from === to) return state;
      const [moved] = sprites.splice(from, 1);
      sprites.splice(to, 0, moved);
      const { frames: newFrames, currentFrame: newCurrentFrame } = replaceFrame(state.frames, {
        ...state.currentFrame,
        sprites,
      });
      return { ...state, frames: newFrames, currentFrame: newCurrentFrame };
    }
    case Actions.REORDER_FRAMES: {
      const { fromIndex, toIndex } = payload;
      const newFrames = [...state.frames];
      const [moved] = newFrames.splice(fromIndex, 1);
      newFrames.splice(toIndex, 0, moved);
      const newCurrentFrame = newFrames.find((f) => f.id === state.currentFrame.id) || state.currentFrame;
      return {
        ...state,
        frames: newFrames,
        currentFrame: newCurrentFrame,
      };
    }
    default:
      return state;
    }
  })();

  // A tracked action whose case bailed out with `state` untouched (grouping
  // fewer than two sprites, an empty id list) records no undo step — it would
  // undo nothing. Cases that rebuild the frame regardless still record one.
  const changed =
    result.frames !== state.frames || result.currentFrame !== state.currentFrame;
  if (!shouldTrack || !changed) return result;

  // Inside an undo group only the first change saves a snapshot; the rest fold
  // into it, so undo returns to the state from before the whole group.
  const group = state._undoGroup;
  const saveSnapshot = !group?.dirty;
  return {
    ...result,
    _past: saveSnapshot
      ? [...state._past, snapshot(state)].slice(-MAX_HISTORY)
      : state._past,
    _future: [],
    _undoGroup: group ? { dirty: true } : group,
  };
};
