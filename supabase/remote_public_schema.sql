


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE SCHEMA IF NOT EXISTS "public";


ALTER SCHEMA "public" OWNER TO "pg_database_owner";


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE OR REPLACE FUNCTION "public"."attendance_set_check_in_date"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
BEGIN
NEW.check_in_date := (NEW.checked_in_at AT TIME ZONE 'UTC')::date;
IF NEW.checked_out_at IS NOT NULL THEN
NEW.check_out_date := (NEW.checked_out_at AT TIME ZONE 'UTC')::date;
ELSE
NEW.check_out_date := NULL;
END IF;
RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."attendance_set_check_in_date"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_staff"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
SELECT EXISTS (
SELECT 1 FROM public.users u
WHERE u.id = auth.uid()
AND u.role IN ('owner', 'receptionist')
);
$$;


ALTER FUNCTION "public"."is_staff"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."member_progress_notes_set_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
BEGIN
NEW.updated_at := now();
RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."member_progress_notes_set_updated_at"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."attendance" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "member_id" "uuid" NOT NULL,
    "checked_in_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "check_in_date" "date" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "checked_out_at" timestamp with time zone,
    "check_out_date" "date"
);


ALTER TABLE "public"."attendance" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."expenses" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "title" "text" NOT NULL,
    "category" "text" NOT NULL,
    "amount" numeric(10,2) NOT NULL,
    "expense_date" "date" NOT NULL,
    "payment_method" "text" NOT NULL,
    "notes" "text",
    "status" "text" DEFAULT 'Paid'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "expenses_amount_check" CHECK (("amount" >= (0)::numeric)),
    CONSTRAINT "expenses_category_check" CHECK (("category" = ANY (ARRAY['Rent'::"text", 'Salary'::"text", 'Equipment'::"text", 'Electricity'::"text", 'Water'::"text", 'Internet'::"text", 'Maintenance'::"text", 'Miscellaneous'::"text"]))),
    CONSTRAINT "expenses_payment_method_check" CHECK (("payment_method" = ANY (ARRAY['Cash'::"text", 'UPI'::"text", 'Card'::"text", 'Bank Transfer'::"text"]))),
    CONSTRAINT "expenses_status_check" CHECK (("status" = ANY (ARRAY['Paid'::"text", 'Pending'::"text"])))
);


ALTER TABLE "public"."expenses" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."member_progress_notes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "member_id" "uuid" NOT NULL,
    "trainer_id" "uuid" NOT NULL,
    "progress_date" "date" NOT NULL,
    "note" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."member_progress_notes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."member_workout_assignments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "member_id" "uuid" NOT NULL,
    "workout_plan_id" "uuid" NOT NULL,
    "assigned_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."member_workout_assignments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."members" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "membership_plan" "text" NOT NULL,
    "joining_date" "date" NOT NULL,
    "expiry_date" "date" NOT NULL,
    "emergency_contact" "text",
    "address" "text",
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "full_name" "text",
    "phone" "text",
    "email" "text",
    "status" "text" DEFAULT 'active'::"text",
    "trainer_id" "uuid",
    CONSTRAINT "members_full_name_check" CHECK ((("length"(TRIM(BOTH FROM "full_name")) >= 2) AND ("full_name" ~ '^[a-zA-Z\s''.-]+$'::"text"))),
    CONSTRAINT "members_phone_check" CHECK (("phone" ~ '^[6-9][0-9]{9}$'::"text"))
);


ALTER TABLE "public"."members" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."membership_plans" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "plan_name" "text" NOT NULL,
    "duration" "text" NOT NULL,
    "duration_days" integer NOT NULL,
    "price" numeric(10,2) NOT NULL,
    "description" "text",
    "status" "text" DEFAULT 'Active'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "membership_plans_duration_check" CHECK (("duration" = ANY (ARRAY['Trial'::"text", 'Monthly'::"text", 'Quarterly'::"text", 'Half Yearly'::"text", 'Yearly'::"text"]))),
    CONSTRAINT "membership_plans_duration_days_check" CHECK (("duration_days" > 0)),
    CONSTRAINT "membership_plans_price_check" CHECK (("price" >= (0)::numeric)),
    CONSTRAINT "membership_plans_status_check" CHECK (("status" = ANY (ARRAY['Active'::"text", 'Inactive'::"text"])))
);


