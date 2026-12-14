import AdminRoot from "@/components/admin/AdminRoot";

export const metadata = {
  title: "Admin | RoadsRide",
  robots: { index: false, follow: false },
};

// One page for every /admin/... URL; the admin panel handles its own sections on the client.
export default function AdminPage() {
  return <AdminRoot />;
}
