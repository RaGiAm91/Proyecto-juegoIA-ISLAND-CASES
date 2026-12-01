export type PropAnchor = "floor" | "ceiling";

export interface PropSpec {
  id: string;
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  anchor?: PropAnchor;
}

export function propUrl(id: string): string {
  return `/models/${id}/${id}_1k.gltf`;
}

export const MANSION_PROPS: PropSpec[] = [
  { id: "ArmChair_01", position: [-7.4, 0, 6.4], rotationY: Math.PI * 0.8 },
  { id: "ClassicNightstand_01", position: [-9.3, 0, 3.2], rotationY: Math.PI / 2 },
  { id: "Lantern_01", position: [-9.3, 0.7, 3.2], rotationY: 0.4 },
  { id: "GothicCabinet_01", position: [9.15, 0, 5], rotationY: -Math.PI / 2 },
  { id: "marble_bust_01", position: [-6.4, 2.75, 9.1], rotationY: Math.PI },
  { id: "magnifying_glass_01", position: [1, 1.07, 0.4], rotationY: 0.6 },
  { id: "Chandelier_01", position: [-5, 6.42, -5], anchor: "ceiling" },
];

function ring(
  id: string,
  count: number,
  radius: number,
  start: number,
  scale: number,
  skip: (x: number, z: number) => boolean,
): PropSpec[] {
  const specs: PropSpec[] = [];

  for (let index = 0; index < count; index += 1) {
    const angle = start + (index / count) * Math.PI * 2;
    const jitter = 1 + Math.sin(index * 12.9898) * 0.08;
    const x = Math.cos(angle) * radius * jitter;
    const z = Math.sin(angle) * radius * jitter;

    if (!skip(x, z)) {
      specs.push({
        id,
        position: [x, 0, z],
        rotationY: index * 1.7,
        scale: scale * (0.85 + ((index * 37) % 10) / 33),
      });
    }
  }

  return specs;
}

const clearOfMansionAndSpawn = (x: number, z: number): boolean =>
  (Math.abs(x) < 16 && Math.abs(z) < 16) || (Math.abs(x + 7) < 9 && z < -14 && z > -32);

export const ISLAND_PROPS: PropSpec[] = [
  ...ring("boulder_01", 6, 33, 0.5, 1, clearOfMansionAndSpawn),
];

export const ISLAND_TREES: PropSpec[] = [
  ...ring("tree", 16, 29, 0.2, 1, clearOfMansionAndSpawn),
  ...ring("tree", 10, 22, 0.9, 0.8, clearOfMansionAndSpawn),
];
