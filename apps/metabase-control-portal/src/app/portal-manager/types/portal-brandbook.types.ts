export interface BrandColor {
   token: string;
   shade: string;
}

export interface BrandColorGroup {
   key: string;
   main: string;
   colors: BrandColor[];
}
