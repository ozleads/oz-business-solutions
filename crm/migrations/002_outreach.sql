-- CreateEnum
CREATE TYPE "OutreachSide" AS ENUM ('b2b', 'b2c');

-- CreateEnum
CREATE TYPE "ContactBucket" AS ENUM ('no_reply', 'yes', 'suppressed', 'other');

-- CreateEnum
CREATE TYPE "SuppressionScope" AS ENUM ('global', 'side', 'campaign');

-- CreateEnum
CREATE TYPE "SuppressReason" AS ENUM ('no', 'stop');

-- CreateTable
CREATE TABLE "OutreachCampaign" (
    "id" TEXT NOT NULL,
    "side" "OutreachSide" NOT NULL,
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
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OutreachCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OutreachContact" (
    "id" TEXT NOT NULL,
    "phoneNormalized" TEXT NOT NULL,
    "name" TEXT,
    "side" "OutreachSide" NOT NULL,
    "campaignId" TEXT NOT NULL,
    "bucket" "ContactBucket" NOT NULL DEFAULT 'no_reply',
    "suppressReason" "SuppressReason",
    "lastOutboundAt" TIMESTAMP(3),
    "lastInboundAt" TIMESTAMP(3),
    "lastInboundBody" TEXT,
    "shOutboundIds" TEXT,
    "shInboundMessageId" TEXT,
    "conversationPreview" TEXT,
    "clientAccountId" TEXT,
    "roundNumber" INTEGER NOT NULL DEFAULT 1,
    "followUpStopped" BOOLEAN NOT NULL DEFAULT false,
    "staffContactedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OutreachContact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InboundMessage" (
    "id" TEXT NOT NULL,
    "shMessageId" TEXT NOT NULL,
    "deliveryId" TEXT,
    "contactId" TEXT,
    "body" TEXT NOT NULL,
    "rawJson" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL,
    "classification" "ContactBucket" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InboundMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Suppression" (
    "id" TEXT NOT NULL,
    "phoneNormalized" TEXT NOT NULL,
    "scope" "SuppressionScope" NOT NULL,
    "side" "OutreachSide",
    "campaignId" TEXT,
    "reason" "SuppressReason" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Suppression_pkey" PRIMARY KEY ("id")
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

-- AddForeignKey
ALTER TABLE "OutreachCampaign" ADD CONSTRAINT "OutreachCampaign_clientAccountId_fkey" FOREIGN KEY ("clientAccountId") REFERENCES "ClientAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutreachContact" ADD CONSTRAINT "OutreachContact_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "OutreachCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutreachContact" ADD CONSTRAINT "OutreachContact_clientAccountId_fkey" FOREIGN KEY ("clientAccountId") REFERENCES "ClientAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InboundMessage" ADD CONSTRAINT "InboundMessage_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "OutreachContact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Suppression" ADD CONSTRAINT "Suppression_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "OutreachCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
