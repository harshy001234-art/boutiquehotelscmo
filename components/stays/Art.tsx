import { Scene } from "@/components/email/Scenes";
import { templates, type SceneId } from "@/lib/templates";

/** Original line-art scenes from our own design set, used where a hotel photo isn't available. */
export function Art({ scene, style, className }: { scene: SceneId; style?: React.CSSProperties; className?: string }) {
  const t = templates.find((x) => x.scene === scene) || templates[0];
  return <div className={className} style={{ overflow: "hidden", background: t.p.soft, ...style }} aria-hidden="true"><Scene id={scene} p={t.p} uid={`st-${scene}`} /></div>;
}

export const COLLECTION_SCENE: Record<string, SceneId> = {
  romantic: "lake", mountain: "mountain", beach: "coast", city: "city", historic: "city", "pet-friendly": "mountain",
  wine: "vineyard", spa: "lake", family: "coast", weddings: "vineyard",
};
export const STATE_SCENE: Record<string, SceneId> = { NY: "city", CA: "vineyard", FL: "coast", VT: "mountain", MA: "coast", SC: "lake", AZ: "desert", NM: "desert", CO: "mountain", ME: "coast" };