ALTER TABLE "public"."membership_plans" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."payments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "member_id" "uuid" NOT NULL,
    "amount" numeric(10,2) NOT NULL,
    "payment_date" "date" NOT NULL,
    "payment_method" "text" NOT NULL,
    "payment_status" "text" DEFAULT 'Paid'::"text" NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "payments_amount_check" CHECK (("amount" >= (0)::numeric)),
    CONSTRAINT "payments_payment_method_check" CHECK (("payment_method" = ANY (ARRAY['Cash'::"text", 'UPI'::"text", 'Card'::"text", 'Bank Transfer'::"text"]))),
    CONSTRAINT "payments_payment_status_check" CHECK (("payment_status" = ANY (ARRAY['Paid'::"text", 'Pending'::"text"])))
);


ALTER TABLE "public"."payments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."staff" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "full_name" "text" NOT NULL,
    "phone" "text" NOT NULL,
    "email" "text" NOT NULL,
    "gender" "text" NOT NULL,
    "date_of_birth" "date",
    "joining_date" "date" NOT NULL,
    "role" "text" DEFAULT 'Trainer'::"text" NOT NULL,
    "salary" numeric(10,2),
    "address" "text",
    "emergency_contact" "text",
    "status" "text" DEFAULT 'Active'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "staff_gender_check" CHECK (("gender" = ANY (ARRAY['Male'::"text", 'Female'::"text", 'Other'::"text", 'Prefer not to say'::"text"]))),
    CONSTRAINT "staff_role_check" CHECK (("role" = ANY (ARRAY['Trainer'::"text", 'Receptionist'::"text", 'Owner'::"text"]))),
    CONSTRAINT "staff_status_check" CHECK (("status" = ANY (ARRAY['Active'::"text", 'Inactive'::"text"])))
);


ALTER TABLE "public"."staff" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."users" (
    "id" "uuid" NOT NULL,
    "full_name" "text" NOT NULL,
    "email" "text" NOT NULL,
    "phone" "text",
    "role" "text" DEFAULT 'member'::"text" NOT NULL,
    "status" "text" DEFAULT 'active'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "users_role_check" CHECK (("role" = ANY (ARRAY['owner'::"text", 'receptionist'::"text", 'trainer'::"text", 'member'::"text"]))),
    CONSTRAINT "users_status_check" CHECK (("status" = ANY (ARRAY['active'::"text", 'inactive'::"text"])))
);


ALTER TABLE "public"."users" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."workout_plan_exercises" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workout_plan_id" "uuid" NOT NULL,
    "exercise_name" "text" NOT NULL,
    "sets" integer,
    "reps" "text",
    "duration" "text",
    "rest_time" "text",
    "notes" "text",
    "exercise_order" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."workout_plan_exercises" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."workout_plans" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "trainer_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."workout_plans" OWNER TO "postgres";


ALTER TABLE ONLY "public"."attendance"
    ADD CONSTRAINT "attendance_member_day_unique" UNIQUE ("member_id", "check_in_date");



ALTER TABLE ONLY "public"."attendance"
    ADD CONSTRAINT "attendance_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."expenses"
    ADD CONSTRAINT "expenses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."member_progress_notes"
    ADD CONSTRAINT "member_progress_notes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."member_workout_assignments"
    ADD CONSTRAINT "member_workout_assignments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."members"
    ADD CONSTRAINT "members_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."membership_plans"
    ADD CONSTRAINT "membership_plans_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."payments"
    ADD CONSTRAINT "payments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."staff"
    ADD CONSTRAINT "staff_email_key" UNIQUE ("email");



