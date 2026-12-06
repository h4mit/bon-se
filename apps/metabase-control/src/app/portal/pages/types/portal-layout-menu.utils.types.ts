export interface MenuRouteState {
   active: Set<string>;
   inactive: Set<string>;
}

export interface MenuCategory {
   isActive?: boolean;
   services?: { route?: string; isActive?: boolean }[];
}
