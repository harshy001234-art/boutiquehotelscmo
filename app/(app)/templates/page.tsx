"use client";
import { useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { CampaignTabs } from "@/components/CampaignTabs";
import { useRouter } from "next/navigation";
import { TemplateStudio } from "@/components/email/TemplateStudio";
import { useAuth } from "@/lib/auth";
import { usePhotos } from "@/lib/photos";
import { useProfile } from "@/lib/profile";
import { getDefaultDesign, setDefaultDesign } from "@/lib/store";
import { templateById } from "@/lib/templates";

/** Pick the design every new email starts with. The one in use is marked, and the choice is saved before moving on. */
export default function TemplatesPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { profile, save } = useProfile(user?.uid);
  const [photos, setPhotos] = usePhotos(user?.uid);
  const [done, setDone] = useState("");
  if (!profile) return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }} aria-busy="true">
      <span className="ov-sk" style={{ width: 280, height: 36 }} />
      <div style={{ display: "flex", gap: 16 }}>{[0, 1, 2, 3, 4].map((i) => <span key={i} className="ov-sk" style={{ width: 150, height: 213, borderRadius: 14 }} />)}</div>
      <span className="ov-sk" style={{ height: 420, borderRadius: 24 }} />
    </div>
  );
  const current = profile.design?.templateId ? profile.design : getDefaultDesign();
  const currentName = templateById(current.templateId)?.name;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
      <PageHeader kicker="Emails" title="Designs" status={<>New emails start with <b>{currentName}</b>. Your colours, logo and photos are already in.</>}><CampaignTabs /></PageHeader>
      {done && <p className="notice fade-up" role="status">{done}</p>}
      <TemplateStudio variant="app" brand={profile} photos={photos} onPhotos={setPhotos}
        initialId={current.templateId} initialFont={current.fontId} currentId={current.templateId} currentFont={current.fontId}
        onUse={async (t, f) => {
          const design = { templateId: t.id, ...(f ? { fontId: f } : {}) };
          const same = t.id === current.templateId && (f ?? undefined) === (current.fontId ?? undefined);
          if (!same) {
            await save({ ...profile, design });
            setDefaultDesign(design);
            setDone(`${t.name} is now the design for new emails.`);
          }
          router.push(`/campaigns/new?template=${t.id}${f ? `&font=${f}` : ""}`);
        }} />
    </div>
  );
}
