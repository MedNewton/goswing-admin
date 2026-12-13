import NextLink from "next/link";
import type { ComponentProps } from "react";

/**
 * next/link without automatic prefetching. Every page of this site is rendered
 * per request, so each prefetch of a visible link ran a server function (and its
 * API calls). On the Vercel plan that cost more than the faster clicks were worth.
 * Pass `prefetch` explicitly to opt a link back in.
 */
export default function Link({ prefetch = false, ...props }: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={prefetch} {...props} />;
}
