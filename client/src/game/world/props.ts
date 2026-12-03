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
