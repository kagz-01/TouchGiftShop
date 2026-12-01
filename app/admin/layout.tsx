import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: {
    default: "TouchGift Desk",
    template: "%s | TouchGift Desk",
  },
  manifest: "/manifest-admin.json",
  icons: {
    icon: "/logo/admin-icon-192.png",
    apple: "/logo/admin-icon-192.png",
  },
  appleWebApp: {
    capable: true,
    title: "TouchGift Desk",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#1A000A",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
