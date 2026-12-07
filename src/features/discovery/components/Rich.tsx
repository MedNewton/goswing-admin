import { Fragment, type ReactNode } from "react";

const MARK = "\u0000";

/**
 * Puts React nodes (links) into a translated sentence:
 * `rich(t, "acceptTerms", { terms: <a…/>, sale: <a…/> })` for "I accept the {terms} and the {sale}.".
 */
export function rich<K extends string>(t: (key: K, vars?: Record<string, string | number>) => string, key: K, nodes: Record<string, ReactNode>): ReactNode {
  const marks = Object.fromEntries(Object.keys(nodes).map((k) => [k, `${MARK}${k}${MARK}`]));
  const parts = t(key, marks).split(MARK);
  return parts.map((p, i) => (i % 2 === 1 && p in nodes ? <Fragment key={i}>{nodes[p]}</Fragment> : p ? <Fragment key={i}>{p}</Fragment> : null));
}
