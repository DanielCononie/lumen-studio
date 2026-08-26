import { db, businessHours } from "@/db";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { getBusinessSettings } from "@/lib/queries/settings";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const [settings, hours] = await Promise.all([
    getBusinessSettings(),
    db.select().from(businessHours),
  ]);

  return (
    <>
      <SiteHeader />
      <div className="flex-1">{children}</div>
      <SiteFooter settings={settings} hours={hours} />
    </>
  );
}
