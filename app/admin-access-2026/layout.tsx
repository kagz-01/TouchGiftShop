import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Admin Sign In | TouchGift",
  manifest: "/manifest-admin.json",
  appleWebApp: {
    capable: true,
    title: "TG Admin",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#1A000A",
};

export default function AdminAccessLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
