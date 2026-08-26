import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { PageHeader } from "@/components/admin/page-header";
import { ServiceForm } from "@/components/admin/service-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "New service",
  robots: { index: false, follow: false },
};

export default function NewServicePage() {
  return (
    <>
      <PageHeader
        title="New service"
        description="Adding to the menu clients choose from."
        action={
          <Button asChild variant="ghost" size="sm">
            <Link href="/admin/services">
              <ArrowLeft /> All services
            </Link>
          </Button>
        }
      />

      <div className="px-5 py-6 sm:px-8">
        <Card className="max-w-2xl">
          <CardContent className="p-6">
            <ServiceForm />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
