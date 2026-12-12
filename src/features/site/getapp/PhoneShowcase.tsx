import type { ReactNode } from "react";
import { formatMoney } from "@/i18n/format";
import type { Locale } from "@/i18n/define";
import type { T } from "@/i18n/server";
import { cn } from "@/ui";

/**
 * The /app phone carousel: light CSS mockups of the app screens
 * (illustrations, not live data). Scrolls sideways on every screen size.
 */
export function PhoneShowcase({ t, locale }: { t: T<"getApp">; locale: Locale }) {
  const eur = (cents: number) => formatMoney(cents, "EUR", locale);
  return (
    <div role="region" aria-label={t("showcaseAria")} tabIndex={0} className="no-scrollbar -mx-4 overflow-x-auto px-4 py-3 outline-none sm:-mx-8 sm:px-8">
      <ul className="m-0 flex w-max list-none gap-6 p-0" aria-hidden>
        <Phone title={t("mDiscover")}>
          <div className="flex gap-1.5">
            <Pill tone="brand">{t("mTonight")}</Pill>
            <Pill>{t("mThisWeek")}</Pill>
            <Pill>{t("mClubs")}</Pill>
          </div>
          <div className="relative h-[130px] rounded-tile bg-[repeating-linear-gradient(135deg,#2E1E6B_0_22px,#3A2783_22px_44px)]">
            <span className="absolute left-2 top-2">
              <Pill>{t("mTonightAt", { time: "23:00" })}</Pill>
            </span>
          </div>
          <b className="text-[13px]">Afro Night on the Roof</b>
          <span className="text-[11px] text-muted">{t("mFrom", { price: eur(1800) })}</span>
          <div className="h-[90px] rounded-tile bg-[repeating-linear-gradient(135deg,#5A1A3C_0_22px,#6E2149_22px_44px)]" />
        </Phone>

        <Phone title={t("mMap")}>
          <div className="relative h-[300px] rounded-[18px] bg-[repeating-linear-gradient(135deg,#1E2266_0_22px,#272C7C_22px_44px)]">
            {[
              ["20%", "30%", "bg-live"],
              ["60%", "22%", "bg-brand"],
              ["45%", "60%", "bg-live"],
              ["75%", "70%", "bg-success"],
              ["30%", "80%", "bg-brand"],
            ].map(([left, top, bg]) => (
              <span key={`${left}${top}`} className={cn("absolute size-4 rounded-full border-[3px] border-white", bg)} style={{ left, top }} />
            ))}
          </div>
          <div className="rounded-[14px] bg-surface p-2 text-[11px]">
            <b>Deep House Session</b>
            <br />
            <span className="text-muted">{t("mNearby")}</span>
          </div>
        </Phone>

        <Phone title="Deep House Session">
          <div className="relative h-[120px] rounded-tile bg-[repeating-linear-gradient(135deg,#5A1A3C_0_22px,#6E2149_22px_44px)]">
            <span className="absolute left-2 top-2">
              <Pill tone="live">{t("mLiveVote")}</Pill>
            </span>
          </div>
          <span className="text-[11px] text-muted">{t("mEventMeta")}</span>
          <TicketRow name={t("mEntry")} sub={t("mDoor", { price: eur(2000) })} price={eur(1500)} />
          <TicketRow name={t("mEntryDrinks")} sub={t("mDuo")} price={eur(2200)} />
          <TicketRow name={t("mVip")} sub={t("mVipSub")} price={eur(24000)} />
        </Phone>

        <Phone title={t("mMyTicket")}>
          <div className="flex flex-col items-center gap-2 rounded-[18px] bg-surface p-3">
            <FakeQr />
            <b className="text-[13px]">Deep House Session</b>
            <span className="text-[11px] text-muted">{t("mTicketMeta")}</span>
            <Pill tone="soft">{t("mEntryDrinks")}</Pill>
            <Pill tone="ink">{t("mFastTrack")}</Pill>
          </div>
          <span className="text-center text-[11px] text-muted">{t("mOffline")}</span>
        </Phone>

        <Phone title={t("mVoteTitle")}>
          {[
            ["Calm Down", "Rema", 128],
            ["Water", "Tyla", 96],
            ["Gecko", "Oliver Heldens", 71],
            ["Lose Control", "Teddy Swims", 54],
          ].map(([song, artist, votes], i) => (
            <div key={String(song)} className="flex items-center gap-2 rounded-field bg-surface p-2 text-[11px]">
              <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-[10px] font-extrabold text-white", i === 0 ? "bg-live" : "bg-brand")}>{i + 1}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <b className="truncate">{song}</b>
                <span className="truncate text-muted">{artist}</span>
              </span>
              <b className="text-brand-ink">▲ {votes}</b>
            </div>
          ))}
          <span className="flex h-9 items-center justify-center rounded-full bg-brand text-[11px] font-extrabold text-white">{t("mSuggest")}</span>
        </Phone>

        <Phone title={t("mFriends")}>
          {[
            ["Sarah", t("mGoingTo", { event: "Deep House Session" }), "#C9B8FF"],
            ["Yanis", t("mGoingTo", { event: "Afro Night" }), "#FFB8CC"],
            ["Kenza", t("mSaved", { event: "Afro Night" }), "#B8E6CB"],
            ["Adam", t("mGoingTo", { event: "Minimal Mondays" }), "#FFD9B8"],
          ].map(([name, line, color]) => (
            <div key={name} className="flex items-center gap-2 rounded-field bg-surface p-2 text-[11px]">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-ink" style={{ background: color }}>
                {name?.slice(0, 1)}
              </span>
              <span className="flex min-w-0 flex-col">
                <b>{name}</b>
                <span className="truncate text-muted">{line}</span>
              </span>
            </div>
          ))}
        </Phone>

        <Phone title="Studio Neuf">
          <div className="h-[140px] rounded-tile bg-[repeating-linear-gradient(135deg,#4A1630_0_22px,#5C1D3C_22px_44px)]" />
          <div className="flex items-center justify-between text-[11px]">
            <b className="text-[13px]">Studio Neuf</b>
            <b>★ 4.7</b>
          </div>
          <span className="text-[11px] font-bold text-success">{t("mVenueOpen")}</span>
          <span className="text-[11px] text-muted">{t("mVenueMeta")}</span>
          <span className="flex h-9 items-center justify-center rounded-full bg-ink text-[11px] font-extrabold text-white">{t("mFollow")}</span>
        </Phone>
      </ul>
    </div>
  );
}

