import {
  AttachmentKind,
  CaseStatus,
  CaseType,
  CatalogItemKind,
  CustodyEventType,
  EvidenceType,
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

export const CASE_TYPE_LABELS: Record<CaseType, string> = {
  IP_THEFT: "IP Theft",
  HR: "HR",
  MALWARE: "Malware",
  EQUIPMENT_MISUSE: "Equipment Misuse",
  OTHER: "Other",
};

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

export const EVIDENCE_TYPE_LABELS: Record<EvidenceType, string> = {
  LAPTOP: "Laptop",
  DESKTOP: "Desktop",
  CONTAINER_SERVER_IMAGE: "Container / Server Image",
  OTHER: "Other",
};

export const CUSTODY_LABELS: Record<CustodyEventType, string> = {
  RECEIVED_FROM_SHIPPER: "Received from shipper",
  MOVE_INTAKE_TO_CABINET: "Moved intake → evidence cabinet",
  SHIPPED_OUT: "Shipped out / returned",
  OTHER: "Other movement",
};

export const ATTACHMENT_KIND_LABELS: Record<AttachmentKind, string> = {
  INTAKE: "Intake document",
  REPORT: "Report",
  ARTIFACT: "Artifact",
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
export const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours
export const MIN_PASSWORD_LENGTH = 12;
