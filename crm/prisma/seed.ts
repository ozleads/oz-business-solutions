import { PrismaClient, type DealStage, type PackageIntent, type Region } from "@prisma/client";
import { hashPassword } from "../lib/password";

const prisma = new PrismaClient();

const DEV_PASSWORD = "oz-partner-dev";

const departments = [
  {
    id: "general",
    label: "General",
    purpose: "Not sure where to start? We’ll route you to the right partner.",
    email: "hq@ozgrowthco.com",
  },
  {
    id: "sales",
    label: "Sales",
    purpose: "New projects, packages, quotes and booking a first call.",
    email: "sales@ozgrowthco.com",
  },
  {
    id: "success",
    label: "Client success",
    purpose: "Existing clients: your engagement, roadmap and reporting.",
    email: "support@ozgrowthco.com",
  },
  {
    id: "support",
    label: "Support",
    purpose: "Something broken or urgent on a system we run for you.",
    email: "support@ozgrowthco.com",
  },
  {
    id: "marketing",
    label: "Marketing",
    purpose: "Brand, websites, SEO, ads, content and reviews.",
    email: "hq@ozgrowthco.com",
  },
  {
    id: "operations",
    label: "Operations",
    purpose: "SOPs, automation, software setup and dashboards.",
    email: "hq@ozgrowthco.com",
  },
];

function at(iso: string) {
  return new Date(iso);
}

