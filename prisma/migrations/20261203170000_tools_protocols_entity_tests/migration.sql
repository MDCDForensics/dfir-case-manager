-- Create new enums
CREATE TYPE "ProtocolScope" AS ENUM ('SOFTWARE', 'HARDWARE', 'BOTH');
CREATE TYPE "TestResult" AS ENUM ('PASS', 'FAIL');

-- Rename CatalogItemKind TOOL -> SOFTWARE
ALTER TYPE "CatalogItemKind" RENAME VALUE 'TOOL' TO 'SOFTWARE';

-- Expand catalog item fields
ALTER TABLE "CatalogItem" ADD COLUMN IF NOT EXISTS "model" TEXT;
ALTER TABLE "CatalogItem" ADD COLUMN IF NOT EXISTS "location" TEXT;

-- Testing protocols
CREATE TABLE "TestingProtocol" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "procedure" TEXT NOT NULL,
    "scope" "ProtocolScope" NOT NULL DEFAULT 'BOTH',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TestingProtocol_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "TestingProtocol" ADD CONSTRAINT "TestingProtocol_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Replace ToolValidation with EntityTest
CREATE TABLE "EntityTest" (
    "id" TEXT NOT NULL,
    "catalogItemId" TEXT NOT NULL,
    "protocolId" TEXT NOT NULL,
    "testedAt" TIMESTAMP(3) NOT NULL,
    "result" "TestResult" NOT NULL,
    "performedWork" TEXT,
    "notes" TEXT,
    "testedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EntityTest_pkey" PRIMARY KEY ("id")
);

-- Migrate any old validation rows into EntityTest with a placeholder protocol
INSERT INTO "TestingProtocol" ("id", "name", "description", "procedure", "scope", "active", "createdAt", "updatedAt")
VALUES (
  'legacy-protocol',
  'Legacy validation',
  'Migrated from previous free-text validation entries',
  'Historical record imported during schema upgrade',
  'BOTH',
  false,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
);

INSERT INTO "EntityTest" ("id", "catalogItemId", "protocolId", "testedAt", "result", "performedWork", "notes", "testedById", "createdAt")
SELECT
  tv."id",
  tv."catalogItemId",
  'legacy-protocol',
  tv."validatedAt",
  CASE
    WHEN lower(tv."result") LIKE '%fail%' THEN 'FAIL'::"TestResult"
    ELSE 'PASS'::"TestResult"
  END,
  tv."result",
  tv."notes",
  tv."validatedById",
  tv."createdAt"
FROM "ToolValidation" tv;

ALTER TABLE "EntityTest" ADD CONSTRAINT "EntityTest_catalogItemId_fkey"
  FOREIGN KEY ("catalogItemId") REFERENCES "CatalogItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EntityTest" ADD CONSTRAINT "EntityTest_protocolId_fkey"
  FOREIGN KEY ("protocolId") REFERENCES "TestingProtocol"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EntityTest" ADD CONSTRAINT "EntityTest_testedById_fkey"
  FOREIGN KEY ("testedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

DROP TABLE "ToolValidation";

-- Clear demo seed catalog so labs start empty (safe if already empty)
DELETE FROM "EntityTest";
DELETE FROM "CatalogItem";
DELETE FROM "TestingProtocol" WHERE "id" = 'legacy-protocol';
