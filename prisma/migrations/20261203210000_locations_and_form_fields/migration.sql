-- AlterTable
ALTER TABLE "Case" ADD COLUMN IF NOT EXISTS "customFields" JSONB;

-- AlterTable
ALTER TABLE "EvidenceLocation" ADD COLUMN IF NOT EXISTS "parentId" TEXT;
ALTER TABLE "EvidenceLocation" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "EvidenceLocation_parentId_active_idx" ON "EvidenceLocation"("parentId", "active");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "EvidenceLocation" ADD CONSTRAINT "EvidenceLocation_parentId_fkey"
    FOREIGN KEY ("parentId") REFERENCES "EvidenceLocation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "FormSection" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FormSection_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "FormSection_key_key" ON "FormSection"("key");

CREATE TABLE IF NOT EXISTS "FormFieldDef" (
    "id" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "fieldKey" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "fieldType" TEXT NOT NULL DEFAULT 'text',
    "required" BOOLEAN NOT NULL DEFAULT false,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "builtin" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "helpText" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FormFieldDef_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "FormFieldDef_sectionId_fieldKey_key" ON "FormFieldDef"("sectionId", "fieldKey");
CREATE INDEX IF NOT EXISTS "FormFieldDef_sectionId_enabled_sortOrder_idx" ON "FormFieldDef"("sectionId", "enabled", "sortOrder");

DO $$ BEGIN
  ALTER TABLE "FormFieldDef" ADD CONSTRAINT "FormFieldDef_sectionId_fkey"
    FOREIGN KEY ("sectionId") REFERENCES "FormSection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
