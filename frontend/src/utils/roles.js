/** Workspace role checks for showing actions. The API enforces the same rules. */
export function isWorkspaceAdmin(user) {
  return ['owner', 'admin'].includes(user?.membershipRole);
}

export function isWorkspaceStaff(user) {
  return ['owner', 'admin', 'staff'].includes(user?.membershipRole);
}
