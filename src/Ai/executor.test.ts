import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { configureStore } from "@reduxjs/toolkit";
import { setCanvasSize } from "../Canvas/actions";
import { canvas } from "../Canvas/reducers/canvas";
import { loadInitialData } from "../Frames/actions";
import { Frame, frames, Sprite } from "../Frames/reducers/frames";
import { StoreLike } from "./dispatch";
import { executeTool } from "./executor";

// The executor against the real frames and canvas reducers, so each test checks
// what actually lands in the presentation. Only the browser edges are faked:
// fetch (sprite search, storage listing, URL signing) and window.Image.

// ── Fakes ───────────────────────────────────────────────────────────────────

type FetchHandler = (url: string) => { status?: number; body: unknown };

let fetchHandler: FetchHandler;
const fetched: string[] = [];

// Images that "exist", by the URL the browser would load, with their natural
// size. Anything else fails to load, like a wrong storage key would.
const images = new Map<string, { w: number; h: number }>();

class FakeImage {
  naturalWidth = 0;
  naturalHeight = 0;
  crossOrigin = "";
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(url: string) {
    const known = images.get(url);
    queueMicrotask(() => {
      if (known) {
        this.naturalWidth = known.w;
        this.naturalHeight = known.h;
        this.onload?.();
      } else {
        this.onerror?.();
      }
    });
  }
}

// Storage paths are signed through /api/storage; the fake signs them onto a
// CDN host so the image registry can be keyed by the final URL.
const signed = (path: string) => `https://cdn.test/${path}`;

// helpers.loadSpriteImage caches by URL for the life of the module, so every
// test uses its own paths.
let seq = 0;
const unique = (name: string) => `sprites/t${++seq}/${name}`;

beforeEach(() => {
  fetched.length = 0;
  images.clear();
  fetchHandler = () => ({ status: 404, body: {} });
  (globalThis as any).window = { Image: FakeImage };
  (globalThis as any).fetch = async (url: string) => {
    fetched.push(url);
    const parsed = new URL(url, "http://app.test");
    if (parsed.pathname === "/api/storage" && parsed.searchParams.has("path")) {
      return response({ body: { url: signed(parsed.searchParams.get("path")!) } });
    }
    return response(fetchHandler(url));
  };
});

afterEach(() => {
  delete (globalThis as any).window;
});

function response({ status = 200, body }: { status?: number; body: unknown }) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

// ── Store ───────────────────────────────────────────────────────────────────

const img = (id: string, x = 100, y = 100, extra: Partial<Sprite> = {}): Sprite =>
  ({
    id,
    position: { x, y },
    width: 60,
    height: 30,
    rotation: 0,
    backgroundUrl: "sprites/x.svg",
    ...extra,
  }) as Sprite;

const text = (id: string, value = "Label"): Sprite =>
  ({
    id,
    kind: "text",
    text: value,
    fontSize: 24,
    fill: "#000000",
    position: { x: 200, y: 200 },
    width: 100,
    height: 36,
    rotation: 0,
  }) as Sprite;

const arrow = (id: string): Sprite =>
  ({
    id,
    kind: "arrow",
    stroke: "#000000",
    position: { x: 300, y: 300 },
    width: 120,
    height: 24,
    rotation: 0,
  }) as Sprite;

function makeStore(frameList: Frame[] = [{ id: "frame1aaXXXX", title: "", sprites: [] }]) {
  const store = configureStore({ reducer: { frames, canvas } as any });
  store.dispatch(loadInitialData({ title: "Test", frames: frameList }));
  store.dispatch(setCanvasSize(800, 600));
  return store as unknown as StoreLike;
}

const current = (store: StoreLike) => store.getState().frames.currentFrame;
const sprite = (store: StoreLike, id: string) =>
  current(store).sprites.find((s) => s.id.toString() === id);
const run = (store: StoreLike, name: string, input: unknown) =>
  executeTool(store, name, input);

// ── Dispatch ────────────────────────────────────────────────────────────────

