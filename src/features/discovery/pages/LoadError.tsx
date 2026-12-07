import { getT } from "@/i18n/server";
import { ButtonLink, EmptyState } from "@/ui";
import { Wrap } from "../components/Blocks";

/** The API could not be reached (not a 404): say so, never show sample data. */
export async function LoadError({ backHref, backLabel }: { backHref: string; backLabel: string }) {
  const t = await getT("explore");
  return (
    <Wrap className="py-16">
      <div className="rounded-card bg-surface">
        <EmptyState
          title={t("loadErrorTitle")}
          actions={
            <ButtonLink href={backHref} variant="secondary">
              {backLabel}
            </ButtonLink>
          }
        >
          {t("loadErrorBody")}
        </EmptyState>
      </div>
    </Wrap>
  );
}