ALTER TABLE ONLY "public"."staff"
    ADD CONSTRAINT "staff_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."users"
    ADD CONSTRAINT "users_email_key" UNIQUE ("email");



ALTER TABLE ONLY "public"."users"
    ADD CONSTRAINT "users_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."workout_plan_exercises"
    ADD CONSTRAINT "workout_plan_exercises_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."workout_plans"
    ADD CONSTRAINT "workout_plans_pkey" PRIMARY KEY ("id");



CREATE INDEX "attendance_checked_in_at_idx" ON "public"."attendance" USING "btree" ("checked_in_at");



CREATE INDEX "attendance_checked_out_at_idx" ON "public"."attendance" USING "btree" ("checked_out_at");



CREATE INDEX "idx_members_user_id" ON "public"."members" USING "btree" ("user_id");



CREATE INDEX "idx_workout_plan_exercises_plan_id" ON "public"."workout_plan_exercises" USING "btree" ("workout_plan_id");



CREATE INDEX "member_progress_notes_member_id_idx" ON "public"."member_progress_notes" USING "btree" ("member_id");



CREATE INDEX "member_progress_notes_progress_date_idx" ON "public"."member_progress_notes" USING "btree" ("progress_date" DESC);



CREATE INDEX "member_progress_notes_trainer_id_idx" ON "public"."member_progress_notes" USING "btree" ("trainer_id");



CREATE UNIQUE INDEX "members_email_unique_idx" ON "public"."members" USING "btree" ("lower"(TRIM(BOTH FROM "email"))) WHERE (("email" IS NOT NULL) AND (TRIM(BOTH FROM "email") <> ''::"text"));



CREATE UNIQUE INDEX "members_phone_unique_idx" ON "public"."members" USING "btree" ("phone") WHERE (("phone" IS NOT NULL) AND (TRIM(BOTH FROM "phone") <> ''::"text"));



CREATE OR REPLACE TRIGGER "attendance_before_insert_update" BEFORE INSERT OR UPDATE ON "public"."attendance" FOR EACH ROW EXECUTE FUNCTION "public"."attendance_set_check_in_date"();



CREATE OR REPLACE TRIGGER "member_progress_notes_before_update" BEFORE UPDATE ON "public"."member_progress_notes" FOR EACH ROW EXECUTE FUNCTION "public"."member_progress_notes_set_updated_at"();



ALTER TABLE ONLY "public"."attendance"
    ADD CONSTRAINT "attendance_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."member_progress_notes"
    ADD CONSTRAINT "member_progress_notes_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."member_progress_notes"
    ADD CONSTRAINT "member_progress_notes_trainer_id_fkey" FOREIGN KEY ("trainer_id") REFERENCES "public"."staff"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."member_workout_assignments"
    ADD CONSTRAINT "member_workout_assignments_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."member_workout_assignments"
    ADD CONSTRAINT "member_workout_assignments_workout_plan_id_fkey" FOREIGN KEY ("workout_plan_id") REFERENCES "public"."workout_plans"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."members"
    ADD CONSTRAINT "members_trainer_id_fkey" FOREIGN KEY ("trainer_id") REFERENCES "public"."staff"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."members"
    ADD CONSTRAINT "members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."payments"
    ADD CONSTRAINT "payments_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."users"
    ADD CONSTRAINT "users_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."workout_plan_exercises"
    ADD CONSTRAINT "workout_plan_exercises_workout_plan_id_fkey" FOREIGN KEY ("workout_plan_id") REFERENCES "public"."workout_plans"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."workout_plans"
    ADD CONSTRAINT "workout_plans_trainer_id_fkey" FOREIGN KEY ("trainer_id") REFERENCES "public"."staff"("id") ON DELETE CASCADE;



CREATE POLICY "allow_anon_select_expenses" ON "public"."expenses" FOR SELECT TO "anon" USING (true);



CREATE POLICY "allow_anon_select_membership_plans" ON "public"."membership_plans" FOR SELECT TO "anon" USING (true);



