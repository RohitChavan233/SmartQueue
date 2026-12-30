import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

import type { Tables } from "@/integrations/supabase/types";

type ProfileRow = Tables<"profiles">;

export default function StudentProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Partial<ProfileRow>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle()
      .then(({ data, error }) => {
        if (error) toast.error("Failed to load profile");
        setProfile(data || { user_id: user.id, email: user.email || "" });
        setLoading(false);
      });
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from("profiles").upsert({
      user_id: user.id,
      email: profile.email || user.email || null,
      full_name: profile.full_name || null,
      course: profile.course || null,
      year: profile.year || null,
      department: profile.department || null,
      roll_no: profile.roll_no || null,
      contact: profile.contact || null,
    }, { onConflict: "user_id" });
    if (error) toast.error(error.message);
    else toast.success("Profile updated! ✅");
    setSaving(false);
  };

  if (loading) return <div className="flex justify-center py-12"><div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" /></div>;

  const fields = [
    { label: "Full Name", key: "full_name", type: "text" },
    { label: "Email", key: "email", type: "email", disabled: true },
    { label: "Course", key: "course", type: "text" },
    { label: "Year", key: "year", type: "text" },
    { label: "Department", key: "department", type: "text" },
    { label: "Roll No", key: "roll_no", type: "text" },
    { label: "Contact", key: "contact", type: "tel" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Profile & Settings</h1>
        <p className="text-muted-foreground">Manage your student profile</p>
      </div>
      <form onSubmit={handleSave} className="max-w-lg rounded-xl bg-card p-6 shadow-card space-y-4">
        {fields.map((f) => (
          <div key={f.key}>
            <label className="mb-1.5 block text-sm font-medium text-foreground">{f.label}</label>
            <input
              type={f.type}
              value={profile?.[f.key] || ""}
              onChange={(e) => setProfile({ ...profile, [f.key]: e.target.value })}
              disabled={f.disabled}
              className="w-full rounded-lg border border-input bg-card px-4 py-3 text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-50 transition-all"
            />
          </div>
        ))}
        <button type="submit" disabled={saving}
          className="w-full rounded-lg gradient-primary px-4 py-3 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50">
          {saving ? "Saving..." : "Save Profile"}
        </button>
      </form>
    </div>
  );
}
