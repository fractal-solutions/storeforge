export interface StoreConfig {
  storeName: string;
  storeDescription: string;
  storeLogo: string;
  currency: string;
  contactEmail: string;
  storeSlug: string;
  announcementBar: string;
}

export interface StoreTheme {
  primaryColor: string;
  secondaryColor: string;
  bgColor: string;
  textColor: string;
  fontFamily: string;
  gridColumns: number;
  heroImage: string;
  heroHeadline: string;
  heroCTA: string;
}

export const defaultConfig: StoreConfig = {
  storeName: "My Store",
  storeDescription: "A beautiful online store built with StoreForge.",
  storeLogo: "",
  currency: "USD",
  contactEmail: "",
  storeSlug: "my-store",
  announcementBar: "",
};

export const defaultTheme: StoreTheme = {
  primaryColor: "#6366f1",
  secondaryColor: "#ec4899",
  bgColor: "#ffffff",
  textColor: "#1a1a2e",
  fontFamily: "IBM Plex Sans",
  gridColumns: 3,
  heroImage: "",
  heroHeadline: "Discover Something Amazing",
  heroCTA: "Shop Now",
};
