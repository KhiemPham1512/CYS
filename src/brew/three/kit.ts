import * as THREE from "three";

export type Look = "steel" | "solid" | "frost" | "glass";
export type Model = { look: Look; geometry: THREE.BufferGeometry }[];
export type Vec = readonly [number, number, number];
export type Hole = { x: number; z: number; w: number; d: number; r: number };
type Profile = readonly (readonly [radius: number, y: number])[];

const ZERO: Vec = [0, 0, 0];

function roundRect<T extends THREE.Path>(
  path: T,
  [x, z]: readonly [number, number],
  w: number,
  d: number,
  r: number
): T {
  const [hw, hd] = [w / 2, d / 2];
  const c = Math.min(r, hw, hd);
  path.moveTo(x - hw + c, -z - hd);
  for (const [cx, cz, from] of [
    [x + hw - c, -z - hd + c, -0.5],
    [x + hw - c, -z + hd - c, 0],
    [x - hw + c, -z + hd - c, 0.5],
    [x - hw + c, -z - hd + c, 1],
  ])
    path.absarc(cx, cz, c, from * Math.PI, (from + 0.5) * Math.PI, false);
  path.closePath();
  return path;
}

type Part = {
  geometry: THREE.BufferGeometry;
  tint?: THREE.Color;
  move: THREE.Matrix4;
};

const corners = (g: THREE.BufferGeometry) => g.getAttribute("position").count;

