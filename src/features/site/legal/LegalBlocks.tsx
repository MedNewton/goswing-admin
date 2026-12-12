import type { Block, Seg } from "./types";

const markCls = "rounded bg-[#FFF1A8] px-1 py-px text-ink";

function Segs({ segs }: { segs: Seg[] }) {
  return (
    <>
      {segs.map((s, i) => {
        if (typeof s === "string") return <span key={i}>{s}</span>;
        if ("h" in s) return <mark key={i} className={markCls}>{s.h}</mark>;
        if ("b" in s) return <strong key={i} className="text-ink">{s.b}</strong>;
        return <em key={i}>{s.i}</em>;
      })}
    </>
  );
}

/** Renders the paragraphs, lists, notes and tables of a legal document. */
export function LegalBlocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b[0]) {
          case "p":
            return (
              <p key={i} className="m-0 leading-[1.7] text-ink-2 text-pretty">
                <Segs segs={b[1]} />
              </p>
            );
          case "q":
            return (
              <p key={i} className="m-0 rounded-tile bg-bg px-4 py-3 leading-relaxed text-ink-2">
                <Segs segs={b[1]} />
              </p>
            );
          case "ul":
            return (
              <ul key={i} className="m-0 flex flex-col gap-1.5 pl-[22px] leading-[1.65] text-ink-2">
                {b[1].map((li, j) => (
                  <li key={j}>
                    <Segs segs={li} />
                  </li>
                ))}
              </ul>
            );
          case "tbl":
            return (
              <div key={i} className="overflow-x-auto rounded-tile border border-line-soft">
                <table className="w-full min-w-[640px] border-collapse text-sm leading-normal">
                  <thead>
                    <tr className="bg-bg">
                      {b[1].map((c, j) => (
                        <th key={j} scope="col" className="px-3 py-2.5 text-left align-top font-extrabold text-ink">
                          <Segs segs={c} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b[2].map((row, j) => (
                      <tr key={j} className="border-t border-line-soft">
                        {row.map((c, k) => (
                          <td key={k} className="px-3 py-2.5 align-top text-ink-2">
                            <Segs segs={c} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
        }
      })}
    </>
  );
}
