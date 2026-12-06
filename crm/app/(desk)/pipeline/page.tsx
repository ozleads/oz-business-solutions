import type { Metadata } from "next";
import { PipelineBoard, PipelineFilters, type PipelineCard } from "@/components/PipelineBoard";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PACKAGES, REGIONS, type PackageIntent, type Region, type Stage } from "@/lib/labels";

export const metadata: Metadata = { title: "Pipeline" };

type Search = { owner?: string; region?: string; package?: string };

export default async function PipelinePage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireStaff("desk");
  const query = await searchParams;
  const people = await prisma.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
  const ownerIds = new Set(people.map((person) => person.id));

  const owner =
    query.owner === "me" || query.owner === "unassigned" || (query.owner && ownerIds.has(query.owner)) ? query.owner : "all";
  const region = query.region && (REGIONS as readonly string[]).includes(query.region) ? (query.region as Region) : "all";
  const packageIntent =
    query.package && (PACKAGES as readonly string[]).includes(query.package) ? (query.package as PackageIntent) : "all";

  const deals = await prisma.deal.findMany({
    where: {
      ...(owner === "me" ? { ownerUserId: user.id } : {}),
      ...(owner === "unassigned" ? { ownerUserId: null } : {}),
      ...(owner !== "all" && owner !== "me" && owner !== "unassigned" ? { ownerUserId: owner } : {}),
      ...(region !== "all" ? { company: { region } } : {}),
      ...(packageIntent !== "all" ? { packageIntent } : {}),
    },
    include: {
      company: true,
      primaryContact: true,
      owner: { select: { name: true } },
      engagement: true,
    },
    orderBy: { updatedAt: "desc" },
  });

  const cards: PipelineCard[] = deals.map((deal) => ({
    id: deal.id,
    stage: deal.stage as Stage,
    companyName: deal.company.name,
    region: deal.company.region,
    contactName: deal.primaryContact?.name ?? null,
    packageIntent: deal.packageIntent,
    valueCents: deal.valueCents,
    ownerName: deal.owner?.name ?? null,
    nextStep: deal.nextStep,
    engagementStage: deal.engagement?.stage ?? null,
  }));

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Pipeline</h1>
          <p>
            {cards.length} {cards.length === 1 ? "deal" : "deals"}. Drag a card, or use the stage menu on a phone.
          </p>
        </div>
      </header>
      <PipelineFilters owner={owner} region={region} packageIntent={packageIntent} owners={people} />
      <PipelineBoard cards={cards} />
    </>
  );
}