function merge(parts: readonly Part[]) {
  let [points, faces] = [0, 0];
  for (const { geometry: g } of parts) {
    points += corners(g);
    faces += g.index?.count ?? corners(g);
  }
  const position = new Float32Array(points * 3);
  const normal = new Float32Array(points * 3);
  const color = new Float32Array(points * 3);
  const index =
    points > 65_535 ? new Uint32Array(faces) : new Uint16Array(faces);
  let [at, face] = [0, 0];
  for (const { geometry: g, tint, move } of parts) {
    const e = move.elements;
    const p = g.getAttribute("position").array;
    const n = g.getAttribute("normal").array;
    const own = tint ? undefined : g.getAttribute("color").array;
    for (let i = 0, o = at * 3; i < p.length; i += 3, o += 3) {
      for (let axis = 0; axis < 3; axis++) {
        const [a, b, c] = [e[axis], e[axis + 4], e[axis + 8]];
        position[o + axis] =
          a * p[i] + b * p[i + 1] + c * p[i + 2] + e[axis + 12];
        normal[o + axis] = a * n[i] + b * n[i + 1] + c * n[i + 2];
      }
      color[o] = own ? own[i] : tint!.r;
      color[o + 1] = own ? own[i + 1] : tint!.g;
      color[o + 2] = own ? own[i + 2] : tint!.b;
    }
    const count = g.index?.count ?? corners(g);
    for (let i = 0; i < count; i++)
      index[face++] = at + (g.index ? g.index.array[i] : i);
    at += corners(g);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  g.setAttribute("color", new THREE.BufferAttribute(color, 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}

const softPoint = (i: number, size: Vec, r: number) =>
  [0, 1, 2].map(
    (axis) =>
      ((i >> axis) & 1 ? 1 : -1) * (size[axis] / 2 - (i >> 3 === axis ? 0 : r))
  );

function softFaces() {
  const at = (i: number) => new THREE.Vector3(...softPoint(i, [2, 2, 2], 0.2));
  const faces: number[] = [];
  const tri = (a: number, b: number, c: number) => {
    const out = new THREE.Triangle(at(a), at(b), at(c)).getNormal(
      new THREE.Vector3()
    );
    faces.push(a, ...(out.dot(at(a)) > 0 ? [b, c] : [c, b]));
  };
  const quad = (a: number, b: number, c: number, d: number) => {
    tri(a, b, c);
    tri(b, c, d);
  };
  for (const axis of [0, 1, 2]) {
    const [next, last] = [(axis + 1) % 3, (axis + 2) % 3];
    const [x, u, v] = [1 << axis, 1 << next, 1 << last];
    for (const side of [axis * 8, axis * 8 + x])
      quad(side, side + u, side + v, side + u + v);
    for (const edge of [0, u, v, u + v])
      quad(
        next * 8 + edge,
        next * 8 + edge + x,
        last * 8 + edge,
        last * 8 + edge + x
      );
  }
  for (let corner = 0; corner < 8; corner++)
    tri(corner, corner + 8, corner + 16);
  return new THREE.BufferAttribute(new Uint16Array(faces), 1);
}

const SOFT_CORNERS = [...Array(24).keys()];
const SOFT_FACES = softFaces();
const SOFT_NORMALS = new THREE.BufferAttribute(
  new Float32Array(SOFT_CORNERS.flatMap((i) => softPoint(i, [2, 2, 2], 1))),
  3
);

export function softBox(size: Vec) {
  const r = Math.min(0.014, Math.min(...size) * 0.3);
  const points = SOFT_CORNERS.flatMap((i) => softPoint(i, size, r));
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array(points), 3)
  );
  g.setAttribute("normal", SOFT_NORMALS);
  g.setIndex(SOFT_FACES);
  return g;
}

export class Kit {
  private parts = new Map<Look, Part[]>();

  add(
    look: Look,
    color: THREE.ColorRepresentation | undefined,
    geometry: THREE.BufferGeometry,
    at: Vec = ZERO,
    spin: Vec = ZERO
  ) {
    const move = new THREE.Matrix4()
      .makeRotationFromEuler(new THREE.Euler(...spin))
      .setPosition(...at);
    const list = this.parts.get(look) ?? [];
    const tint = color === undefined ? undefined : new THREE.Color(color);
    list.push({ geometry, tint, move });
    this.parts.set(look, list);
    return this;
  }

  box(look: Look, color: string, size: Vec, at?: Vec, spin?: Vec) {
    return this.add(look, color, new THREE.BoxGeometry(...size), at, spin);
  }

  soft(look: Look, color: string, size: Vec, at?: Vec, spin?: Vec) {
    return this.add(look, color, softBox(size), at, spin);
  }

  tube(
    look: Look,
    color: string,
    top: number,
    bottom: number,
    h: number,
    at?: Vec,
    { open = false, sides = 16, spin = ZERO } = {}
  ) {
    const g = new THREE.CylinderGeometry(top, bottom, h, sides, 1, open);
    return this.add(look, color, g.translate(0, h / 2, 0), at, spin);
  }

  lathe(look: Look, color: string, profile: Profile, at?: Vec, sides = 20) {
    const line = profile.map(([r, y]) => new THREE.Vector2(r, y));
    return this.add(look, color, new THREE.LatheGeometry(line, sides), at);
  }

  ring(
    look: Look,
    color: string,
    radius: number,
    thick: number,
    at?: Vec,
    spin: Vec = [Math.PI / 2, 0, 0],
    arc = Math.PI * 2
  ) {
    const sides = Math.max(6, Math.round((24 * arc) / (Math.PI * 2)));
    const g = new THREE.TorusGeometry(radius, thick, 6, sides, arc);
    return this.add(look, color, g, at, spin);
  }

  plate(
    look: Look,
    color: string,
    [w, thick, d]: Vec,
    at?: Vec,
    r = 0.02,
    holes: readonly Hole[] = []
  ) {
    const shape = roundRect(new THREE.Shape(), [0, 0], w, d, r);
    for (const o of holes)
      shape.holes.push(roundRect(new THREE.Path(), [o.x, o.z], o.w, o.d, o.r));
    const bevel = Math.min(0.006, thick * 0.3);
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: thick - bevel * 2,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: 1,
      curveSegments: 3,
    });
    return this.add(
      look,
      color,
      g.rotateX(-Math.PI / 2).translate(0, bevel, 0),
      at
    );
  }

  model(): Model {
    return [...this.parts].map(([look, list]) => ({
      look,
      geometry: merge(list),
    }));
  }
}

const made = new Map<string, Model>();
export function modelOf(key: string, build: (kit: Kit) => Kit): Model {
  let m = made.get(key);
  if (!m) made.set(key, (m = build(new Kit()).model()));
  return m;
}