describe("executeTool", () => {
  test("rejects an unknown tool", async () => {
    const out = await run(makeStore(), "paint_everything", {});
    assert.equal(out.isError, true);
    assert.match(out.content, /Unknown tool "paint_everything"/);
  });

  test("turns an exception into an error result instead of throwing", async () => {
    (globalThis as any).fetch = async () => {
      throw new Error("network down");
    };
    const out = await run(makeStore(), "search_sprites", { query: "neuron" });
    assert.equal(out.isError, true);
    assert.match(out.content, /search_sprites" failed: network down/);
  });
});

// ── search_sprites ──────────────────────────────────────────────────────────

describe("search_sprites", () => {
  test("requires a query", async () => {
    const out = await run(makeStore(), "search_sprites", { query: "  " });
    assert.equal(out.isError, true);
    assert.equal(fetched.length, 0);
  });

  test("lists storage keys with an extension, and the default variant first", async () => {
    fetchHandler = () => ({
      body: {
        sprites: [
          { name: "Neuron", baseImageUrl: "sprites/Brain/Neuron", variants: [] },
          { name: "Tube", baseImageUrl: "sprites/Lab/Tube", variants: ["Closed", "Open"] },
        ],
      },
    });
    const out = await run(makeStore(), "search_sprites", { query: "brain cells" });
    assert.equal(out.isError, undefined);
    assert.ok(fetched[0].endsWith("/api/sprites?search=brain%20cells"));
    assert.match(out.content, /Neuron \| image_url=sprites\/Brain\/Neuron\.svg/);
    // A sprite with variants has no plain file: its key is the first variant's.
    assert.match(
      out.content,
      /Tube \| image_url=sprites\/Lab\/Tube - Closed\.svg \| variants: Closed \(default\), Open/,
    );
  });

  test("caps the results and says more exist", async () => {
    fetchHandler = () => ({
      body: {
        sprites: Array.from({ length: 11 }, (_, i) => ({
          name: `Cell ${i}`,
          baseImageUrl: `sprites/c${i}`,
        })),
      },
    });
    const out = await run(makeStore(), "search_sprites", { query: "cell" });
    assert.equal(out.content.split("\n").filter((l) => l.startsWith("Cell ")).length, 8);
    assert.match(out.content, /3 further matches not shown/);
  });

  test("reports no matches and failed searches differently", async () => {
    fetchHandler = () => ({ body: { sprites: [] } });
    const none = await run(makeStore(), "search_sprites", { query: "unicorn" });
    assert.equal(none.isError, undefined);
    assert.match(none.content, /No sprites match "unicorn"/);

    fetchHandler = () => ({ status: 500, body: {} });
    const failed = await run(makeStore(), "search_sprites", { query: "unicorn" });
    assert.equal(failed.isError, true);
    assert.match(failed.content, /failed \(500\)/);
  });
});

// ── add_sprite ──────────────────────────────────────────────────────────────

describe("add_sprite", () => {
  test("requires an image_url", async () => {
    const out = await run(makeStore(), "add_sprite", { x: 10, y: 10 });
    assert.equal(out.isError, true);
    assert.match(out.content, /call search_sprites first/);
  });

  test("sizes from the image's aspect ratio and adds the extension", async () => {
    const path = unique("Wide");
    images.set(signed(`${path}.svg`), { w: 200, h: 100 });
    const store = makeStore();

    const out = await run(store, "add_sprite", { image_url: path, x: 400, y: 300, name: "Wide" });

    assert.equal(out.isError, undefined, out.content);
    const added = current(store).sprites[0] as any;
    assert.equal(added.backgroundUrl, `${path}.svg`);
    assert.equal(added.name, "Wide");
    // The shorter side takes the base size (50), the longer side grows.
    assert.deepEqual([added.width, added.height], [100, 50]);
    assert.deepEqual(added.position, { x: 400, y: 300 });
    assert.match(out.content, new RegExp(`as ${added.id.slice(0, 8)} at \\(400, 300\\), 100x50`));
  });

  test("clamps an off-canvas position and says so", async () => {
    const path = unique("Dot.svg");
    images.set(signed(path), { w: 10, h: 10 });
    const store = makeStore();

    const out = await run(store, "add_sprite", { image_url: path, x: 5000, y: -20 });

    assert.deepEqual(current(store).sprites[0].position, { x: 800, y: 0 });
    assert.match(out.content, /clamped to stay on the canvas/);
  });

  test("places a named variant from an earlier search", async () => {
    const base = unique("Tube");
    fetchHandler = () => ({
      body: { sprites: [{ name: "Tube", baseImageUrl: base, variants: ["Closed", "Open"] }] },
    });
    images.set(signed(`${base} - Open.svg`), { w: 50, h: 50 });
    const store = makeStore();
    await run(store, "search_sprites", { query: "tube" });

    const out = await run(store, "add_sprite", {
      image_url: `${base} - Closed.svg`,
      variant: "open",
      x: 100,
      y: 100,
    });

    assert.equal(out.isError, undefined, out.content);
    const added = current(store).sprites[0] as any;
    assert.equal(added.backgroundUrl, `${base} - Open.svg`);
    assert.equal(added.name, "Tube (Open)");
  });

  test("rejects a variant the sprite doesn't have, listing the real ones", async () => {
    const base = unique("Tube");
    fetchHandler = () => ({
      body: { sprites: [{ name: "Tube", baseImageUrl: base, variants: ["Closed", "Open"] }] },
    });
    const store = makeStore();
    await run(store, "search_sprites", { query: "tube" });

    const out = await run(store, "add_sprite", {
      image_url: `${base} - Closed.svg`,
      variant: "Shattered",
      x: 1,
      y: 1,
    });

    assert.equal(out.isError, true);
    assert.match(out.content, /no variant "Shattered". Its variants are: Closed, Open/);
    assert.equal(current(store).sprites.length, 0);
  });

  test("rejects a variant for an image_url it never searched", async () => {
    const out = await run(makeStore(), "add_sprite", {
      image_url: unique("Ghost.svg"),
      variant: "Open",
      x: 1,
      y: 1,
    });
    assert.equal(out.isError, true);
    assert.match(out.content, /Search for the sprite again/);
  });

  test("adds nothing when the image doesn't load", async () => {
    const store = makeStore();
    const out = await run(store, "add_sprite", { image_url: unique("Missing.svg"), x: 1, y: 1 });
    assert.equal(out.isError, true);
    assert.match(out.content, /Could not load an image/);
    assert.equal(current(store).sprites.length, 0);
  });
});

// ── add_text ────────────────────────────────────────────────────────────────

describe("add_text", () => {
  test("requires some text", async () => {
    const out = await run(makeStore(), "add_text", { text: "   ", x: 1, y: 1 });
    assert.equal(out.isError, true);
  });

  test("sizes the box to the text and defaults the style", async () => {
    const store = makeStore();
    const out = await run(store, "add_text", { text: "Hello", x: 50, y: 60 });

    assert.equal(out.isError, undefined, out.content);
    const added = current(store).sprites[0] as any;
    assert.equal(added.kind, "text");
    assert.equal(added.text, "Hello");
    assert.equal(added.fontSize, 24);
    assert.equal(added.fill, "#000000");
    // Short labels get the minimum width; one line plus half a line of slack.
    assert.equal(added.width, 80);
    assert.equal(added.height, 36);
  });

  test("gives a long caption enough lines instead of clipping it", async () => {
    const store = makeStore();
    await run(store, "add_text", { text: "word ".repeat(80).trim(), x: 400, y: 300 });
    const added = current(store).sprites[0] as any;
    assert.ok(added.width <= 760, "box fits inside the canvas margins");
    assert.ok(added.height > 24 * 3, "box covers several wrapped lines");
  });
});

// ── Handles ─────────────────────────────────────────────────────────────────

describe("sprite handles", () => {
  test("an ambiguous handle names the candidates and changes nothing", async () => {
    const store = makeStore([
      {
        id: "frame1aaXXXX",
        title: "",
        sprites: [img("dupedupe0001"), img("dupedupe0002")],
      },
    ]);
    const out = await run(store, "delete_sprites", { sprites: ["dupedupe"] });
    assert.equal(out.isError, true);
    assert.match(out.content, /matches several sprites/);
    assert.equal(current(store).sprites.length, 2);
  });

  test("a sprite on another frame says which one, and to switch first", async () => {
    const store = makeStore([
      { id: "frame1aaXXXX", title: "", sprites: [img("aaaaaaaa1111")] },
      { id: "frame2bbXXXX", title: "", sprites: [img("bbbbbbbb2222")] },
    ]);
    const out = await run(store, "update_sprites", {
      edits: [{ sprite: "bbbbbbbb", x: 10 }],
    });
    assert.equal(out.isError, true);
    assert.match(out.content, /not on the current frame \(it is on frame 2\)\. Call switch_frame first/);
  });
});

// ── update_sprites ──────────────────────────────────────────────────────────

describe("update_sprites", () => {
  const setup = () =>
    makeStore([
      {
        id: "frame1aaXXXX",
        title: "",
        sprites: [img("imageaaa0001"), text("textaaaa0002"), arrow("arrowaaa0003")],
      },
    ]);

  test("is all or nothing: one bad handle and no edit lands", async () => {
    const store = setup();
    const out = await run(store, "update_sprites", {
      edits: [
        { sprite: "imageaaa", x: 10 },
        { sprite: "nosuchxx", x: 20 },
      ],
    });
    assert.equal(out.isError, true);
    assert.match(out.content, /No sprite "nosuchxx".*Nothing was changed/);
    assert.equal(sprite(store, "imageaaa0001")!.position.x, 100);
  });

  test("is all or nothing: one invalid edit and no edit lands", async () => {
    const store = setup();
    const out = await run(store, "update_sprites", {
      edits: [
        { sprite: "imageaaa", x: 10 },
        { sprite: "textaaaa", color: "red" },
      ],
    });
    assert.equal(out.isError, true);
    assert.match(out.content, /hex colour/);
    assert.equal(sprite(store, "imageaaa0001")!.position.x, 100);
  });

  test("moves, clamps and reads back what landed", async () => {
    const store = setup();
    const out = await run(store, "update_sprites", {
      edits: [{ sprite: "imageaaa", x: 900, y: 50 }],
    });
    assert.equal(out.isError, undefined, out.content);
    assert.deepEqual(sprite(store, "imageaaa0001")!.position, { x: 800, y: 50 });
    assert.match(out.content, /imageaaa @800,50 60x30/);
    assert.match(out.content, /position clamped/);
  });

  test("keeps an image's aspect ratio when given one side", async () => {
    const store = setup();
    await run(store, "update_sprites", { edits: [{ sprite: "imageaaa", width: 120 }] });
    const s = sprite(store, "imageaaa0001")!;
    assert.deepEqual([s.width, s.height], [120, 60]);
  });

  test("takes both sides as given", async () => {
    const store = setup();
    await run(store, "update_sprites", {
      edits: [{ sprite: "imageaaa", width: 10, height: 90 }],
    });
    const s = sprite(store, "imageaaa0001")!;
    assert.deepEqual([s.width, s.height], [10, 90]);
  });

  test("rejects non-positive sizes", async () => {
    const out = await run(setup(), "update_sprites", {
      edits: [{ sprite: "imageaaa", width: 0 }],
    });
    assert.equal(out.isError, true);
    assert.match(out.content, /must be positive/);
  });

  test("text and font size only apply to text sprites", async () => {
    const out = await run(setup(), "update_sprites", {
      edits: [{ sprite: "imageaaa", text: "Hi" }],
    });
    assert.equal(out.isError, true);
    assert.match(out.content, /not a text sprite/);
  });

  test("new wording refits the text box", async () => {
    const store = setup();
    await run(store, "update_sprites", {
      edits: [{ sprite: "textaaaa", text: "A much longer label than before" }],
    });
    const s = sprite(store, "textaaaa0002") as any;
    assert.equal(s.text, "A much longer label than before");
    assert.ok(s.width > 100, "box grew to fit the new text");
  });

  test("colour sets a text's fill and an arrow's stroke, never an image", async () => {
    const store = setup();
    await run(store, "update_sprites", {
      edits: [
        { sprite: "textaaaa", color: "#ff0000" },
        { sprite: "arrowaaa", color: "#00ff00" },
      ],
    });
    assert.equal((sprite(store, "textaaaa0002") as any).fill, "#ff0000");
    assert.equal((sprite(store, "arrowaaa0003") as any).stroke, "#00ff00");

    const out = await run(store, "update_sprites", {
      edits: [{ sprite: "imageaaa", color: "#0000ff" }],
    });
    assert.equal(out.isError, true);
    assert.match(out.content, /is an image; its colour cannot be changed/);
  });

  test("normalises rotation and clamps opacity", async () => {
    const store = setup();
    await run(store, "update_sprites", {
      edits: [{ sprite: "imageaaa", rotation: -90, opacity: 4 }],
    });
    const s = sprite(store, "imageaaa0001")!;
    assert.equal(s.rotation, 270);
    assert.equal(s.opacity, 1);
  });

  test("an edit that changes nothing is an error", async () => {
    const out = await run(setup(), "update_sprites", { edits: [{ sprite: "imageaaa" }] });
    assert.equal(out.isError, true);
    assert.match(out.content, /changes nothing/);
  });
});

// ── delete_sprites ──────────────────────────────────────────────────────────

describe("delete_sprites", () => {
  const twoFrames = () =>
    makeStore([
      { id: "frame1aaXXXX", title: "", sprites: [img("aaaaaaaa1111"), img("keepkeep0000")] },
      { id: "frame2bbXXXX", title: "", sprites: [img("aaaaaaaa1111")] },
    ]);

  test("removes from the current frame only by default", async () => {
    const store = twoFrames();
    const out = await run(store, "delete_sprites", { sprites: ["aaaaaaaa"] });
    assert.match(out.content, /from the current frame/);
    const [f1, f2] = store.getState().frames.frames;
    assert.deepEqual(f1.sprites.map((s) => s.id), ["keepkeep0000"]);
    assert.equal(f2.sprites.length, 1);
  });

  test("removes from every frame when asked", async () => {
    const store = twoFrames();
    await run(store, "delete_sprites", { sprites: ["aaaaaaaa"], from_all_frames: true });
    const [f1, f2] = store.getState().frames.frames;
    assert.deepEqual(f1.sprites.map((s) => s.id), ["keepkeep0000"]);
    assert.equal(f2.sprites.length, 0);
  });

  test("needs at least one handle", async () => {
    const out = await run(twoFrames(), "delete_sprites", { sprites: [] });
    assert.equal(out.isError, true);
  });
});

// ── set_animation ───────────────────────────────────────────────────────────

describe("set_animation", () => {
  test("rejects an unknown type", async () => {
    const store = makeStore([{ id: "frame1aaXXXX", title: "", sprites: [img("aaaaaaaa1111")] }]);
    const out = await run(store, "set_animation", { sprites: ["aaaaaaaa"], type: "bounce" });
    assert.equal(out.isError, true);
    assert.match(out.content, /LINEAR, CHAOTIC, CIRCULAR/);
  });

  test("clamps values to the sidebar's ranges and maps the arc direction", async () => {
    const store = makeStore([{ id: "frame1aaXXXX", title: "", sprites: [img("aaaaaaaa1111")] }]);
    await run(store, "set_animation", {
      sprites: ["aaaaaaaa"],
      type: "circular",
      duration: 99,
      range_of_movement: 1,
      iterations: 100,
      arc_angle: 720,
      arc_direction: "down",
    });
    const s = sprite(store, "aaaaaaaa1111")!;
    assert.equal(s.animationType, "CIRCULAR");
    assert.equal(s.duration, 30);
    assert.equal(s.rangeOfMovement, 10);
    assert.equal(s.nrOfIterations, 30);
    assert.equal(s.angle, 359);
    assert.equal(s.circleDirection, -1);
  });

  test("warns when there is no next frame for the motion", async () => {
    const store = makeStore([{ id: "frame1aaXXXX", title: "", sprites: [img("aaaaaaaa1111")] }]);
    const out = await run(store, "set_animation", { sprites: ["aaaaaaaa"], type: "LINEAR" });
    assert.match(out.content, /no next frame yet/);
  });

  test("warns about sprites missing from the next frame", async () => {
    const store = makeStore([
      { id: "frame1aaXXXX", title: "", sprites: [img("aaaaaaaa1111"), img("bbbbbbbb2222")] },
      { id: "frame2bbXXXX", title: "", sprites: [img("aaaaaaaa1111")] },
    ]);
    const out = await run(store, "set_animation", {
      sprites: ["aaaaaaaa", "bbbbbbbb"],
      duration: 2,
    });
    assert.match(out.content, /bbbbbbbb is not in the next frame/);
    assert.doesNotMatch(out.content, /aaaaaaaa is not/);
  });

  test("needs at least one setting", async () => {
    const store = makeStore([{ id: "frame1aaXXXX", title: "", sprites: [img("aaaaaaaa1111")] }]);
    const out = await run(store, "set_animation", { sprites: ["aaaaaaaa"] });
    assert.equal(out.isError, true);
  });
});

// ── Frames ──────────────────────────────────────────────────────────────────

describe("frames", () => {
  test("add_frame copies the sprites with their ids and makes it current", async () => {
    const store = makeStore([{ id: "frame1aaXXXX", title: "", sprites: [img("aaaaaaaa1111")] }]);
    const out = await run(store, "add_frame", {});
    const { frames: list, currentFrame } = store.getState().frames;
    assert.equal(list.length, 2);
    assert.equal(currentFrame.id, list[1].id);
    assert.deepEqual(currentFrame.sprites.map((s) => s.id), ["aaaaaaaa1111"]);
    assert.match(out.content, /frame 2\/2/);
  });

  test("add_frame can start empty", async () => {
    const store = makeStore([{ id: "frame1aaXXXX", title: "", sprites: [img("aaaaaaaa1111")] }]);
    await run(store, "add_frame", { copy_sprites: false });
    assert.equal(current(store).sprites.length, 0);
  });

  test("switch_frame by position and by handle, and rejects a missing frame", async () => {
    const store = makeStore([
      { id: "frame1aaXXXX", title: "", sprites: [] },
      { id: "frame2bbXXXX", title: "", sprites: [] },
    ]);
    await run(store, "switch_frame", { frame: 2 });
    assert.equal(current(store).id, "frame2bbXXXX");
    await run(store, "switch_frame", { frame: "frame1aa" });
    assert.equal(current(store).id, "frame1aaXXXX");

    const out = await run(store, "switch_frame", { frame: 3 });
    assert.equal(out.isError, true);
    assert.match(out.content, /numbered 1–2/);
  });

  test("copy_sprites_to_frame copies, skips what's there, and refuses the current frame", async () => {
    const store = makeStore([
      { id: "frame1aaXXXX", title: "", sprites: [img("aaaaaaaa1111"), img("bbbbbbbb2222")] },
      { id: "frame2bbXXXX", title: "", sprites: [img("bbbbbbbb2222")] },
    ]);
    const out = await run(store, "copy_sprites_to_frame", {
      sprites: ["aaaaaaaa", "bbbbbbbb"],
      frame: 2,
    });
    assert.match(out.content, /Copied aaaaaaaa into frame 2\. Frame 2 already had bbbbbbbb/);
    const target = store.getState().frames.frames[1];
    assert.deepEqual(target.sprites.map((s) => s.id).sort(), ["aaaaaaaa1111", "bbbbbbbb2222"]);

    const self = await run(store, "copy_sprites_to_frame", { sprites: ["aaaaaaaa"], frame: 1 });
    assert.equal(self.isError, true);
    assert.match(self.content, /current frame/);
  });
});

// ── Z-order and grouping ────────────────────────────────────────────────────

describe("arrange and group", () => {
  const setup = () =>
    makeStore([
      {
        id: "frame1aaXXXX",
        title: "",
        sprites: [img("aaaaaaaa1111"), img("bbbbbbbb2222"), img("cccccccc3333")],
      },
    ]);
  const order = (store: StoreLike) => current(store).sprites.map((s) => s.id);

  test("arrange_sprites moves to the front or back", async () => {
    const store = setup();
    await run(store, "arrange_sprites", { sprites: ["aaaaaaaa"], to: "front" });
    assert.deepEqual(order(store), ["bbbbbbbb2222", "cccccccc3333", "aaaaaaaa1111"]);
    await run(store, "arrange_sprites", { sprites: ["cccccccc"], to: "back" });
    assert.deepEqual(order(store), ["cccccccc3333", "bbbbbbbb2222", "aaaaaaaa1111"]);

    const out = await run(store, "arrange_sprites", { sprites: ["aaaaaaaa"], to: "middle" });
    assert.equal(out.isError, true);
  });

  test("group_sprites needs two sprites and reports the group", async () => {
    const store = setup();
    const one = await run(store, "group_sprites", { sprites: ["aaaaaaaa"] });
    assert.equal(one.isError, true);

    const out = await run(store, "group_sprites", { sprites: ["aaaaaaaa", "bbbbbbbb"] });
    const a = sprite(store, "aaaaaaaa1111")!;
    assert.ok(a.groupId);
    assert.equal(sprite(store, "bbbbbbbb2222")!.groupId, a.groupId);
    assert.match(out.content, new RegExp(`group=${a.groupId!.slice(0, 8)}`));
  });

  test("ungroup_sprites ungroups, and says when there's no group", async () => {
    const store = setup();
    const none = await run(store, "ungroup_sprites", { sprites: ["aaaaaaaa"] });
    assert.equal(none.isError, undefined);
    assert.match(none.content, /not in a group/);

    await run(store, "group_sprites", { sprites: ["aaaaaaaa", "bbbbbbbb"] });
    await run(store, "ungroup_sprites", { sprites: ["aaaaaaaa"] });
    assert.equal(sprite(store, "aaaaaaaa1111")!.groupId, undefined);
    assert.equal(sprite(store, "bbbbbbbb2222")!.groupId, undefined);
  });
});

// ── Backgrounds ─────────────────────────────────────────────────────────────

describe("backgrounds", () => {
  test("list_backgrounds lists paths and flags more pages", async () => {
    fetchHandler = () => ({
      body: { files: [{ path: "backgrounds/lab.png" }, { path: "backgrounds/sea.png" }], nextPageToken: "x" },
    });
    const out = await run(makeStore(), "list_backgrounds", {});
    assert.match(out.content, /backgrounds\/lab\.png\nbackgrounds\/sea\.png/);
    assert.match(out.content, /more exist/);
  });

  test("set_frame_background checks the image loads before setting it", async () => {
    const store = makeStore();
    const path = unique("bg.png");

    const missing = await run(store, "set_frame_background", { path });
    assert.equal(missing.isError, true);
    assert.equal(current(store).backgroundUrl, undefined);

    const other = unique("bg2.png");
    images.set(signed(other), { w: 800, h: 600 });
    await run(store, "set_frame_background", { path: other });
    assert.equal(current(store).backgroundUrl, other);

    const cleared = await run(store, "set_frame_background", { path: "" });
    assert.match(cleared.content, /Cleared/);
    assert.equal(current(store).backgroundUrl, undefined);
  });
});

