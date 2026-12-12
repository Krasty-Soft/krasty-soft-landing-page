import { getLeadMagnet } from "@/lib/lead-magnets";

import { LeadMagnetButton } from "./button";

export async function LeadMagnet({ id }: { id: string }) {
  const magnet = await getLeadMagnet(id);
  if (!magnet) return null;
  return <LeadMagnetButton magnet={magnet} />;
}
