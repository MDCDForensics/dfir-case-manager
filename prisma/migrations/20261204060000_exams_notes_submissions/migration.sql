-- AlterTable Evidence
ALTER TABLE "Evidence" ADD COLUMN IF NOT EXISTS "submissionId" TEXT;
CREATE INDEX IF NOT EXISTS "Evidence_propertyTag_idx" ON "Evidence"("propertyTag");
CREATE INDEX IF NOT EXISTS "Evidence_serviceTag_idx" ON "Evidence"("serviceTag");

-- AlterTable EvidenceNote
ALTER TABLE "EvidenceNote" ADD COLUMN IF NOT EXISTS "action" TEXT;

-- CreateTable EvidenceSubmission
CREATE TABLE IF NOT EXISTS "EvidenceSubmission" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EvidenceSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable CaseNote
CREATE TABLE IF NOT EXISTS "CaseNote" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "action" TEXT,
    "body" TEXT NOT NULL,
    "privileged" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CaseNote_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "CaseNote_caseId_createdAt_idx" ON "CaseNote"("caseId", "createdAt");

-- CreateTable NoteTemplate
CREATE TABLE IF NOT EXISTS "NoteTemplate" (
    "id" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "action" TEXT,
    "body" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "NoteTemplate_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "NoteTemplate_scope_active_idx" ON "NoteTemplate"("scope", "active");

-- CreateTable Examination
CREATE TABLE IF NOT EXISTS "Examination" (
    "id" TEXT NOT NULL,
    "evidenceId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "examDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "location" TEXT,
    "examType" TEXT,
    "authority" TEXT,
    "synopsis" TEXT,
    "deviceSpecs" TEXT,
    "notableData" BOOLEAN NOT NULL DEFAULT false,
    "otherOffenses" BOOLEAN NOT NULL DEFAULT false,
    "primaryExaminerId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Examination_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "Examination_evidenceId_examDate_idx" ON "Examination"("evidenceId", "examDate");

CREATE TABLE IF NOT EXISTS "ExaminationTool" (
    "examinationId" TEXT NOT NULL,
    "catalogItemId" TEXT NOT NULL,
    CONSTRAINT "ExaminationTool_pkey" PRIMARY KEY ("examinationId","catalogItemId")
);

CREATE TABLE IF NOT EXISTS "ExamNote" (
    "id" TEXT NOT NULL,
    "examinationId" TEXT NOT NULL,
    "action" TEXT,
    "body" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ExamNote_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ExamNote_examinationId_createdAt_idx" ON "ExamNote"("examinationId", "createdAt");

DO $$ BEGIN
  ALTER TABLE "EvidenceSubmission" ADD CONSTRAINT "EvidenceSubmission_caseId_fkey"
    FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "EvidenceSubmission" ADD CONSTRAINT "EvidenceSubmission_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "Evidence" ADD CONSTRAINT "Evidence_submissionId_fkey"
    FOREIGN KEY ("submissionId") REFERENCES "EvidenceSubmission"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "CaseNote" ADD CONSTRAINT "CaseNote_caseId_fkey"
    FOREIGN KEY ("caseId") REFERENCES "Case"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "CaseNote" ADD CONSTRAINT "CaseNote_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "Examination" ADD CONSTRAINT "Examination_evidenceId_fkey"
    FOREIGN KEY ("evidenceId") REFERENCES "Evidence"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "Examination" ADD CONSTRAINT "Examination_primaryExaminerId_fkey"
    FOREIGN KEY ("primaryExaminerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "Examination" ADD CONSTRAINT "Examination_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "ExaminationTool" ADD CONSTRAINT "ExaminationTool_examinationId_fkey"
    FOREIGN KEY ("examinationId") REFERENCES "Examination"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "ExaminationTool" ADD CONSTRAINT "ExaminationTool_catalogItemId_fkey"
    FOREIGN KEY ("catalogItemId") REFERENCES "CatalogItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "ExamNote" ADD CONSTRAINT "ExamNote_examinationId_fkey"
    FOREIGN KEY ("examinationId") REFERENCES "Examination"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "ExamNote" ADD CONSTRAINT "ExamNote_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
