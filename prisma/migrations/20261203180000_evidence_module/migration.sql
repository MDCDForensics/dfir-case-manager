-- Expand EvidenceType enum
ALTER TYPE "EvidenceType" ADD VALUE IF NOT EXISTS 'SERVER';
ALTER TYPE "EvidenceType" ADD VALUE IF NOT EXISTS 'MOBILE';
ALTER TYPE "EvidenceType" ADD VALUE IF NOT EXISTS 'EXTERNAL_DRIVE';
ALTER TYPE "EvidenceType" ADD VALUE IF NOT EXISTS 'USB';

-- Evidence locker locations
CREATE TABLE "EvidenceLocation" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EvidenceLocation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EvidenceLocation_name_key" ON "EvidenceLocation"("name");

-- Rename/add Evidence columns
ALTER TABLE "Evidence" RENAME COLUMN "type" TO "deviceType";
ALTER TABLE "Evidence" RENAME COLUMN "make" TO "manufacturer";
ALTER TABLE "Evidence" RENAME COLUMN "assetTag" TO "propertyTag";
ALTER TABLE "Evidence" RENAME COLUMN "serialNumber" TO "serviceTag";
ALTER TABLE "Evidence" ADD COLUMN "locationId" TEXT;
ALTER TABLE "Evidence" ADD CONSTRAINT "Evidence_locationId_fkey"
  FOREIGN KEY ("locationId") REFERENCES "EvidenceLocation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Rebuild CustodyEvent for evidence COC form
ALTER TABLE "CustodyEvent" ADD COLUMN "eventDate" TIMESTAMP(3);
ALTER TABLE "CustodyEvent" ADD COLUMN "releasedBy" TEXT;
ALTER TABLE "CustodyEvent" ADD COLUMN "receivedBy" TEXT;
ALTER TABLE "CustodyEvent" ADD COLUMN "locationPurpose" TEXT;

UPDATE "CustodyEvent"
SET
  "eventDate" = COALESCE("createdAt", CURRENT_TIMESTAMP),
  "releasedBy" = COALESCE("signedByName", 'Unknown'),
  "receivedBy" = COALESCE("signedByName", 'Unknown'),
  "locationPurpose" = CONCAT_WS(' → ', NULLIF("fromLocation", ''), NULLIF("toLocation", ''), COALESCE("eventType"::text, 'Movement'));

ALTER TABLE "CustodyEvent" ALTER COLUMN "eventDate" SET NOT NULL;
ALTER TABLE "CustodyEvent" ALTER COLUMN "releasedBy" SET NOT NULL;
ALTER TABLE "CustodyEvent" ALTER COLUMN "receivedBy" SET NOT NULL;
ALTER TABLE "CustodyEvent" ALTER COLUMN "locationPurpose" SET NOT NULL;

ALTER TABLE "CustodyEvent" DROP COLUMN "eventType";
ALTER TABLE "CustodyEvent" DROP COLUMN "fromLocation";
ALTER TABLE "CustodyEvent" DROP COLUMN "toLocation";
ALTER TABLE "CustodyEvent" DROP COLUMN "signedByName";

DROP TYPE IF EXISTS "CustodyEventType";

-- Forensic images
CREATE TABLE "ForensicImage" (
    "id" TEXT NOT NULL,
    "evidenceId" TEXT NOT NULL,
    "imageName" TEXT NOT NULL,
    "imageDate" TIMESTAMP(3),
    "imageType" TEXT,
    "imageSize" TEXT,
    "imagedBy" TEXT,
    "imageHash" TEXT,
    "imageLocation" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ForensicImage_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "ForensicImage" ADD CONSTRAINT "ForensicImage_evidenceId_fkey"
  FOREIGN KEY ("evidenceId") REFERENCES "Evidence"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ForensicImage" ADD CONSTRAINT "ForensicImage_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Photos
CREATE TABLE "EvidencePhoto" (
    "id" TEXT NOT NULL,
    "evidenceId" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "storedName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "caption" TEXT,
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EvidencePhoto_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "EvidencePhoto" ADD CONSTRAINT "EvidencePhoto_evidenceId_fkey"
  FOREIGN KEY ("evidenceId") REFERENCES "Evidence"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EvidencePhoto" ADD CONSTRAINT "EvidencePhoto_uploadedById_fkey"
  FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Notes
CREATE TABLE "EvidenceNote" (
    "id" TEXT NOT NULL,
    "evidenceId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EvidenceNote_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "EvidenceNote" ADD CONSTRAINT "EvidenceNote_evidenceId_fkey"
  FOREIGN KEY ("evidenceId") REFERENCES "Evidence"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EvidenceNote" ADD CONSTRAINT "EvidenceNote_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
