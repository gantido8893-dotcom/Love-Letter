import type { Metadata } from "next";
import { AdminDashboard } from "@/components/AdminDashboard";

export const metadata: Metadata = {
  title: "Compose · A Little Envelope",
  description: "Choose flowers, a stamp, a letter and music, then share your envelope.",
};

export default function AdminPage() {
  return <AdminDashboard />;
}
