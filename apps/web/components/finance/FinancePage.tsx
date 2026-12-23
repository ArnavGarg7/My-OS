"use client";

import { Button, Card, CardContent, CardHeader, CardTitle, PageHeader, Text } from "@myos/ui";
import { PageContainer, PageLoading, QuickStats } from "@/components/framework";
import { useShellStore } from "@/lib/shell/store";
import { useFinance } from "./use-finance";
import { AccountsCard } from "./AccountsCard";
import { AccountManagerDialog } from "./AccountManagerDialog";
import { CategoryManagerDialog } from "./CategoryManagerDialog";
import { RecordEntryDialog } from "./RecordEntryDialog";
import { QuickTransaction } from "./QuickTransaction";
import { TransactionsTable } from "./TransactionsTable";
import { FinanceSearch } from "./FinanceSearch";
import { BudgetsCard } from "./BudgetsCard";
import { SubscriptionsCard } from "./SubscriptionsCard";
import { CashFlowCard } from "./CashFlowCard";
import { SavingsCard } from "./SavingsCard";
import { ForecastCard } from "./ForecastCard";
import { SpendingAnalysis } from "./SpendingAnalysis";
import { AddBudget, AddSavingsGoal, AddSubscription } from "./AddForms";
import { formatMoney } from "./finance-icons";

/** Below this many entries a search box is only clutter. */
const SEARCH_FROM = 8;

const STARTER_ACCOUNTS = [
  { name: "Cash", type: "cash" as const },
  { name: "Bank account", type: "savings" as const },
  { name: "UPI wallet", type: "checking" as const },
];

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">{children}</CardContent>
    </Card>
  );
}

/**
 * Finance page (Sprint 2.11). A dashboard of accounts, transactions, budgets,
 * subscriptions, cash flow, savings and a rule-based forecast. Selecting an
 * account feeds the shared context panel.
 */
export function FinancePage() {
  const finance = useFinance();
  const openContextPanel = useShellStore((s) => s.setContextPanelOpen);

  if (finance.isLoading) return <PageLoading label="Opening your finances…" />;

  const select = (id: string) => {
    finance.selectAccount(id);
    openContextPanel(true);
  };

  const summary = finance.summary;

  const accounts = finance.accounts.filter((a) => !a.archived);
  const hasTransactions = finance.transactions.length > 0;
  // Entries go to the picked account, or the first one, so there is nothing to select first.
  const accountId = finance.selectedAccountId ?? accounts[0]?.id ?? null;

  return (
    <PageContainer aurora>
      <PageHeader
        title="Finance"
        description="What you spend, what you have and what you're saving for."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <AccountManagerDialog controller={finance} />
            <CategoryManagerDialog controller={finance} />
          </div>
        }
      />

      {accounts.length === 0 ? (
        <Card padding="lg" className="flex flex-col items-start gap-3">
          <div className="flex flex-col gap-1">
            <Text variant="heading-s">Where do you keep your money?</Text>
            <Text variant="body-m" tone="muted">
              Pick one to start. You can add more and set exact balances under Accounts.
            </Text>
          </div>
          <div className="flex flex-wrap gap-2">
            {STARTER_ACCOUNTS.map((a) => (
              <Button
                key={a.name}
                variant="secondary"
                onClick={() => finance.createAccount({ ...a, openingBalance: 0, institution: "" })}
              >
                {a.name}
              </Button>
            ))}
          </div>
        </Card>
      ) : null}

      {summary ? (
        <QuickStats
          items={[
            { label: "You have", value: summary.netWorth, text: formatMoney(summary.netWorth) },
            {
              label: "Spent this month",
              value: summary.cashFlow.expenses,
              text: formatMoney(summary.cashFlow.expenses),
            },
            {
              label: "Budget used",
              value: summary.overallBudgetPercent,
              text: `${summary.overallBudgetPercent}%`,
            },
            {
              label: "Subscriptions a month",
              value: summary.subscriptions.monthlyRecurring,
              text: formatMoney(summary.subscriptions.monthlyRecurring),
            },
          ]}
        />
      ) : null}

      <div className="grid grid-cols-1 gap-4 pb-8 lg:grid-cols-2">
        {accounts.length > 0 ? (
          <>
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Money in and out</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <QuickTransaction accountId={accountId} onAdd={finance.addTransaction} />
                <div>
                  <RecordEntryDialog controller={finance} />
                </div>
                {hasTransactions ? (
                  <>
                    {finance.transactions.length > SEARCH_FROM ? (
                      <FinanceSearch value={finance.query} onChange={finance.setQuery} />
                    ) : null}
                    <TransactionsTable
                      transactions={finance.view.slice(0, 30)}
                      onDelete={finance.removeTransaction}
                    />
                  </>
                ) : null}
              </CardContent>
            </Card>

            <Panel title="Accounts">
              <AccountsCard
                accounts={accounts}
                selectedId={finance.selectedAccountId}
                onSelect={select}
              />
            </Panel>
          </>
        ) : null}

        {summary && hasTransactions ? (
          <Panel title="This month">
            <CashFlowCard cashFlow={summary.cashFlow} />
          </Panel>
        ) : null}

        <Panel title="Budgets">
          <BudgetsCard budgets={summary?.budgets ?? []} />
          <AddBudget
            categories={finance.customCategories.map((c) => c.label)}
            onAdd={(b) => finance.createBudget({ ...b, warningThreshold: 0.8 })}
          />
        </Panel>

        <Panel title="Subscriptions">
          <SubscriptionsCard
            subscriptions={finance.subscriptions}
            summary={summary?.subscriptions ?? null}
          />
          <AddSubscription onAdd={finance.createSubscription} />
        </Panel>

        <Panel title="Savings">
          <SavingsCard goals={finance.savings} onContribute={finance.contribute} />
          <AddSavingsGoal onAdd={(g) => finance.createSavingsGoal({ ...g, currentAmount: 0 })} />
        </Panel>

        {hasTransactions ? (
          <>
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Where it goes</CardTitle>
              </CardHeader>
              <CardContent>
                <SpendingAnalysis
                  transactions={finance.transactions}
                  customCategories={finance.customCategories}
                />
              </CardContent>
            </Card>
            {finance.forecast ? (
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>By the end of the month</CardTitle>
                </CardHeader>
                <CardContent>
                  <ForecastCard forecast={finance.forecast} />
                </CardContent>
              </Card>
            ) : null}
          </>
        ) : null}
      </div>
    </PageContainer>
  );
}
