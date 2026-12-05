import { StaysFooter } from "@/components/stays/StaysChrome";
import { StaysHeader } from "@/components/stays/StaysHeader";
import { StudioReturn } from "@/components/stays/StudioReturn";

export default function StaysLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="stays" style={{ background: "#fbfaf6", minHeight: "100vh" }}>
      <StaysHeader />
      <StudioReturn />
      <main>{children}</main>
      <StaysFooter />
    </div>
  );
}