CREATE POLICY "allow_anon_select_payments" ON "public"."payments" FOR SELECT TO "anon" USING (true);



CREATE POLICY "allow_anon_select_staff" ON "public"."staff" FOR SELECT TO "anon" USING (true);



CREATE POLICY "allow_authenticated_select_expenses" ON "public"."expenses" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "allow_authenticated_select_membership_plans" ON "public"."membership_plans" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "allow_authenticated_select_payments" ON "public"."payments" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "allow_authenticated_select_staff" ON "public"."staff" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."attendance" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "delete_attendance" ON "public"."attendance" FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = ANY (ARRAY['owner'::"text", 'receptionist'::"text"]))))));



CREATE POLICY "delete_expenses" ON "public"."expenses" FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = 'owner'::"text")))));



CREATE POLICY "delete_member_progress_notes" ON "public"."member_progress_notes" FOR DELETE TO "authenticated" USING (("public"."is_staff"() OR (("trainer_id" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."members" "m"
  WHERE (("m"."id" = "member_progress_notes"."member_id") AND ("m"."trainer_id" = "auth"."uid"())))))));



CREATE POLICY "delete_member_workout_assignments" ON "public"."member_workout_assignments" FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."members" "m"
  WHERE (("m"."id" = "member_workout_assignments"."member_id") AND ("m"."trainer_id" = "auth"."uid"())))));



CREATE POLICY "delete_members" ON "public"."members" FOR DELETE TO "authenticated" USING ("public"."is_staff"());



CREATE POLICY "delete_membership_plans" ON "public"."membership_plans" FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = 'owner'::"text")))));



CREATE POLICY "delete_own_profile" ON "public"."users" FOR DELETE TO "authenticated" USING (("auth"."uid"() = "id"));



CREATE POLICY "delete_own_workout_plan_exercises" ON "public"."workout_plan_exercises" FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."workout_plans" "wp"
  WHERE (("wp"."id" = "workout_plan_exercises"."workout_plan_id") AND ("wp"."trainer_id" = "auth"."uid"())))));



CREATE POLICY "delete_own_workout_plans" ON "public"."workout_plans" FOR DELETE TO "authenticated" USING (("trainer_id" = "auth"."uid"()));



CREATE POLICY "delete_payments" ON "public"."payments" FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = ANY (ARRAY['owner'::"text", 'receptionist'::"text"]))))));



CREATE POLICY "delete_staff" ON "public"."staff" FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = 'owner'::"text")))));



ALTER TABLE "public"."expenses" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "insert_attendance" ON "public"."attendance" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = ANY (ARRAY['owner'::"text", 'receptionist'::"text"]))))));



CREATE POLICY "insert_expenses" ON "public"."expenses" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = 'owner'::"text")))));



CREATE POLICY "insert_member_progress_notes" ON "public"."member_progress_notes" FOR INSERT TO "authenticated" WITH CHECK (("public"."is_staff"() OR (("trainer_id" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."members" "m"
  WHERE (("m"."id" = "member_progress_notes"."member_id") AND ("m"."trainer_id" = "auth"."uid"())))))));



CREATE POLICY "insert_member_workout_assignments" ON "public"."member_workout_assignments" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."members" "m"
  WHERE (("m"."id" = "member_workout_assignments"."member_id") AND ("m"."trainer_id" = "auth"."uid"())))));



CREATE POLICY "insert_members" ON "public"."members" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_staff"());



CREATE POLICY "insert_membership_plans" ON "public"."membership_plans" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = 'owner'::"text")))));



CREATE POLICY "insert_own_profile" ON "public"."users" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "id"));



CREATE POLICY "insert_own_workout_plan_exercises" ON "public"."workout_plan_exercises" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."workout_plans" "wp"
  WHERE (("wp"."id" = "workout_plan_exercises"."workout_plan_id") AND ("wp"."trainer_id" = "auth"."uid"())))));



CREATE POLICY "insert_own_workout_plans" ON "public"."workout_plans" FOR INSERT TO "authenticated" WITH CHECK (("trainer_id" = "auth"."uid"()));



