import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { CalendarClock, MapPin, Clock, ShieldAlert } from "lucide-react";

type QueueRow = Tables<"queues">;
type ProfileRow = Tables<"profiles">;
type AnnouncementRow = Tables<"announcements">;
type QueueWithFaculty = QueueRow & { faculty_profile?: ProfileRow };

const PRIORITY_OPTIONS = [
  { value: "normal", label: "Normal", color: "bg-secondary text-foreground" },
  { value: "urgent", label: "Urgent", color: "bg-warning/10 text-warning" },
  { value: "disabled", label: "Disabled Student", color: "bg-info/10 text-info" },
];

function generateToken(queueTitle: string, position: number): string {
  const prefix = queueTitle.replace(/[^A-Z]/gi, "").slice(0, 2).toUpperCase() || "TK";
  return `${prefix}${position.toString().padStart(2, "0")}`;
}

export default function BookQueue() {
  const { user } = useAuth();
  const [queues, setQueues] = useState<QueueWithFaculty[]>([]);
  const [selectedQueue, setSelectedQueue] = useState<QueueWithFaculty | null>(null);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [priority, setPriority] = useState("normal");
  const [booking, setBooking] = useState(false);
  const [loading, setLoading] = useState(true);
  const [slotCounts, setSlotCounts] = useState<Record<string, number>>({});

  useEffect(() => { fetchQueues(); }, []);

  const fetchQueues = async () => {
    const today = format(new Date(), "yyyy-MM-dd");
    const { data, error } = await supabase.from("queues").select("*").eq("status", "active").gte("date", today).order("date");
    if (error) {
      toast.error("Failed to load queues");
      setLoading(false);
      return;
    }
    const facultyIds = [...new Set((data || []).map(q => q.faculty_id))];
    const profilesMap: Record<string, ProfileRow> = {};
    if (facultyIds.length > 0) {
      const { data: profiles } = await supabase.from("profiles").select("*").in("user_id", facultyIds);
      profiles?.forEach(p => { profilesMap[p.user_id] = p; });
    }
    setQueues((data || []).map(q => ({ ...q, faculty_profile: profilesMap[q.faculty_id] })));
    setLoading(false);
  };

  const generateSlots = (queue: QueueRow) => {
    const slots: string[] = [];
    const [startH, startM] = queue.start_time.split(":").map(Number);
    const [endH, endM] = queue.end_time.split(":").map(Number);
    const startMin = startH * 60 + startM;
    const endMin = endH * 60 + endM;
    const now = new Date();
    const todayStr = format(now, "yyyy-MM-dd");
    const currentMin = now.getHours() * 60 + now.getMinutes();

    for (let t = startMin; t + queue.slot_duration_minutes <= endMin; t += queue.slot_duration_minutes) {
      if (queue.date === todayStr && t + queue.slot_duration_minutes <= currentMin) {
        continue;
      }
      slots.push(`${Math.floor(t / 60).toString().padStart(2, "0")}:${(t % 60).toString().padStart(2, "0")}:00`);
    }
    return slots;
  };

  const fetchSlotCounts = async (queue: QueueRow) => {
    const slots = generateSlots(queue);
    const { data } = await supabase.from("bookings").select("slot_time").eq("queue_id", queue.id).eq("slot_date", queue.date).neq("status", "cancelled");
    const counts: Record<string, number> = {};
    slots.forEach(s => { counts[s] = 0; });
    data?.forEach(b => { if (counts[b.slot_time] !== undefined) counts[b.slot_time]++; });
    setSlotCounts(counts);
  };

  const selectQueue = (q: QueueWithFaculty) => {
    setSelectedQueue(q);
    setSelectedSlot("");
    setPriority("normal");
    fetchSlotCounts(q);
  };

  const handleBook = async () => {
    if (!user || !selectedQueue || !selectedSlot) return;
    setBooking(true);
    try {
      // Check if student already has an active booking in this slot
      const { data: existing } = await supabase
        .from("bookings")
        .select("id")
        .eq("queue_id", selectedQueue.id)
        .eq("student_id", user.id)
        .eq("slot_date", selectedQueue.date)
        .eq("slot_time", selectedSlot)
        .in("status", ["waiting", "in_progress"])
        .maybeSingle();

      if (existing) {
        toast.error("You already have an active booking for this slot.");
        return;
      }

      const { count } = await supabase
        .from("bookings")
        .select("*", { count: "exact", head: true })
        .eq("queue_id", selectedQueue.id)
        .eq("slot_date", selectedQueue.date)
        .eq("slot_time", selectedSlot)
        .neq("status", "cancelled");

      const currentCount = count || 0;
      if (currentCount >= selectedQueue.max_students_per_slot) {
        toast.error("This time slot is now full. Please pick another slot.");
        await fetchSlotCounts(selectedQueue);
        return;
      }

      const position = currentCount + 1;
      const token = generateToken(selectedQueue.title, position);

      const { error } = await supabase.from("bookings").insert({
        queue_id: selectedQueue.id,
        student_id: user.id,
        slot_time: selectedSlot,
        slot_date: selectedQueue.date,
        position,
        priority_category: priority,
        token_number: token,
      });

      if (error) {
        toast.error("Booking failed: " + error.message);
      } else {
        toast.success(`Booked! Your token: ${token} 🎟️`);

        const { error: notifError } = await supabase.from("notifications").insert({
          user_id: user.id,
          title: "Booking Confirmed",
          message: `Token ${token} — Position #${position} for ${selectedQueue.title}`,
          type: "success",
        });
        if (notifError) {
          console.warn("Notification insert failed:", notifError.message);
        }

        setSelectedQueue(null);
        setSelectedSlot("");
        setPriority("normal");
      }
    } finally {
      setBooking(false);
    }
  };

  if (loading) return <div className="flex justify-center py-12"><div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" /></div>;

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold text-foreground">Book a Queue Slot</h1><p className="text-muted-foreground">Select a queue, pick your time slot, and get your token</p></div>

      {/* Active announcements banner */}
      <AnnouncementsBanner />

      {!selectedQueue ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {queues.length === 0 && <p className="col-span-full text-center text-muted-foreground py-12">No active queues available right now.</p>}
          {queues.map((queue, i) => (
            <motion.button key={queue.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              onClick={() => selectQueue(queue)} className="rounded-xl bg-card p-5 text-left shadow-card transition-all hover:shadow-elevated">
              <h3 className="text-lg font-semibold text-foreground">{queue.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{queue.description}</p>
              <div className="mt-3 space-y-1.5">
                <div className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarClock className="h-4 w-4" />{queue.date}</div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground"><Clock className="h-4 w-4" />{queue.start_time.slice(0, 5)} - {queue.end_time.slice(0, 5)}</div>
                {queue.location && <div className="flex items-center gap-2 text-sm text-muted-foreground"><MapPin className="h-4 w-4" />{queue.location}</div>}
              </div>
              <div className="mt-3"><span className="text-sm font-medium text-primary">Faculty: {queue.faculty_profile?.full_name || "N/A"}</span></div>
            </motion.button>
          ))}
        </div>
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-lg">
          <button onClick={() => { setSelectedQueue(null); setSelectedSlot(""); }} className="mb-4 text-sm text-primary hover:underline">← Back to queues</button>
          <div className="rounded-xl bg-card p-6 shadow-card">
            <h3 className="text-xl font-bold text-foreground">{selectedQueue.title}</h3>
            <p className="mt-1 text-muted-foreground">{selectedQueue.description}</p>
            <p className="mt-2 text-sm text-muted-foreground">📅 {selectedQueue.date}</p>

            {/* Priority selection */}
            <div className="mt-5">
              <h4 className="mb-2 font-semibold text-foreground flex items-center gap-2"><ShieldAlert className="h-4 w-4" /> Priority Category:</h4>
              <div className="flex flex-wrap gap-2">
                {PRIORITY_OPTIONS.map(p => (
                  <button key={p.value} onClick={() => setPriority(p.value)}
                    className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-all ${priority === p.value ? `${p.color} border-current` : "border-border text-muted-foreground hover:border-primary/50"}`}>
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <h4 className="mt-5 mb-3 font-semibold text-foreground">Pick a time slot:</h4>
            <div className="grid grid-cols-3 gap-2">
              {generateSlots(selectedQueue).map(slot => {
                const count = slotCounts[slot] || 0;
                const full = count >= selectedQueue.max_students_per_slot;
                return (
                  <button key={slot} onClick={() => !full && setSelectedSlot(slot)} disabled={full}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium transition-all ${full ? "border-border bg-muted text-muted-foreground cursor-not-allowed" : selectedSlot === slot ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground hover:border-primary/50"}`}>
                    {slot.slice(0, 5)}
                    <span className="block text-xs text-muted-foreground">{count}/{selectedQueue.max_students_per_slot}</span>
                  </button>
                );
              })}
            </div>

            {selectedSlot && (
              <button onClick={handleBook} disabled={booking}
                className="mt-6 w-full rounded-lg gradient-primary px-4 py-3 font-semibold text-primary-foreground transition-all hover:opacity-90 disabled:opacity-50">
                {booking ? "Booking..." : `Book at ${selectedSlot.slice(0, 5)}`}
              </button>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}

function AnnouncementsBanner() {
  const [announcements, setAnnouncements] = useState<AnnouncementRow[]>([]);
  useEffect(() => {
    supabase.from("announcements").select("*").eq("active", true).order("created_at", { ascending: false }).limit(3)
      .then(({ data }) => setAnnouncements(data || []));
  }, []);
  if (announcements.length === 0) return null;
  return (
    <div className="space-y-2">
      {announcements.map(a => (
        <div key={a.id} className="rounded-lg border border-warning/30 bg-warning/5 p-3 flex items-start gap-2">
          <span className="text-lg">📢</span>
          <div><p className="font-medium text-foreground text-sm">{a.title}</p><p className="text-xs text-muted-foreground">{a.message}</p></div>
        </div>
      ))}
    </div>
  );
}
