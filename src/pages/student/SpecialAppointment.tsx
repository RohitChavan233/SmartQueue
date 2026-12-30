import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { motion } from "framer-motion";

type FacultyOption = { id: string; name: string | null; department: string | null };
type AppointmentWithFaculty = Tables<"special_appointments"> & { faculty_name?: string };

export default function SpecialAppointment() {
  const { user } = useAuth();
  const [faculty, setFaculty] = useState<FacultyOption[]>([]);
  const [appointments, setAppointments] = useState<AppointmentWithFaculty[]>([]);
  const [form, setForm] = useState({ faculty_id: "", reason: "", description: "", preferred_date: "", preferred_time: "" });
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    if (!user) return;
    // Get faculty list from queues
    const { data: queues } = await supabase.from("queues").select("faculty_id");
    const facultyIds = [...new Set((queues || []).map((q) => q.faculty_id))];
    if (facultyIds.length > 0) {
      const { data: profiles } = await supabase.from("profiles").select("*").in("user_id", facultyIds);
      setFaculty((profiles || []).map((p) => ({ id: p.user_id, name: p.full_name, department: p.department })));
    }

    const { data: appts } = await supabase
      .from("special_appointments")
      .select("*")
      .eq("student_id", user.id)
      .order("created_at", { ascending: false });
    
    // Enrich with faculty names
    const apptFacultyIds = [...new Set((appts || []).map((a) => a.faculty_id))];
    const facMap: Record<string, string> = {};
    if (apptFacultyIds.length > 0) {
      const { data: fp } = await supabase.from("profiles").select("user_id, full_name").in("user_id", apptFacultyIds);
      fp?.forEach((p) => { facMap[p.user_id] = p.full_name || ""; });
    }
    setAppointments((appts || []).map((a) => ({ ...a, faculty_name: facMap[a.faculty_id] })));
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);
    const { error } = await supabase.from("special_appointments").insert({
      student_id: user.id,
      faculty_id: form.faculty_id,
      reason: form.reason,
      description: form.description,
      preferred_date: form.preferred_date || null,
      preferred_time: form.preferred_time ? form.preferred_time + ":00" : null,
    });
    if (error) toast.error(error.message);
    else { toast.success("Request submitted! 🎉"); setForm({ faculty_id: "", reason: "", description: "", preferred_date: "", preferred_time: "" }); fetchData(); }
    setSubmitting(false);
  };

  if (loading) return <div className="flex justify-center py-12"><div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Special Appointment</h1>
        <p className="text-muted-foreground">Request a special meeting with faculty</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl bg-card p-6 shadow-card">
          <h3 className="mb-4 text-lg font-semibold text-foreground">New Request</h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground">Faculty</label>
              <select
                value={form.faculty_id}
                onChange={(e) => setForm({ ...form, faculty_id: e.target.value })}
                className="w-full rounded-lg border border-input bg-card px-4 py-3 text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                required
              >
                <option value="">Select faculty</option>
                {faculty.map((f) => (
                  <option key={f.id} value={f.id}>{f.name} {f.department ? `(${f.department})` : ""}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground">Reason</label>
              <input
                type="text"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                className="w-full rounded-lg border border-input bg-card px-4 py-3 text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                placeholder="Brief reason for appointment"
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground">Description</label>
              <textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-lg border border-input bg-card px-4 py-3 text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                placeholder="Describe in detail what you need..."
                rows={3}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">Preferred Date</label>
                <input type="date" value={form.preferred_date} onChange={(e) => setForm({ ...form, preferred_date: e.target.value })}
                  className="w-full rounded-lg border border-input bg-card px-4 py-3 text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">Preferred Time</label>
                <input type="time" value={form.preferred_time} onChange={(e) => setForm({ ...form, preferred_time: e.target.value })}
                  className="w-full rounded-lg border border-input bg-card px-4 py-3 text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" />
              </div>
            </div>
            <button type="submit" disabled={submitting}
              className="w-full rounded-lg gradient-primary px-4 py-3 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50 transition-all">
              {submitting ? "Submitting..." : "Submit Request"}
            </button>
          </form>
        </div>

        <div className="rounded-xl bg-card p-6 shadow-card">
          <h3 className="mb-4 text-lg font-semibold text-foreground">My Requests</h3>
          {appointments.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No special appointment requests yet.</p>
          ) : (
            <div className="space-y-3">
              {appointments.map((a, i) => (
                <motion.div key={a.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.05 }}
                  className="rounded-lg bg-secondary/50 p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-medium text-foreground">{a.reason}</p>
                      <p className="text-sm text-muted-foreground mt-1">Faculty: {a.faculty_name}</p>
                      {a.preferred_date && <p className="text-sm text-muted-foreground">📅 {a.preferred_date} {a.preferred_time?.slice(0, 5)}</p>}
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      a.status === "approved" ? "bg-success/10 text-success" :
                      a.status === "rejected" ? "bg-destructive/10 text-destructive" :
                      "bg-warning/10 text-warning"
                    }`}>{a.status}</span>
                  </div>
                  {a.faculty_notes && <p className="mt-2 text-sm text-muted-foreground italic">Faculty note: {a.faculty_notes}</p>}
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
