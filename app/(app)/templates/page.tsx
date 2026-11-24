"use client";
import { useRouter } from "next/navigation";
import { TemplateStudio } from "@/components/email/TemplateStudio";
import { useAuth } from "@/lib/auth";
import { usePhotos } from "@/lib/photos";
import { useProfile } from "@/lib/profile";
import { setDefaultDesign } from "@/lib/store";

export default function TemplatesPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { profile } = useProfile(user?.uid);
  const [photos, setPhotos] = usePhotos(user?.uid);
  if (!profile) return null;
  return (
    <TemplateStudio variant="app" brand={profile} photos={photos} onPhotos={setPhotos}
      onUse={(t, f) => { setDefaultDesign({ templateId: t.id, fontId: f }); router.push(`/campaigns/new?template=${t.id}${f ? `&font=${f}` : ""}`); }} />
  );
}
