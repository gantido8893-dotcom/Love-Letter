import type { Metadata } from "next";
import { AdminDashboard } from "@/components/AdminDashboard";

export const metadata: Metadata = {
  title: "Compose · Keepsake",
  description: "Craft a Keepsake envelope with ASCII blooms, Polaroid snapshots, a foldable letter, and music.",
};

export default function AdminPage() {
  return <AdminDashboard />;
}
