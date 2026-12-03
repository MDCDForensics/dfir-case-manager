import {
  AttachmentKind,
  CaseStatus,
  CatalogItemKind,
  EvidenceLabStatus,
  LookupKind,
  ProtocolScope,
  Role,
  TaskStatus,
  TaskType,
  TestResult,
} from "@prisma/client";

export const ROLE_LABELS: Record<Role, string> = {
  SUBMITTER: "Submitter",
  INTAKE_ADMIN: "Intake Admin",
  EXAMINER: "Examiner",
  SYSTEM_ADMIN: "System Admin",
  ANALYTICS: "Analytics",
};

export const STATUS_LABELS: Record<CaseStatus, string> = {
  SUBMITTED: "Submitted",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In Progress",
  REVIEW: "Review",
  CLOSED: "Closed",
};

/** Fallback labels for legacy enum-coded values still in older rows. */
const LEGACY_CASE_TYPE: Record<string, string> = {
  IP_THEFT: "IP Theft",
  HR: "HR",
  MALWARE: "Malware",
  EQUIPMENT_MISUSE: "Equipment Misuse",
  OTHER: "Other",
};

const LEGACY_DEVICE_TYPE: Record<string, string> = {
  LAPTOP: "Laptop",
  DESKTOP: "Desktop",
  SERVER: "Server",
  MOBILE: "Mobile",
  EXTERNAL_DRIVE: "External drive",
  USB: "USB media",
  CONTAINER_SERVER_IMAGE: "Container / Server image",
  OTHER: "Other",
};

export function labelCaseType(value: string) {
  return LEGACY_CASE_TYPE[value] || value || "—";
}

export function labelDeviceType(value: string) {
  return LEGACY_DEVICE_TYPE[value] || value || "—";
}

export const TASK_LABELS: Record<TaskType, string> = {
  INTAKE: "Intake",
  FORENSICS_IMAGING: "Forensics Imaging",
  FORENSIC_PROCESSING: "Forensic Processing",
  INVESTIGATION: "Investigation",
  REPORT: "Report",
  TECHNICAL_REVIEW: "Technical Review",
  ADMIN_REVIEW: "Admin Review",
};

export const TASK_ORDER: TaskType[] = [
  TaskType.INTAKE,
  TaskType.FORENSICS_IMAGING,
  TaskType.FORENSIC_PROCESSING,
  TaskType.INVESTIGATION,
  TaskType.REPORT,
  TaskType.TECHNICAL_REVIEW,
  TaskType.ADMIN_REVIEW,
];

export const ATTACHMENT_KIND_LABELS: Record<AttachmentKind, string> = {
  INTAKE: "Intake document",
  REPORT: "Report",
  ARTIFACT: "Artifact",
  DEFENDER_LOG: "Defender / security log",
  LOG_CSV: "Log CSV export",
  OTHER: "Other",
};

export const CATALOG_KIND_LABELS: Record<CatalogItemKind, string> = {
  SOFTWARE: "Software",
  HARDWARE: "Hardware",
};

export const PROTOCOL_SCOPE_LABELS: Record<ProtocolScope, string> = {
  SOFTWARE: "Software only",
  HARDWARE: "Hardware only",
  BOTH: "Software & hardware",
};

export const TEST_RESULT_LABELS: Record<TestResult, string> = {
  PASS: "Pass",
  FAIL: "Fail",
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  SKIPPED: "Skipped",
};

export const LAB_STATUS_LABELS: Record<EvidenceLabStatus, string> = {
  IN_LAB: "In lab",
  RETURNED: "Returned",
};

export const LOOKUP_KIND_LABELS: Record<LookupKind, string> = {
  CASE_TYPE: "Case type",
  DEVICE_TYPE: "Device type",
  IMAGE_TYPE: "Image type",
  COC_PURPOSE: "Movement purpose (optional)",
  COC_PARTY: "COC released / received by",
};

export const REVIEW_TASKS: TaskType[] = [
  TaskType.TECHNICAL_REVIEW,
  TaskType.ADMIN_REVIEW,
];

export const LAB_ROLES: Role[] = [
  Role.INTAKE_ADMIN,
  Role.EXAMINER,
  Role.SYSTEM_ADMIN,
  Role.ANALYTICS,
];

export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;
export const SESSION_TTL_SECONDS = 60 * 60 * 8;
export const MIN_PASSWORD_LENGTH = 12;
