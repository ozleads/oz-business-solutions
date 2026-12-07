import type { DealStage, PackageIntent, Region } from "@prisma/client";
import { prisma } from "../lib/db";
import { hashPassword } from "../lib/password";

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
  if (process.env.SEED_IF_EMPTY === "1") {
    const existing = await prisma.user.count();
    if (existing > 0) {
      console.log("Seed skipped: staff already exist.");
      return;
    }
  }
  const demoPassword = process.env.SEED_DEMO_PASSWORD ?? "";
  const bootstrapEmail = process.env.STAFF_BOOTSTRAP_EMAIL?.trim().toLowerCase() ?? "";
  const bootstrapPassword = process.env.STAFF_BOOTSTRAP_PASSWORD ?? "";
  const seedDemo = demoPassword.length >= 8;
  const seedBootstrap = bootstrapEmail.includes("@") && bootstrapPassword.length >= 8;
  if (!seedDemo && !seedBootstrap) {
    console.log("Seed skipped: set SEED_DEMO_PASSWORD or STAFF_BOOTSTRAP_EMAIL and STAFF_BOOTSTRAP_PASSWORD.");
    return;
  }
  await prisma.auditEvent.deleteMany();
  await prisma.inboundMessage.deleteMany();
  await prisma.suppression.deleteMany();
  await prisma.outreachContact.deleteMany();
  await prisma.outreachCampaign.deleteMany();
  await prisma.campaignCostSnapshot.deleteMany();
  await prisma.staffNote.deleteMany();
  await prisma.lead.deleteMany();
  await prisma.clientUser.deleteMany();
  await prisma.clientAccount.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.engagement.deleteMany();
  await prisma.deal.deleteMany();
  await prisma.contact.deleteMany();
  await prisma.company.deleteMany();
  await prisma.user.deleteMany();
  await prisma.department.deleteMany();

  await prisma.department.createMany({ data: departments });

  if (!seedDemo) {
    await prisma.user.create({
      data: {
        name: "OZ Team",
        email: bootstrapEmail,
        passwordHash: hashPassword(bootstrapPassword),
        role: "admin",
        departmentId: "sales",
      },
    });
    console.log(`Bootstrap admin ready for ${bootstrapEmail}. Sample data skipped.`);
    return;
  }

  const passwordHash = hashPassword(demoPassword);
  const users = {
    samira: await prisma.user.create({
      data: {
        name: "Samira Adel",
        email: "partner@ozgrowthco.com",
        passwordHash,
        role: "admin",
        departmentId: "sales",
      },
    }),
    leah: await prisma.user.create({
      data: {
        name: "Leah Okonkwo",
        email: "leah@ozgrowthco.com",
        passwordHash,
        role: "admin",
        departmentId: "marketing",
      },
    }),
    jordan: await prisma.user.create({
      data: {
        name: "Jordan Hale",
        email: "jordan@ozgrowthco.com",
        passwordHash,
        role: "admin",
        departmentId: "success",
      },
    }),
    rafael: await prisma.user.create({
      data: {
        name: "Rafael Costa",
        email: "rafael@ozgrowthco.com",
        passwordHash,
        role: "admin",
        departmentId: "operations",
      },
    }),
    priya: await prisma.user.create({
      data: {
        name: "Priya Raman",
        email: "priya@ozgrowthco.com",
        passwordHash,
        role: "ops",
        departmentId: "sales",
      },
    }),
    noah: await prisma.user.create({
      data: {
        name: "Noah Blake",
        email: "noah@ozgrowthco.com",
        passwordHash,
        role: "ops",
        departmentId: "marketing",
      },
    }),
    closer: await prisma.user.create({
      data: {
        name: "Avery Cho",
        email: "closer@ozgrowthco.com",
        passwordHash,
        role: "closer",
        departmentId: "sales",
      },
    }),
    setter: await prisma.user.create({
      data: {
        name: "Miles Grant",
        email: "setter@ozgrowthco.com",
        passwordHash,
        role: "setter",
        departmentId: "sales",
      },
    }),
    ops: await prisma.user.create({
      data: {
        name: "Sloane Park",
        email: "ops@ozgrowthco.com",
        passwordHash,
        role: "ops",
        departmentId: "operations",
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
    notes: "Won in December. Promote the company from the deal when they should receive OzLeadz leads.",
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
      nextStep: "Promote to an OzLeadz client and confirm the daily cap.",
      createdAt: at("2026-10-14T10:00:00-05:00"),
      updatedAt: at("2026-12-02T17:30:00-05:00"),
    },
    activities: [
      {
        type: "note",
        at: at("2026-12-02T17:30:00-05:00"),
        userId: users.samira.id,
        body: "Signed. Promote Lumen to an OzLeadz client when lead delivery should start.",
      },
    ],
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

  const harbor = await prisma.company.findFirst({ where: { name: "Harbor & Pine Dental" } });
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const brightpath = await prisma.clientAccount.create({
    data: {
      companyName: "Brightpath Clinics",
      contactName: "Dana Cho",
      email: "billing@brightpath.example",
      phone: "(416) 555-0142",
      website: "https://brightpath.example",
      niche: "Dental",
      geos: "Toronto, ON",
      offerNotes: "Three locations. New-patient leads only, weekdays.",
      status: "active",
      dailyLeadCap: 3,
      timezone: "America/Toronto",
      signalHouseCampaignId: "C-DEMO",
      signalHouseBrandId: "B-DEMO",
      signalHouseGroupId: "G-DEMO",
      priceCents: 250000,
      whopEntitled: true,
      companyId: harbor?.id ?? null,
      ownerUserId: users.closer.id,
    },
  });
  await prisma.clientUser.create({
    data: {
      clientAccountId: brightpath.id,
      name: "Dana Cho",
      email: "client@brightpath.example",
      passwordHash,
    },
  });
  await prisma.staffNote.create({
    data: {
      clientAccountId: brightpath.id,
      createdByUserId: users.closer.id,
      body: "Asked for no weekend delivery. Do not show this note in the portal.",
    },
  });
  const delivered = [
    { fullName: "Helen Marsh", phone: "(416) 555-0191", email: "helen.marsh@example.com", city: "Toronto", state: "ON", status: "delivered" as const },
    { fullName: "Owen Price", phone: "(416) 555-0192", email: "owen.price@example.com", city: "Toronto", state: "ON", status: "delivered" as const },
    { fullName: "Rita Lang", phone: "(905) 555-0193", email: "rita.lang@example.com", city: "Mississauga", state: "ON", status: "viewed" as const },
  ];
  for (const [index, lead] of delivered.entries()) {
    const when = index === 0 ? new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000) : now;
    await prisma.lead.create({
      data: {
        clientAccountId: brightpath.id,
        ...lead,
        source: "seed",
        deliveredAt: when,
        viewedAt: lead.status === "viewed" ? when : null,
        createdByUserId: users.setter.id,
      },
    });
  }
  for (const lead of [
    { fullName: "Chris Adeyemi", phone: "(647) 555-0194", city: "Toronto", state: "ON" },
    { fullName: "Nina Patel", phone: "(647) 555-0195", city: "North York", state: "ON" },
  ]) {
    await prisma.lead.create({
      data: {
        clientAccountId: brightpath.id,
        fullName: lead.fullName,
        phone: lead.phone,
        city: lead.city,
        state: lead.state,
        source: "seed",
        status: "queued",
        createdByUserId: users.setter.id,
      },
    });
  }
  const northline = await prisma.clientAccount.create({
    data: {
      companyName: "Northline Roofing",
      contactName: "Glen Ivers",
      email: "billing@northline.example",
      phone: "(718) 555-0160",
      niche: "Roofing",
      geos: "Brooklyn, NY",
      status: "active",
      dailyLeadCap: 5,
      timezone: "America/New_York",
      ownerUserId: users.closer.id,
    },
  });
  await prisma.clientUser.create({
    data: {
      clientAccountId: northline.id,
      name: "Glen Ivers",
      email: "client@northline.example",
      passwordHash,
    },
  });

  const fourDaysAgo = new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000);
  const contractors = await prisma.outreachCampaign.create({
    data: {
      side: "b2b",
      name: "Contractor pitch",
      signalHouseCampaignId: "C-B2B-DEMO",
      signalHouseGroupId: "G-B2B-DEMO",
      fromNumbers: "12246431042",
      templateBody: "Oz finds homeowner leads for contractors. Interested? Reply No or STOP to unsubscribe.",
      roundIntervalDays: 3,
      maxRounds: 3,
    },
  });
  await prisma.outreachContact.create({
    data: {
      campaignId: contractors.id,
      side: "b2b",
      phoneNormalized: "14165550101",
      name: "Priya Nair",
      bucket: "yes",
      followUpStopped: true,
      lastInboundAt: now,
      lastInboundBody: "Yes",
      conversationPreview: "Yes",
      shInboundMessageId: "msg-b2b-yes",
    },
  });
  await prisma.outreachContact.create({
    data: {
      campaignId: contractors.id,
      side: "b2b",
      phoneNormalized: "14165550102",
      name: "Sam Ortiz",
      bucket: "no_reply",
      roundNumber: 1,
      lastOutboundAt: fourDaysAgo,
      shOutboundIds: "msg-b2b-out-1",
    },
  });
  await prisma.outreachContact.create({
    data: {
      campaignId: contractors.id,
      side: "b2b",
      phoneNormalized: "14165550103",
      name: "Lee Cho",
      bucket: "suppressed",
      suppressReason: "no",
      followUpStopped: true,
      lastInboundAt: now,
      lastInboundBody: "No",
    },
  });
  await prisma.suppression.create({
    data: { phoneNormalized: "14165550103", scope: "campaign", side: "b2b", campaignId: contractors.id, reason: "no" },
  });
  const homeowners = await prisma.outreachCampaign.create({
    data: {
      side: "b2c",
      name: "Brightpath zips",
      signalHouseCampaignId: "C-B2C-DEMO",
      signalHouseGroupId: "G-B2C-DEMO",
      fromNumbers: "12246431042",
      clientAccountId: brightpath.id,
      zips: "10001,11215",
      templateBody: "A local contractor can take a look. Interested? Reply No or STOP to unsubscribe.",
      roundIntervalDays: 3,
      maxRounds: 3,
    },
  });
  await prisma.outreachContact.create({
    data: {
      campaignId: homeowners.id,
      side: "b2c",
      phoneNormalized: "17185550111",
      name: "Helen Homeowner",
      bucket: "yes",
      followUpStopped: true,
      clientAccountId: brightpath.id,
      lastInboundAt: now,
      lastInboundBody: "Yes",
      conversationPreview: "Yes",
      shInboundMessageId: "msg-b2c-yes",
    },
  });
  await prisma.outreachContact.create({
    data: {
      campaignId: homeowners.id,
      side: "b2c",
      phoneNormalized: "17185550112",
      name: "Noah Stop",
      bucket: "suppressed",
      suppressReason: "stop",
      followUpStopped: true,
      clientAccountId: brightpath.id,
      lastInboundAt: now,
      lastInboundBody: "STOP",
      conversationPreview: "STOP",
      shInboundMessageId: "msg-b2c-stop",
    },
  });
  await prisma.suppression.create({
    data: { phoneNormalized: "17185550112", scope: "global", reason: "stop" },
  });
  await prisma.inboundMessage.create({
    data: {
      shMessageId: "msg-b2c-stop",
      body: "STOP",
      rawJson: "{}",
      receivedAt: now,
      classification: "suppressed",
    },
  });

  await prisma.campaignCostSnapshot.create({
    data: {
      clientAccountId: brightpath.id,
      signalHouseCampaignId: "C-DEMO",
      periodStart: weekAgo,
      periodEnd: now,
      messageSpendMicros: 1_500_000n,
      feeMicros: 200_000n,
      leadCount: 3,
      cplMicros: 566_666n,
    },
  });

  if (seedBootstrap) {
    const existing = await prisma.user.findUnique({ where: { email: bootstrapEmail } });
    if (!existing) {
      await prisma.user.create({
        data: {
          name: "OZ Team",
          email: bootstrapEmail,
          passwordHash: hashPassword(bootstrapPassword),
          role: "admin",
          departmentId: "sales",
        },
      });
      console.log(`Bootstrap admin ready for ${bootstrapEmail}.`);
    }
  }

  const counts = await prisma.deal.groupBy({ by: ["stage"], _count: true });
  console.log("Sample staff: partner@ozgrowthco.com and the other @ozgrowthco.com logins. Password is SEED_DEMO_PASSWORD.");
  console.log("Oz Leads: client@brightpath.example and client@northline.example. Same SEED_DEMO_PASSWORD.");
  console.log(counts.map((row) => `${row.stage}=${row._count}`).join(" "));
}

main()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
