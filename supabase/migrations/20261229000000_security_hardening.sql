-- Security hardening migration: tighten RLS policies and add integrity constraints

-- 1. Prevent duplicate feedback per booking and ensure feedback is only for completed bookings owned by the student
ALTER TABLE public.feedback_ratings
  ADD CONSTRAINT feedback_ratings_booking_id_unique UNIQUE (booking_id);

DROP POLICY IF EXISTS "Students can create feedback" ON public.feedback_ratings;
CREATE POLICY "Students can create feedback" ON public.feedback_ratings
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = student_id
    AND EXISTS (
      SELECT 1 FROM public.bookings b
      JOIN public.queues q ON q.id = b.queue_id
      WHERE b.id = booking_id
        AND b.student_id = auth.uid()
        AND b.status = 'completed'
        AND q.faculty_id = faculty_id
    )
  );

-- 2. Restrict student booking creation to 'waiting' status on active queues
DROP POLICY IF EXISTS "Students can create bookings" ON public.bookings;
CREATE POLICY "Students can create bookings" ON public.bookings
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = student_id
    AND status = 'waiting'
    AND EXISTS (
      SELECT 1 FROM public.queues q
      WHERE q.id = queue_id AND q.status = 'active'
    )
  );

-- 3. Restrict student booking updates: students can only cancel a waiting booking or rejoin a no_show booking as waiting
DROP POLICY IF EXISTS "Students can update own bookings" ON public.bookings;
CREATE POLICY "Students can update own bookings" ON public.bookings
  FOR UPDATE TO authenticated
  USING (auth.uid() = student_id AND status IN ('waiting', 'no_show'))
  WITH CHECK (auth.uid() = student_id AND status IN ('cancelled', 'waiting'));
