-- CreateTable
CREATE TABLE "OutreachCampaign" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "side" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "signalHouseCampaignId" TEXT,
    "signalHouseGroupId" TEXT,
    "fromNumbers" TEXT NOT NULL DEFAULT '',
    "clientAccountId" TEXT,
    "zips" TEXT,
    "templateBody" TEXT NOT NULL,
    "roundIntervalDays" INTEGER NOT NULL DEFAULT 3,
    "maxRounds" INTEGER NOT NULL DEFAULT 3,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "OutreachCampaign_clientAccountId_fkey" FOREIGN KEY ("clientAccountId") REFERENCES "ClientAccount" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "OutreachContact" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "phoneNormalized" TEXT NOT NULL,
    "name" TEXT,
    "side" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "bucket" TEXT NOT NULL DEFAULT 'no_reply',
    "suppressReason" TEXT,
    "lastOutboundAt" DATETIME,
    "lastInboundAt" DATETIME,
    "lastInboundBody" TEXT,
    "shOutboundIds" TEXT,
    "shInboundMessageId" TEXT,
    "conversationPreview" TEXT,
    "clientAccountId" TEXT,
    "roundNumber" INTEGER NOT NULL DEFAULT 1,
    "followUpStopped" BOOLEAN NOT NULL DEFAULT false,
    "staffContactedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "OutreachContact_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "OutreachCampaign" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "OutreachContact_clientAccountId_fkey" FOREIGN KEY ("clientAccountId") REFERENCES "ClientAccount" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "InboundMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shMessageId" TEXT NOT NULL,
    "deliveryId" TEXT,
    "contactId" TEXT,
    "body" TEXT NOT NULL,
    "rawJson" TEXT NOT NULL,
    "receivedAt" DATETIME NOT NULL,
    "classification" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InboundMessage_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "OutreachContact" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Suppression" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "phoneNormalized" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "side" TEXT,
    "campaignId" TEXT,
    "reason" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Suppression_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "OutreachCampaign" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "OutreachCampaign_side_isActive_idx" ON "OutreachCampaign"("side", "isActive");

-- CreateIndex
CREATE INDEX "OutreachCampaign_clientAccountId_idx" ON "OutreachCampaign"("clientAccountId");

-- CreateIndex
CREATE INDEX "OutreachCampaign_signalHouseCampaignId_idx" ON "OutreachCampaign"("signalHouseCampaignId");

-- CreateIndex
CREATE UNIQUE INDEX "OutreachContact_shInboundMessageId_key" ON "OutreachContact"("shInboundMessageId");

-- CreateIndex
CREATE INDEX "OutreachContact_side_bucket_idx" ON "OutreachContact"("side", "bucket");

-- CreateIndex
CREATE INDEX "OutreachContact_campaignId_bucket_idx" ON "OutreachContact"("campaignId", "bucket");

-- CreateIndex
CREATE INDEX "OutreachContact_phoneNormalized_idx" ON "OutreachContact"("phoneNormalized");

-- CreateIndex
CREATE UNIQUE INDEX "OutreachContact_campaignId_phoneNormalized_key" ON "OutreachContact"("campaignId", "phoneNormalized");

-- CreateIndex
CREATE UNIQUE INDEX "InboundMessage_shMessageId_key" ON "InboundMessage"("shMessageId");

-- CreateIndex
CREATE UNIQUE INDEX "InboundMessage_deliveryId_key" ON "InboundMessage"("deliveryId");

-- CreateIndex
CREATE INDEX "InboundMessage_contactId_idx" ON "InboundMessage"("contactId");

-- CreateIndex
CREATE INDEX "Suppression_phoneNormalized_idx" ON "Suppression"("phoneNormalized");

-- CreateIndex
CREATE INDEX "Suppression_campaignId_idx" ON "Suppression"("campaignId");

