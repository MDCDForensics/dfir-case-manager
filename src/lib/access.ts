import { Case, Role } from "@prisma/client";
import { SessionUser } from "./session";
import { LAB_ROLES } from "./constants";

export function isLabUser(user: SessionUser) {
  return LAB_ROLES.includes(user.role) || user.role === Role.SYSTEM_ADMIN;
}

export function canViewCase(user: SessionUser, c: Pick<Case, "createdById" | "assignedToId">) {
  if (user.role === Role.SYSTEM_ADMIN) return true;
  if (user.role === Role.SUBMITTER) return c.createdById === user.id;
  if (isLabUser(user)) return true;
  return false;
}

export function canEditLabCase(user: SessionUser) {
  return (
    user.role === Role.EXAMINER ||
    user.role === Role.INTAKE_ADMIN ||
    user.role === Role.SYSTEM_ADMIN
  );
}

export function canManageUsers(user: SessionUser) {
  return user.role === Role.SYSTEM_ADMIN;
}

export function canViewAnalytics(user: SessionUser) {
  return user.role === Role.ANALYTICS || user.role === Role.SYSTEM_ADMIN;
}

export function canPeerReview(user: SessionUser, assignedToId: string | null) {
  if (user.role !== Role.EXAMINER && user.role !== Role.SYSTEM_ADMIN) return false;
  if (!assignedToId) return false;
  // No self-review for examiners; system admin may override for bootstrap
  if (user.role === Role.EXAMINER && assignedToId === user.id) return false;
  return true;
}
