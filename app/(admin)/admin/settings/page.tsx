import type { Metadata } from "next";

import { PageHeader } from "@/components/admin/page-header";
import { SettingsForm } from "@/components/admin/settings-form";
import { Card, CardContent } from "@/components/ui/card";
import { requireOwner } from "@/lib/auth/guard";
import { getBusinessSettings } from "@/lib/queries/settings";

export const metadata: Metadata = {
  title: "Settings",
  robots: { index: false, follow: false },
};

export default async function SettingsPage() {
  // Owner-only. The action re-checks independently — this only decides
  // whether the page renders.
  await requireOwner("/admin/settings");
  const settings = await getBusinessSettings();

  return (
    <>
      <PageHeader
        title="Settings"
        description="The studio's details, and the rules the booking flow runs on."
      />

      <div className="px-5 py-6 sm:px-8">
        <Card className="max-w-3xl">
          <CardContent className="p-6 sm:p-7">
            <SettingsForm settings={settings} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
