import { permanentRedirect } from "next/navigation";

/**
 * Short share link used by QR codes and the app hand-off (gooswing.com/e/<slug>).
 * With the app installed, the OS opens it as a universal link; on the web it
 * lands on the event page.
 */
export default async function ShortEventLink({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  permanentRedirect(`/events/${encodeURIComponent(slug)}`);
}
