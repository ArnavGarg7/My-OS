import "server-only";
import { activeAccounts, type Account } from "./accounts";
import { runInScope } from "./scope";

/**
 * Run a background job for every account, one after another. One person's failure is reported and
 * never stops the next person's turn. The owner's result comes back by itself: it's the one to watch.
 */
export async function forEachAccount<T>(
  job: (account: Account) => Promise<T>,
): Promise<{ owner: T | { error: string }; members: number; failed: number }> {
  const [owner, ...members] = await activeAccounts();
  const run = async (account: Account): Promise<T | { error: string }> => {
    try {
      return await runInScope(account, () => job(account));
    } catch (error) {
      return { error: error instanceof Error ? error.message : "unknown" };
    }
  };
  const ownerResult = owner ? await run(owner) : { error: "no owner" };
  let failed = 0;
  for (const member of members) {
    const result = await run(member);
    if (result && typeof result === "object" && "error" in result) failed += 1;
  }
  return { owner: ownerResult, members: members.length, failed };
}
