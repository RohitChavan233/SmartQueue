import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Users, ClipboardList, MessageSquareWarning, BarChart3 } from "lucide-react";
import { motion } from "framer-motion";

export default function AdminDashboard() {
  const [stats, setStats] = useState({ faculty: 0, queues: 0, complaints: 0, bookings: 0 });

  useEffect(() => {
    const fetchStats = async () => {
      const [{ count: qCount }, { count: cCount }, { count: bCount }, { count: fCount }] = await Promise.all([
        supabase.from("queues").select("*", { count: "exact", head: true }),
        supabase.from("complaints").select("*", { count: "exact", head: true }),
        supabase.from("bookings").select("*", { count: "exact", head: true }),
        supabase.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "admin_faculty"),
      ]);
      setStats({ faculty: fCount || 0, queues: qCount || 0, complaints: cCount || 0, bookings: bCount || 0 });
    };
    fetchStats();
  }, []);

  const cards = [
    { label: "Total Faculty", value: stats.faculty, icon: <Users className="h-6 w-6" />, color: "text-success", bg: "bg-success/10" },
    { label: "Total Queues", value: stats.queues, icon: <ClipboardList className="h-6 w-6" />, color: "text-primary", bg: "bg-primary/10" },
    { label: "Complaints", value: stats.complaints, icon: <MessageSquareWarning className="h-6 w-6" />, color: "text-destructive", bg: "bg-destructive/10" },
    { label: "Total Bookings", value: stats.bookings, icon: <BarChart3 className="h-6 w-6" />, color: "text-info", bg: "bg-info/10" },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-foreground">Super Admin Dashboard</h1>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c, i) => (
          <motion.div key={c.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
            className="rounded-xl bg-card p-5 shadow-card">
            <div className="flex items-center justify-between">
              <div><p className="text-sm text-muted-foreground">{c.label}</p><p className="mt-1 text-3xl font-bold text-foreground">{c.value}</p></div>
              <div className={`rounded-xl p-3 ${c.bg} ${c.color}`}>{c.icon}</div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