CREATE POLICY "insert_payments" ON "public"."payments" FOR INSERT TO "authenticated" WITH CHECK (((EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = ANY (ARRAY['owner'::"text", 'receptionist'::"text"]))))) OR (EXISTS ( SELECT 1
   FROM "public"."members" "m"
  WHERE (("m"."id" = "payments"."member_id") AND ("m"."user_id" = "auth"."uid"()))))));



CREATE POLICY "insert_staff" ON "public"."staff" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = 'owner'::"text")))));



ALTER TABLE "public"."member_progress_notes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."member_workout_assignments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."members" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."membership_plans" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."payments" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "select_assigned_workout_plan_exercises" ON "public"."workout_plan_exercises" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."member_workout_assignments" "a"
     JOIN "public"."members" "m" ON (("m"."id" = "a"."member_id")))
  WHERE (("a"."workout_plan_id" = "workout_plan_exercises"."workout_plan_id") AND ("m"."user_id" = "auth"."uid"())))));



CREATE POLICY "select_assigned_workout_plans" ON "public"."workout_plans" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."member_workout_assignments" "a"
     JOIN "public"."members" "m" ON (("m"."id" = "a"."member_id")))
  WHERE (("a"."workout_plan_id" = "workout_plans"."id") AND ("m"."user_id" = "auth"."uid"())))));



CREATE POLICY "select_attendance" ON "public"."attendance" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "select_member_progress_notes" ON "public"."member_progress_notes" FOR SELECT TO "authenticated" USING (("public"."is_staff"() OR (("trainer_id" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."members" "m"
  WHERE (("m"."id" = "member_progress_notes"."member_id") AND ("m"."trainer_id" = "auth"."uid"())))))));



CREATE POLICY "select_member_workout_assignments" ON "public"."member_workout_assignments" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."members" "m"
  WHERE (("m"."id" = "member_workout_assignments"."member_id") AND (("m"."user_id" = "auth"."uid"()) OR ("m"."trainer_id" = "auth"."uid"()))))));



CREATE POLICY "select_members" ON "public"."members" FOR SELECT TO "authenticated" USING (("public"."is_staff"() OR ("user_id" = "auth"."uid"()) OR ("trainer_id" = "auth"."uid"())));



CREATE POLICY "select_own_profile" ON "public"."users" FOR SELECT TO "authenticated" USING ((("auth"."uid"() = "id") OR "public"."is_staff"()));



CREATE POLICY "select_own_workout_plan_exercises" ON "public"."workout_plan_exercises" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."workout_plans" "wp"
  WHERE (("wp"."id" = "workout_plan_exercises"."workout_plan_id") AND ("wp"."trainer_id" = "auth"."uid"())))));



CREATE POLICY "select_own_workout_plans" ON "public"."workout_plans" FOR SELECT TO "authenticated" USING (("trainer_id" = "auth"."uid"()));



ALTER TABLE "public"."staff" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "update_attendance" ON "public"."attendance" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = ANY (ARRAY['owner'::"text", 'receptionist'::"text"])))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = ANY (ARRAY['owner'::"text", 'receptionist'::"text"]))))));



CREATE POLICY "update_expenses" ON "public"."expenses" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = 'owner'::"text"))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = 'owner'::"text")))));



CREATE POLICY "update_member_progress_notes" ON "public"."member_progress_notes" FOR UPDATE TO "authenticated" USING (("public"."is_staff"() OR (("trainer_id" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."members" "m"
  WHERE (("m"."id" = "member_progress_notes"."member_id") AND ("m"."trainer_id" = "auth"."uid"()))))))) WITH CHECK (("public"."is_staff"() OR (("trainer_id" = "auth"."uid"()) AND (EXISTS ( SELECT 1
   FROM "public"."members" "m"
  WHERE (("m"."id" = "member_progress_notes"."member_id") AND ("m"."trainer_id" = "auth"."uid"())))))));



