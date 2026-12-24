"use client";

import { Badge, Text } from "@myos/ui";
import {
  PageContainer,
  PageHeader,
  PageLoading,
  PageTabs,
  QuickStats,
} from "@/components/framework";
import { useNav } from "@/lib/shell/use-nav";
import { useResource } from "./use-resource";
import { InvestmentsPage } from "./InvestmentsPage";
import { AssetsPage } from "./AssetsPage";
import { MaintenanceTracker } from "./MaintenanceTracker";
import { VehiclesPage } from "./VehiclesPage";
import { InsurancePage } from "./InsurancePage";
import { DocumentsPage } from "./DocumentsPage";
import { TravelDocuments } from "./TravelDocuments";
import { RelationshipPage } from "./RelationshipPage";
import { BirthdayCalendar } from "./BirthdayCalendar";
import { NetworkingView } from "./NetworkingView";
import { formatCountdown, formatGain, formatMoney } from "./resource-icons";

const money = (label: string, value: number) => ({ label, value, text: formatMoney(value) });

/**
 * ResourceDashboard (Sprint 4.3). The Resource & Relationship Platform's single surface.
 * The header portfolio is derived on every read — there is no stored net worth anywhere in
 * this platform, because a stored total is wrong by tomorrow. The investments tab is the owner's only, to stay
 * clear of Google Play's rules for financial apps.
 */
export function ResourceDashboard() {
  const r = useResource();
  const { isOwner } = useNav();

  if (r.isLoading) return <PageLoading label="Gathering your resources…" />;

  const portfolio = r.portfolio;
  const hasMoney =
    !!portfolio &&
    [portfolio.investmentValue, portfolio.assetValue, portfolio.liabilities].some(Boolean);
  const hasAnything =
    !!portfolio &&
    (hasMoney ||
      portfolio.insuranceCoverage > 0 ||
      portfolio.relationshipCount > 0 ||
      portfolio.upcomingRenewals.length > 0);

  return (
    <PageContainer aurora>
      <PageHeader title="Resources" description="People, documents and the things you own." />
      <div className="flex flex-col gap-6 pb-10">
        {portfolio && hasAnything ? (
          <div className="border-border-subtle flex flex-col gap-3 rounded-xl border p-4">
            {hasMoney ? (
              <div className="flex flex-wrap items-baseline gap-3">
                <Text variant="display-m">{formatMoney(portfolio.netWorth)}</Text>
                <Text variant="caption" tone="subtle">
                  net worth
                </Text>
                {r.investmentPortfolio && r.investmentPortfolio.costBasis > 0 ? (
                  <Badge size="sm" variant={r.investmentPortfolio.gain >= 0 ? "success" : "danger"}>
                    {formatGain(r.investmentPortfolio.gain)} ({r.investmentPortfolio.gainPercent}%)
                  </Badge>
                ) : null}
              </div>
            ) : null}
            <QuickStats
              items={[
                ...(isOwner ? [money("Investments", portfolio.investmentValue)] : []),
                money("Belongings", portfolio.assetValue),
                money("Owed", portfolio.liabilities),
                money("Insurance cover", portfolio.insuranceCoverage),
                { label: "People", value: portfolio.relationshipCount },
                { label: "Close", value: portfolio.strongRelationships },
                { label: "Out of touch", value: portfolio.dormantRelationships },
              ]}
            />
            {portfolio.upcomingRenewals.length > 0 || portfolio.upcomingBirthdays.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                {portfolio.upcomingRenewals.slice(0, 3).map((item) => (
                  <Badge key={item.id} size="sm" variant={item.expired ? "danger" : "warning"}>
                    {item.name} {formatCountdown(item.daysUntil)}
                  </Badge>
                ))}
                {portfolio.upcomingBirthdays.slice(0, 3).map((b) => (
                  <Badge key={b.relationshipId} size="sm" variant="accent">
                    🎂 {b.name} {formatCountdown(b.daysUntil)}
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <PageTabs
          main={[
            {
              value: "people",
              label: "People",
              content: (
                <div className="flex flex-col gap-4">
                  <RelationshipPage
                    relationships={r.relationships}
                    health={r.relationshipHealth}
                    interactions={r.interactions}
                    selectedId={r.selectedRelationshipId}
                    onSelect={r.setSelectedRelationshipId}
                    onCreate={r.createRelationship}
                    onLogInteraction={r.logInteraction}
                    onSetFollowUp={r.setFollowUp}
                  />
                  {r.allDates.length > 0 ? (
                    <div className="flex flex-col gap-2">
                      <Text variant="caption" tone="subtle">
                        Birthdays & anniversaries
                      </Text>
                      <BirthdayCalendar dates={r.allDates} />
                    </div>
                  ) : null}
                </div>
              ),
            },
            {
              value: "documents",
              label: "Documents",
              content: (
                <DocumentsPage
                  documents={r.documents}
                  onCreate={r.createDocument}
                  onRenew={r.renewDocument}
                />
              ),
            },
            {
              value: "assets",
              label: "Belongings",
              content: (
                <AssetsPage
                  assets={r.assets}
                  onCreate={r.createAsset}
                  onSelect={r.setSelectedAssetId}
                  onDelete={r.deleteAsset}
                  selectedId={r.selectedAssetId}
                />
              ),
            },
            ...(isOwner
              ? [
                  {
                    value: "investments",
                    label: "Investments",
                    content: (
                      <InvestmentsPage
                        accounts={r.accounts}
                        positions={r.investments}
                        portfolio={r.investmentPortfolio}
                        onCreateAccount={r.createInvestmentAccount}
                        onCreate={r.createInvestment}
                        onUpdatePrice={r.updatePrice}
                      />
                    ),
                  },
                ]
              : []),
          ]}
          more={[
            {
              value: "vehicles",
              label: "Vehicles",
              content: (
                <VehiclesPage
                  vehicles={r.vehicles}
                  renewals={(r.portfolio?.upcomingRenewals ?? []).filter(
                    (x) => x.source === "vehicle",
                  )}
                  onCreate={r.createVehicle}
                />
              ),
            },
            {
              value: "insurance",
              label: "Insurance",
              content: (
                <InsurancePage
                  policies={r.insurance}
                  onCreate={r.createPolicy}
                  onAddClaim={r.addClaim}
                />
              ),
            },
            {
              value: "maintenance",
              label: "Repairs & upkeep",
              content: (
                <MaintenanceTracker
                  items={r.maintenance}
                  assets={r.assets}
                  onCreate={r.createMaintenance}
                  onComplete={r.completeMaintenance}
                />
              ),
            },
            {
              value: "travel",
              label: "Travel papers",
              content: <TravelDocuments documents={r.travel} onCreate={r.createTravelDocument} />,
            },
            {
              value: "networking",
              label: "Networking",
              content: (
                <NetworkingView
                  relationships={r.relationships}
                  events={r.relationshipEvents}
                  onLogEvent={r.logRelationshipEvent}
                />
              ),
            },
          ]}
        />
      </div>
    </PageContainer>
  );
}