function Phone({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="h-[460px] w-[230px] shrink-0 rounded-[36px] bg-ink p-[9px] shadow-[0_18px_40px_rgba(20,18,31,0.18)]">
      <div className="flex h-full w-full flex-col gap-2 overflow-hidden rounded-[28px] bg-bg px-3 py-3.5 text-ink">
        <div className="flex justify-between text-[10px] font-extrabold">
          <span>23:41</span>
          <span>●●● ▮</span>
        </div>
        <div className="truncate text-[19px] font-extrabold tracking-[-0.02em]">{title}</div>
        {children}
      </div>
    </li>
  );
}

function Pill({ children, tone = "white" }: { children: ReactNode; tone?: "white" | "brand" | "live" | "soft" | "ink" }) {
  return (
    <span
      className={cn(
        "inline-flex h-[22px] items-center whitespace-nowrap rounded-full px-[9px] text-[10px] font-extrabold",
        tone === "white" && "bg-surface text-ink",
        tone === "brand" && "bg-brand text-white",
        tone === "live" && "bg-live text-white",
        tone === "soft" && "bg-brand-soft text-brand-ink",
        tone === "ink" && "bg-ink text-white",
      )}
    >
      {children}
    </span>
  );
}

function TicketRow({ name, sub, price }: { name: string; sub: string; price: string }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-field bg-surface p-2 text-[11px]">
      <span className="flex min-w-0 flex-col">
        <b className="truncate">{name}</b>
        <span className="truncate text-muted">{sub}</span>
      </span>
      <b className="whitespace-nowrap">{price}</b>
    </div>
  );
}

/** A decorative QR-like square for the ticket mockup (not scannable on purpose). */
function FakeQr() {
  const cells = "1110111010111011010100101011100101110101001101011101101011000101011101010111011100110101011".split("");
  return (
    <span className="grid size-[110px] grid-cols-9 gap-[2px] rounded-field bg-surface p-1.5 ring-1 ring-line-soft">
      {cells.slice(0, 81).map((c, i) => (
        <span key={i} className={c === "1" ? "rounded-[1px] bg-ink" : ""} />
      ))}
    </span>
  );
}
