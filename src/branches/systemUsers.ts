import type { SystemUser } from "../users/api";

export type RoleFilter = "all" | "admin" | "staff";
export type SystemUserFilter = { branch: string | null; role: RoleFilter };

export const visibleUsers = (
  users: SystemUser[],
  branches: { branch_id: string }[]
) =>
  users.filter(
    (u) => u.is_owner || branches.some((b) => b.branch_id === u.branch_id)
  );

export function splitSystemUsers(
  users: SystemUser[],
  nameOf: (branchId: string) => string,
  filter: SystemUserFilter
): { owners: SystemUser[]; members: SystemUser[] } {
  const byEmail = (a: SystemUser, b: SystemUser) =>
    a.email.localeCompare(b.email);
  const owners = users.filter((x) => x.is_owner).sort(byEmail);
  const members = users
    .filter(
      (x) =>
        !x.is_owner &&
        (filter.branch === null || x.branch_id === filter.branch) &&
        (filter.role === "all" || x.is_admin === (filter.role === "admin"))
    )
    .sort(
      (a, b) =>
        nameOf(a.branch_id).localeCompare(nameOf(b.branch_id)) || byEmail(a, b)
    );
  return { owners, members };
}
