import React from "react";
import { HotelWebchatWidget } from "@/components/HotelWebchatWidget";

export const dynamic = "force-dynamic";

export default async function StandaloneHotelWidgetPage({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  return <HotelWebchatWidget workspaceId={workspace} mode="standalone" />;
}
