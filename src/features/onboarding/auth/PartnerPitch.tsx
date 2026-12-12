import Link from "next/link";
import { BarChart3, Music, QrCode, Ticket } from "lucide-react";
import { getT } from "@/i18n/server";

/** Dark "GooSwing for partners" panel next to the login card. */
export async function PartnerPitch() {
  const t = await getT("auth");
  const feats = [
    { icon: <Ticket size={20} />, bg: "bg-brand-soft text-brand-ink", title: t("featTickets"), desc: t("featTicketsDesc") },
    { icon: <QrCode size={20} />, bg: "bg-success-soft text-success", title: t("featDoor"), desc: t("featDoorDesc") },
    { icon: <Music size={20} />, bg: "bg-live-soft text-live-ink", title: t("featMusic"), desc: t("featMusicDesc") },
    { icon: <BarChart3 size={20} />, bg: "bg-warning-soft text-warning", title: t("featStats"), desc: t("featStatsDesc") },
  ];
  return (
    <aside className="relative flex min-w-0 flex-col justify-center gap-[22px] overflow-hidden rounded-card bg-ink p-7 text-white sm:p-10">
      <span aria-hidden className="pointer-events-none absolute -right-20 -top-20 size-[280px] rounded-full bg-[radial-gradient(circle,rgba(91,54,242,0.55),transparent_70%)]" />
      <span aria-hidden className="pointer-events-none absolute -bottom-[100px] -left-[60px] size-[260px] rounded-full bg-[radial-gradient(circle,rgba(224,41,107,0.4),transparent_70%)]" />
      <span className="relative inline-flex h-[30px] items-center self-start whitespace-nowrap rounded-full bg-ink-2 px-3 text-[13px] font-extrabold text-[#F4B3CC]">{t("pitchEyebrow")}</span>
      <h2 className="relative m-0 text-[32px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[40px]">
        {t("pitch1")}
        <br />
        {t("pitch2")}
        <br />
        <span className="text-[#FF6FA3]">{t("pitch3")}</span>
      </h2>
      <ul className="relative m-0 flex list-none flex-col gap-[18px] p-0">
        {feats.map((f) => (
          <li key={f.title} className="flex items-center gap-3.5">
            <span aria-hidden className={`flex size-11 shrink-0 items-center justify-center rounded-[14px] ${f.bg}`}>
              {f.icon}
            </span>
            <span className="min-w-0">
              <b className="block">{f.title}</b>
              <span className="text-sm text-[#CFCBDD]">{f.desc}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="relative m-0 text-sm text-[#CFCBDD]">
        {t("notSure")}{" "}
        <Link href="/talk-to-sales" className="font-extrabold text-white hover:text-white">
          {t("talkToSales")}
        </Link>
      </p>
    </aside>
  );
}
