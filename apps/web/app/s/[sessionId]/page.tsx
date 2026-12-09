import { DesktopWorkspace } from "@/app/_components/desktop-workspace";

export default async function SessionPage({
  params,
}: {
  readonly params: Promise<{ readonly sessionId: string }>;
}) {
  const { sessionId } = await params;
  return <DesktopWorkspace sessionId={sessionId} />;
}
