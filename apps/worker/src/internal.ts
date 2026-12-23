/**
 * Call one of the web app's internal endpoints and PROVE it ran. Redirects are refused: following one
 * lands on the sign-in page, whose 200 once made every background job look healthy while none ran.
 */
export async function callInternal(
  baseUrl: string,
  path: string,
  secret: string,
  fetcher: typeof fetch = fetch,
): Promise<Record<string, unknown>> {
  const res = await fetcher(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "x-internal-secret": secret },
    redirect: "manual",
    signal: AbortSignal.timeout(120_000),
  });
  if (res.status !== 200) {
    const to = res.headers.get("location");
    throw new Error(`${path} answered ${res.status}${to ? ` (redirected to ${to})` : ""}`);
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (body?.status !== "ok") throw new Error(`${path} did not confirm it ran`);
  return body;
}