CREATE POLICY "update_member_workout_assignments" ON "public"."member_workout_assignments" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."members" "m"
  WHERE (("m"."id" = "member_workout_assignments"."member_id") AND ("m"."trainer_id" = "auth"."uid"()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."members" "m"
  WHERE (("m"."id" = "member_workout_assignments"."member_id") AND ("m"."trainer_id" = "auth"."uid"())))));



CREATE POLICY "update_members" ON "public"."members" FOR UPDATE TO "authenticated" USING ("public"."is_staff"()) WITH CHECK ("public"."is_staff"());



CREATE POLICY "update_membership_plans" ON "public"."membership_plans" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = 'owner'::"text"))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = 'owner'::"text")))));



CREATE POLICY "update_own_profile" ON "public"."users" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "id")) WITH CHECK (("auth"."uid"() = "id"));



CREATE POLICY "update_own_workout_plan_exercises" ON "public"."workout_plan_exercises" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."workout_plans" "wp"
  WHERE (("wp"."id" = "workout_plan_exercises"."workout_plan_id") AND ("wp"."trainer_id" = "auth"."uid"()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."workout_plans" "wp"
  WHERE (("wp"."id" = "workout_plan_exercises"."workout_plan_id") AND ("wp"."trainer_id" = "auth"."uid"())))));



CREATE POLICY "update_own_workout_plans" ON "public"."workout_plans" FOR UPDATE TO "authenticated" USING (("trainer_id" = "auth"."uid"())) WITH CHECK (("trainer_id" = "auth"."uid"()));



CREATE POLICY "update_payments" ON "public"."payments" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = ANY (ARRAY['owner'::"text", 'receptionist'::"text"])))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = ANY (ARRAY['owner'::"text", 'receptionist'::"text"]))))));



CREATE POLICY "update_staff" ON "public"."staff" FOR UPDATE TO "authenticated" USING ((("id" = "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = 'owner'::"text")))))) WITH CHECK ((("id" = "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."users"
  WHERE (("users"."id" = "auth"."uid"()) AND ("users"."role" = 'owner'::"text"))))));



ALTER TABLE "public"."users" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."workout_plan_exercises" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."workout_plans" ENABLE ROW LEVEL SECURITY;


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



REVOKE ALL ON FUNCTION "public"."is_staff"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."is_staff"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_staff"() TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."attendance" TO "anon";
GRANT ALL ON TABLE "public"."attendance" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."attendance" TO "service_role";



GRANT ALL ON TABLE "public"."expenses" TO "anon";
GRANT ALL ON TABLE "public"."expenses" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."expenses" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."member_progress_notes" TO "anon";
GRANT ALL ON TABLE "public"."member_progress_notes" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."member_progress_notes" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."member_workout_assignments" TO "anon";
GRANT ALL ON TABLE "public"."member_workout_assignments" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."member_workout_assignments" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."members" TO "anon";
GRANT ALL ON TABLE "public"."members" TO "authenticated";
GRANT ALL ON TABLE "public"."members" TO "service_role";



GRANT ALL ON TABLE "public"."membership_plans" TO "anon";
GRANT ALL ON TABLE "public"."membership_plans" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."membership_plans" TO "service_role";



GRANT ALL ON TABLE "public"."payments" TO "anon";
GRANT ALL ON TABLE "public"."payments" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."payments" TO "service_role";



GRANT ALL ON TABLE "public"."staff" TO "anon";
GRANT ALL ON TABLE "public"."staff" TO "authenticated";
GRANT ALL ON TABLE "public"."staff" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."users" TO "anon";
GRANT ALL ON TABLE "public"."users" TO "authenticated";
GRANT ALL ON TABLE "public"."users" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."workout_plan_exercises" TO "anon";
GRANT ALL ON TABLE "public"."workout_plan_exercises" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."workout_plan_exercises" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."workout_plans" TO "anon";
GRANT ALL ON TABLE "public"."workout_plans" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."workout_plans" TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "service_role";







