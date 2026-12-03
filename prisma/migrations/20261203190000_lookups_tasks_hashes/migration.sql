-- Lookups
CREATE TYPE "LookupKind" AS ENUM ('CASE_TYPE', 'DEVICE_TYPE', 'IMAGE_TYPE', 'COC_PURPOSE', 'COC_PARTY');
CREATE TYPE "EvidenceLabStatus" AS ENUM ('IN_LAB', 'RETURNED');

CREATE TABLE "LookupOption" (
    "id" TEXT NOT NULL,
    "kind" "LookupKind" NOT NULL,
    "value" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LookupOption_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "LookupOption_kind_value_key" ON "LookupOption"("kind", "value");
CREATE INDEX "LookupOption_kind_active_idx" ON "LookupOption"("kind", "active");

-- Case.caseType: enum -> text
ALTER TABLE "Case" ALTER COLUMN "caseType" TYPE TEXT USING ("caseType"::text);

-- Evidence.deviceType: enum -> text; lab status
ALTER TABLE "Evidence" ALTER COLUMN "deviceType" TYPE TEXT USING ("deviceType"::text);
ALTER TABLE "Evidence" ADD COLUMN "labStatus" "EvidenceLabStatus" NOT NULL DEFAULT 'IN_LAB';

-- Forensic image dual hashes
ALTER TABLE "ForensicImage" ADD COLUMN "md5Hash" TEXT;
ALTER TABLE "ForensicImage" ADD COLUMN "sha256Hash" TEXT;
UPDATE "ForensicImage" SET "md5Hash" = "imageHash" WHERE "imageHash" IS NOT NULL;
ALTER TABLE "ForensicImage" DROP COLUMN IF EXISTS "imageHash";

-- Task start timestamps
ALTER TABLE "CaseTask" ADD COLUMN "startedAt" TIMESTAMP(3);

-- Attachment kinds
DO $$ BEGIN
  ALTER TYPE "AttachmentKind" ADD VALUE 'DEFENDER_LOG';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TYPE "AttachmentKind" ADD VALUE 'LOG_CSV';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Drop unused enums if nothing references them
DROP TYPE IF EXISTS "CaseType";
DROP TYPE IF EXISTS "EvidenceType";

-- Seed default lookup values
INSERT INTO "LookupOption" ("id", "kind", "value", "active", "sortOrder", "createdAt", "updatedAt") VALUES
  ('lk_case_ip', 'CASE_TYPE', 'IP Theft', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_case_hr', 'CASE_TYPE', 'HR', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_case_mal', 'CASE_TYPE', 'Malware', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_case_eq', 'CASE_TYPE', 'Equipment Misuse', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_case_ot', 'CASE_TYPE', 'Other', true, 5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_dev_lap', 'DEVICE_TYPE', 'Laptop', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_dev_desk', 'DEVICE_TYPE', 'Desktop', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_dev_srv', 'DEVICE_TYPE', 'Server', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_dev_mob', 'DEVICE_TYPE', 'Mobile', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_dev_ext', 'DEVICE_TYPE', 'External drive', true, 5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_dev_usb', 'DEVICE_TYPE', 'USB media', true, 6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_dev_ctr', 'DEVICE_TYPE', 'Container / Server image', true, 7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_dev_ot', 'DEVICE_TYPE', 'Other', true, 8, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_img_e01', 'IMAGE_TYPE', 'E01', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_img_ex01', 'IMAGE_TYPE', 'Ex01', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_img_dd', 'IMAGE_TYPE', 'DD / raw', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_img_aff', 'IMAGE_TYPE', 'AFF4', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_img_vhdx', 'IMAGE_TYPE', 'VHDX', true, 5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_coc_in', 'COC_PURPOSE', 'Intake to evidence locker', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_coc_img', 'COC_PURPOSE', 'Locker to imaging station', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_coc_back', 'COC_PURPOSE', 'Imaging station to locker', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_coc_proc', 'COC_PURPOSE', 'Locker to processing', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_coc_xfer', 'COC_PURPOSE', 'Internal transfer', true, 5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('lk_coc_ret', 'COC_PURPOSE', 'Returned to requestor', true, 6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("kind", "value") DO NOTHING;

-- Normalize existing case/device enum codes to friendly labels
UPDATE "Case" SET "caseType" = CASE "caseType"
  WHEN 'IP_THEFT' THEN 'IP Theft'
  WHEN 'HR' THEN 'HR'
  WHEN 'MALWARE' THEN 'Malware'
  WHEN 'EQUIPMENT_MISUSE' THEN 'Equipment Misuse'
  WHEN 'OTHER' THEN 'Other'
  ELSE "caseType"
END;

UPDATE "Evidence" SET "deviceType" = CASE "deviceType"
  WHEN 'LAPTOP' THEN 'Laptop'
  WHEN 'DESKTOP' THEN 'Desktop'
  WHEN 'SERVER' THEN 'Server'
  WHEN 'MOBILE' THEN 'Mobile'
  WHEN 'EXTERNAL_DRIVE' THEN 'External drive'
  WHEN 'USB' THEN 'USB media'
  WHEN 'CONTAINER_SERVER_IMAGE' THEN 'Container / Server image'
  WHEN 'OTHER' THEN 'Other'
  ELSE "deviceType"
END;
