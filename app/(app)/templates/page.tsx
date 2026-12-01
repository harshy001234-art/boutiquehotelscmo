"use client";
import { PageHeader } from "@/components/PageHeader";
import { CampaignTabs } from "@/components/CampaignTabs";
import { useRouter } from "next/navigation";
import { TemplateStudio } from "@/components/email/TemplateStudio";
import { useAuth } from "@/lib/auth";
import { usePhotos } from "@/lib/photos";
import { useProfile } from "@/lib/profile";
import { setDefaultDesign } from "@/lib/store";

export default function TemplatesPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { profile, save } = useProfile(user?.uid);
  const [photos, setPhotos] = usePhotos(user?.uid);
  if (!profile) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
    <PageHeader kicker="Emails" title="Designs" status="Pick the look of your emails. Your colours, logo and photos are already in."><CampaignTabs /></PageHeader>
    <TemplateStudio variant="app" brand={profile} photos={photos} onPhotos={setPhotos}
      onUse={(t, f) => { setDefaultDesign({ templateId: t.id, fontId: f }); save({ ...profile, design: { templateId: t.id, ...(f ? { fontId: f } : {}) } }); router.push(`/campaigns/new?template=${t.id}${f ? `&font=${f}` : ""}`); }} />
    </div>
  );
}