async function main() {
  await prisma.activity.deleteMany();
  await prisma.engagement.deleteMany();
  await prisma.deal.deleteMany();
  await prisma.contact.deleteMany();
  await prisma.company.deleteMany();
  await prisma.user.deleteMany();
  await prisma.department.deleteMany();

  await prisma.department.createMany({ data: departments });

  const passwordHash = hashPassword(DEV_PASSWORD);
  const users = {
    samira: await prisma.user.create({
      data: {
        name: "Samira Adel",
        email: "partner@ozgrowthco.com",
        passwordHash,
        role: "partner",
        departmentId: "sales",
      },
    }),
    leah: await prisma.user.create({
      data: {
        name: "Leah Okonkwo",
        email: "leah@ozgrowthco.com",
        passwordHash,
        role: "partner",
        departmentId: "marketing",
      },
    }),
    jordan: await prisma.user.create({
      data: {
        name: "Jordan Hale",
        email: "jordan@ozgrowthco.com",
        passwordHash,
        role: "partner",
        departmentId: "success",
      },
    }),
    rafael: await prisma.user.create({
      data: {
        name: "Rafael Costa",
        email: "rafael@ozgrowthco.com",
        passwordHash,
        role: "partner",
        departmentId: "operations",
      },
    }),
    priya: await prisma.user.create({
      data: {
        name: "Priya Raman",
        email: "priya@ozgrowthco.com",
        passwordHash,
        role: "specialist",
        departmentId: "sales",
      },
    }),
    noah: await prisma.user.create({
      data: {
        name: "Noah Blake",
        email: "noah@ozgrowthco.com",
        passwordHash,
        role: "specialist",
        departmentId: "marketing",
      },
    }),
  };

  async function addCompany(input: {
    name: string;
    region: Region;
    website: string;
    industry: string;
    notes?: string;
    contact: { name: string; email: string; phone: string; role: string; source: string; departmentInterest: string };
    deal: {
      stage: DealStage;
      packageIntent: PackageIntent;
      valueCents: number;
      ownerId?: string;
      nextStep: string;
      lostReason?: string;
      createdAt: Date;
      updatedAt: Date;
    };
    activities: { type: "note" | "call" | "email" | "meeting" | "form"; body: string; at: Date; userId?: string }[];
    won?: boolean;
  }) {
    const company = await prisma.company.create({
      data: {
        name: input.name,
        region: input.region,
        website: input.website,
        industry: input.industry,
        notes: input.notes ?? null,
      },
    });
    const contact = await prisma.contact.create({
      data: { companyId: company.id, ...input.contact },
    });
    const deal = await prisma.deal.create({
      data: {
        companyId: company.id,
        primaryContactId: contact.id,
        stage: input.deal.stage,
        packageIntent: input.deal.packageIntent,
        valueCents: input.deal.valueCents,
        ownerUserId: input.deal.ownerId ?? null,
        nextStep: input.deal.nextStep,
        lostReason: input.deal.lostReason ?? null,
        createdAt: input.deal.createdAt,
        updatedAt: input.deal.updatedAt,
      },
    });
    for (const activity of input.activities) {
      await prisma.activity.create({
        data: {
          type: activity.type,
          body: activity.body,
          companyId: company.id,
          contactId: contact.id,
          dealId: deal.id,
          createdByUserId: activity.userId ?? null,
          createdAt: activity.at,
        },
      });
    }
    if (input.won) {
      await prisma.engagement.create({
        data: { dealId: deal.id, package: input.deal.packageIntent, stage: "audit" },
      });
    }
    return deal;
  }

  await addCompany({
    name: "Harbor & Pine Dental",
    region: "US",
    website: "https://harborpine.example",
    industry: "Dental",
    notes: "Two locations. They want the website and reviews cleaned up before any ads.",
    contact: {
      name: "Dana Whitaker",
      email: "dana@harborpine.example",
      phone: "(205) 555-0148",
      role: "Office manager",
      source: "website",
      departmentInterest: "marketing",
    },
    deal: {
      stage: "new_lead",
      packageIntent: "Launch",
      valueCents: 0,
      nextStep: "Reply and book a discovery call.",
      createdAt: at("2026-12-05T16:10:00-05:00"),
      updatedAt: at("2026-12-05T16:10:00-05:00"),
    },
    activities: [
      {
        type: "form",
        at: at("2026-12-05T16:10:00-05:00"),
        body: "Website form · Marketing\nCompany: Harbor & Pine Dental\nRegion: United States\n\nWe need a clearer site and a way to get more reviews before we spend on ads.",
      },
    ],
  });

  await addCompany({
    name: "Fieldnote Bookshop",
    region: "CA",
    website: "https://fieldnote.example",
    industry: "Retail",
    notes: "Single shop in Toronto. Owner is not sure which package fits.",
    contact: {
      name: "Elliot March",
      email: "elliot@fieldnote.example",
      phone: "(647) 555-0194",
      role: "Owner",
      source: "website",
      departmentInterest: "general",
    },
    deal: {
      stage: "new_lead",
      packageIntent: "unknown",
      valueCents: 0,
      nextStep: "Reply and ask what they want fixed first.",
      createdAt: at("2026-12-06T09:40:00-05:00"),
      updatedAt: at("2026-12-06T09:40:00-05:00"),
    },
    activities: [
      {
        type: "form",
        at: at("2026-12-06T09:40:00-05:00"),
        body: "Website form · Not sure yet\nCompany: Fieldnote Bookshop\nRegion: Canada\n\nFoot traffic is down and I do not know whether we need a website, ads, or someone to answer the phone.",
      },
    ],
  });

  await addCompany({
    name: "Copperline HVAC",
    region: "US",
    website: "https://copperline.example",
    industry: "Home services",
    notes: "Busy season starts in May. Samira has the lead but has not called yet.",
    contact: {
      name: "Chris Dalton",
      email: "chris@copperline.example",
      phone: "(205) 555-0172",
      role: "Owner",
      source: "referral",
      departmentInterest: "sales",
    },
    deal: {
      stage: "new_lead",
      packageIntent: "Grow",
      valueCents: 0,
      ownerId: users.samira.id,
      nextStep: "Call Chris and book discovery.",
      createdAt: at("2026-12-04T11:05:00-05:00"),
      updatedAt: at("2026-12-04T15:20:00-05:00"),
    },
    activities: [
      {
        type: "note",
        at: at("2026-12-04T15:20:00-05:00"),
        userId: users.samira.id,
        body: "Samira Adel took the lead. Referral from a current dental client.",
      },
    ],
  });

  await addCompany({
    name: "Northline Logistics",
    region: "CA",
    website: "https://northline.example",
    industry: "Logistics",
    contact: {
      name: "Amelia Cho",
      email: "amelia@northline.example",
      phone: "(647) 555-0118",
      role: "Operations lead",
      source: "outbound",
      departmentInterest: "sales",
    },
    deal: {
      stage: "contacted",
      packageIntent: "Grow",
      valueCents: 250000,
      ownerId: users.priya.id,
      nextStep: "Send the audit agenda.",
      createdAt: at("2026-11-20T10:00:00-05:00"),
      updatedAt: at("2026-12-02T14:10:00-05:00"),
    },
    activities: [
      {
        type: "call",
        at: at("2026-12-02T14:10:00-05:00"),
        userId: users.priya.id,
        body: "Spoke with Amelia for 20 minutes. Quotes go out by spreadsheet. She wants a steadier way to fill the calendar.",
      },
    ],
  });

  await addCompany({
    name: "Brightloaf Bakery",
    region: "US",
    website: "https://brightloaf.example",
    industry: "Food",
    contact: {
      name: "Rosa Nguyen",
      email: "rosa@brightloaf.example",
      phone: "(205) 555-0160",
      role: "Founder",
      source: "website",
      departmentInterest: "marketing",
    },
    deal: {
      stage: "discovery_booked",
      packageIntent: "Launch",
      valueCents: 220000,
      ownerId: users.samira.id,
      nextStep: "Hold the discovery call and leave with a 90-day sketch.",
      createdAt: at("2026-11-18T09:30:00-05:00"),
      updatedAt: at("2026-12-03T16:00:00-05:00"),
    },
    activities: [
      {
        type: "meeting",
        at: at("2026-12-03T16:00:00-05:00"),
        userId: users.samira.id,
        body: "Discovery booked for Monday, Dec 8, 10:00 ET. Video call. Rosa will bring last quarter’s sales.",
      },
    ],
  });

  await addCompany({
    name: "Kinship Credit Union",
    region: "CA",
    website: "https://kinship.example",
    industry: "Financial services",
    notes: "Board meets monthly. Any tool we touch needs a security conversation first.",
    contact: {
      name: "Helen Brooks",
      email: "helen@kinship.example",
      phone: "(647) 555-0133",
      role: "Marketing manager",
      source: "referral",
      departmentInterest: "sales",
    },
    deal: {
      stage: "audit_qualified",
      packageIntent: "Scale",
      valueCents: 720000,
      ownerId: users.samira.id,
      nextStep: "Draft the proposal with a security note for the board.",
      createdAt: at("2026-11-06T13:00:00-05:00"),
      updatedAt: at("2026-12-01T11:45:00-05:00"),
    },
    activities: [
      {
        type: "note",
        at: at("2026-12-01T11:45:00-05:00"),
        userId: users.samira.id,
        body: "Audit qualified. They need sales scripts plus the marketing retainers. Scale is the honest fit.",
      },
    ],
  });

  await addCompany({
    name: "Mesa Solar",
    region: "US",
    website: "https://mesasolar.example",
    industry: "Energy",
    contact: {
      name: "Owen Parr",
      email: "owen@mesasolar.example",
      phone: "(205) 555-0188",
      role: "CEO",
      source: "outbound",
      departmentInterest: "marketing",
    },
    deal: {
      stage: "proposal_sent",
      packageIntent: "Grow",
      valueCents: 380000,
      ownerId: users.leah.id,
      nextStep: "Follow up Friday if we have not heard back.",
      createdAt: at("2026-11-12T15:20:00-05:00"),
      updatedAt: at("2026-12-04T09:05:00-05:00"),
    },
    activities: [
      {
        type: "email",
        at: at("2026-12-04T09:05:00-05:00"),
        userId: users.leah.id,
        body: "Sent the Grow proposal: site, search, and a monthly report. Ad spend is separate.",
      },
    ],
  });

  await addCompany({
    name: "Lumen Atelier",
    region: "CA",
    website: "https://lumen.example",
    industry: "Professional services",
    notes: "Won in December. The engagement row is the Phase 2 stub — audit only, no task board.",
    contact: {
      name: "Claire Fontaine",
      email: "claire@lumen.example",
      phone: "(647) 555-0104",
      role: "Principal",
      source: "website",
      departmentInterest: "sales",
    },
    deal: {
      stage: "won",
      packageIntent: "Scale",
      valueCents: 860000,
      ownerId: users.samira.id,
      nextStep: "Kick off the audit.",
      createdAt: at("2026-10-14T10:00:00-05:00"),
      updatedAt: at("2026-12-02T17:30:00-05:00"),
    },
    activities: [
      {
        type: "note",
        at: at("2026-12-02T17:30:00-05:00"),
        userId: users.samira.id,
        body: "Signed. Engagement stub opened at stage audit. Jordan will lead the relationship once delivery starts.",
      },
    ],
    won: true,
  });

  await addCompany({
    name: "Redcedar Outfitters",
    region: "US",
    website: "https://redcedar.example",
    industry: "Retail",
    contact: {
      name: "Micah Ellison",
      email: "micah@redcedar.example",
      phone: "(205) 555-0121",
      role: "Owner",
      source: "website",
      departmentInterest: "marketing",
    },
    deal: {
      stage: "lost",
      packageIntent: "Launch",
      valueCents: 180000,
      ownerId: users.noah.id,
      nextStep: "Leave the door open for next quarter.",
      lostReason: "Went with an in-house hire.",
      createdAt: at("2026-10-28T12:15:00-05:00"),
      updatedAt: at("2026-11-19T16:40:00-05:00"),
    },
    activities: [
      {
        type: "email",
        at: at("2026-11-19T16:40:00-05:00"),
        userId: users.noah.id,
        body: "Micah wrote that they hired a coordinator and will not buy Launch this year.",
      },
    ],
  });

  const counts = await prisma.deal.groupBy({ by: ["stage"], _count: true });
  console.log(`Seeded ${DEV_PASSWORD} login for partner@ozgrowthco.com and five other sample users.`);
  console.log(counts.map((row) => `${row.stage}=${row._count}`).join(" "));
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
