/** Who may see an item; every non-empty list must match. */
export interface AudienceRestricted {
   visibleRoles?: string[];
   visibleUsers?: string[];
   requiredPermissions?: string[];
}
