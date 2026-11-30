import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";

const { Client } = pg;
const PG_PORT = 54341;
const DB_NAME = "sienvi_feedback_test";

const BOOTSTRAP_SQL = `
  CREATE EXTENSION IF NOT EXISTS "pgcrypto";
  DO $$
  BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  END $$;

  CREATE SCHEMA IF NOT EXISTS auth;
  CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
    SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
  $$;

  CREATE TABLE IF NOT EXISTS public.user_roles (
    user_id uuid NOT NULL,
    role text NOT NULL
  );

  CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role text) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
  $$;

  CREATE TABLE IF NOT EXISTS public.client_profiles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid,
    email text NOT NULL,
    first_name text,
    last_name text,
    role text DEFAULT 'client',
    account_status text DEFAULT 'active',
    subscription_status text DEFAULT 'active',
    contract_signed_at timestamptz,
    linked_client_profile_id uuid REFERENCES public.client_profiles(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );

  CREATE OR REPLACE FUNCTION public.get_accessible_client_profile_ids(_user_id uuid)
  RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT id FROM public.client_profiles WHERE user_id = _user_id
    UNION
    SELECT linked_client_profile_id FROM public.client_profiles WHERE user_id = _user_id AND linked_client_profile_id IS NOT NULL
    UNION
    SELECT id FROM public.client_profiles WHERE linked_client_profile_id IN (
      SELECT id FROM public.client_profiles WHERE user_id = _user_id
    );
  $$;

  GRANT USAGE ON SCHEMA public TO anon, authenticated;
  GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO authenticated;
  GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
`;

describe("Client Feedback & Testimonials Acceptance Suite (PostgreSQL 17)", () => {
  let pgServer;
  let dbDir;
  let client;

  const adminUid = "11111111-1111-1111-1111-111111111111";
  const clientAUid = "22222222-2222-2222-2222-222222222222";
  const clientBUid = "33333333-3333-3333-3333-333333333333";
  const profileAId = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  const profileBId = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";

  async function asRole(role, uid, fn) {
    await client.query("BEGIN");
    try {
      await client.query(`SET LOCAL ROLE ${role}`);
      await client.query(`SELECT set_config('request.jwt.claim.sub', $1, true)`, [uid || ""]);
      const res = await fn();
      await client.query("COMMIT");
      return res;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    }
  }

  before(async () => {
    dbDir = fs.mkdtempSync(path.join(os.tmpdir(), "sienvi-feedback-pg-"));
    pgServer = new EmbeddedPostgres({
      databaseDir: dbDir,
      user: "postgres",
      password: "password",
      port: PG_PORT,
      persistent: false,
    });
    await pgServer.initialise();
    await pgServer.start();
    await pgServer.createDatabase(DB_NAME);

    client = new Client({
      host: "127.0.0.1",
      port: PG_PORT,
      user: "postgres",
      password: "password",
      database: DB_NAME,
    });
    await client.connect();

    await client.query(BOOTSTRAP_SQL);
    const migrationSql = fs.readFileSync(
      path.resolve("supabase/migrations/20261130000000_client_feedback_and_testimonials.sql"),
      "utf8"
    );
    await client.query(migrationSql);
    await client.query("GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated");
    await client.query("GRANT SELECT ON public.client_testimonials TO anon");

    // Seed admin + Client A (45 days active) + Client B (10 days active)
    await client.query(`INSERT INTO public.user_roles (user_id, role) VALUES ($1, 'admin')`, [adminUid]);
    await client.query(
      `INSERT INTO public.client_profiles (id, user_id, email, first_name, last_name, account_status, subscription_status, created_at, account_manager_name)
       VALUES
         ($1, $2, 'alpha@clienta.com', 'Alice', 'Alpha', 'active', 'active', now() - interval '45 days', 'Lance'),
         ($3, $4, 'beta@clientb.com', 'Bob', 'Beta', 'active', 'active', now() - interval '10 days', 'Scott')`,
      [profileAId, clientAUid, profileBId, clientBUid]
    );
  });

  after(async () => {
    if (client) await client.end().catch(() => {});
    if (pgServer) await pgServer.stop().catch(() => {});
    if (dbDir) fs.rmSync(dbDir, { recursive: true, force: true });
  });

  it("auto-creates exactly one 30-day request, tracks impressions, and deduplicates refreshes/milestones", async () => {
    const first = await asRole("authenticated", clientAUid, async () => {
      const r = await client.query(`SELECT public.get_or_evaluate_client_feedback_state($1, false) AS res`, [profileAId]);
      return r.rows[0].res;
    });
    assert.ok(first.activeRequest, "30+ day active client should receive an automatic request");
    assert.equal(first.activeRequest.trigger_type, "scheduled_30d");
    assert.equal(first.activeRequest.first_shown_at, null);

    // Refreshing dashboard repeatedly must return the exact same single request
    const second = await asRole("authenticated", clientAUid, async () => {
      const r = await client.query(`SELECT public.get_or_evaluate_client_feedback_state($1, false) AS res`, [profileAId]);
      return r.rows[0].res;
    });
    assert.equal(second.activeRequest.id, first.activeRequest.id);

    // Record impression
    await asRole("authenticated", clientAUid, async () => {
      await client.query(`SELECT public.record_feedback_invitation_shown($1)`, [first.activeRequest.id]);
    });
    const shownRow = await client.query(`SELECT status, first_shown_at FROM public.client_feedback_requests WHERE id = $1`, [
      first.activeRequest.id,
    ]);
    assert.equal(shownRow.rows[0].status, "shown");
    assert.ok(shownRow.rows[0].first_shown_at, "first_shown_at must distinguish actually shown invitations");

    // Overlapping milestone request must be deduplicated
    const milestoneRes = await asRole("authenticated", adminUid, async () => {
      const r = await client.query(`SELECT public.admin_trigger_milestone_feedback($1, 'Q4 Review') AS res`, [profileAId]);
      return r.rows[0].res;
    });
    assert.equal(milestoneRes.created, false);
    assert.equal(milestoneRes.reason, "already_open");
  });

  it("allows Remind Me Later once (+7d), blocks second snooze, and enforces RLS isolation across companies", async () => {
    const reqId = (
      await client.query(`SELECT id FROM public.client_feedback_requests WHERE client_profile_id = $1 LIMIT 1`, [profileAId])
    ).rows[0].id;

    // Client B cannot access Client A's request via RLS or RPC
    const crossRows = await asRole("authenticated", clientBUid, async () => {
      return (await client.query(`SELECT * FROM public.client_feedback_requests WHERE client_profile_id = $1`, [profileAId])).rows;
    });
    assert.equal(crossRows.length, 0, "Client B must not see Client A requests");

    await assert.rejects(
      () =>
        asRole("authenticated", clientBUid, () =>
          client.query(`SELECT public.respond_to_feedback_invitation($1, 'remind_later')`, [reqId])
        ),
      /Access denied/
    );

    // Client A snoozes once -> succeeds
    const snooze = await asRole("authenticated", clientAUid, async () => {
      const r = await client.query(`SELECT public.respond_to_feedback_invitation($1, 'remind_later') AS res`, [reqId]);
      return r.rows[0].res;
    });
    assert.equal(snooze.status, "snoozed");

    // Second snooze on the same request must fail
    await assert.rejects(
      () =>
        asRole("authenticated", clientAUid, () =>
          client.query(`SELECT public.respond_to_feedback_invitation($1, 'remind_later')`, [reqId])
        ),
      /already been snoozed once/
    );
  });

  it("saves private feedback idempotently, flags low ratings/follow-up, and applies 90-day cooldown across milestone triggers", async () => {
    const reqId = (
      await client.query(`SELECT id FROM public.client_feedback_requests WHERE client_profile_id = $1 LIMIT 1`, [profileAId])
    ).rows[0].id;

    const idemKey = "fb_test_key_001";
    const sub1 = await asRole("authenticated", clientAUid, async () => {
      const r = await client.query(
        `SELECT public.submit_client_feedback($1, 2, 'Response time was slow this week', true, $2, $3) AS res`,
        [profileAId, reqId, idemKey]
      );
      return r.rows[0].res;
    });
    assert.equal(sub1.deduplicated, false);
    assert.equal(sub1.submission.rating, 2);
    assert.equal(sub1.submission.rating_label, "Poor");
    assert.equal(sub1.submission.needs_attention, true);
    assert.equal(sub1.submission.follow_up_status, "open");
    assert.equal(sub1.submission.assigned_account_manager, "Lance");

    // Repeated click with same idempotency key returns deduplicated without inserting a 2nd row
    const sub2 = await asRole("authenticated", clientAUid, async () => {
      const r = await client.query(
        `SELECT public.submit_client_feedback($1, 2, 'Response time was slow this week', true, $2, $3) AS res`,
        [profileAId, reqId, idemKey]
      );
      return r.rows[0].res;
    });
    assert.equal(sub2.deduplicated, true);
    assert.equal(sub2.submission.id, sub1.submission.id);

    // Cooldown must block milestone triggers during the 90-day window
    const blockedMilestone = await asRole("authenticated", adminUid, async () => {
      const r = await client.query(`SELECT public.admin_trigger_milestone_feedback($1, 'Project Accepted') AS res`, [profileAId]);
      return r.rows[0].res;
    });
    assert.equal(blockedMilestone.created, false);
    assert.equal(blockedMilestone.reason, "cooldown_active");
  });

  it("keeps testimonials pending_review, enforces publishing permission constraint, and respects pause/global disable", async () => {
    // Submit testimonial WITHOUT publishing permission
    const noPerm = await asRole("authenticated", clientAUid, async () => {
      const r = await client.query(
        `SELECT public.submit_client_testimonial($1, 'Nice team overall', 'Alice Alpha', 'CEO', 'Alpha Co', false, NULL, 'ts_noperm') AS res`,
        [profileAId]
      );
      return r.rows[0].res;
    });
    assert.equal(noPerm.testimonial.status, "pending_review");
    assert.equal(noPerm.testimonial.publish_permission_granted, false);

    // DB constraint must block publishing a testimonial without permission
    await assert.rejects(
      () =>
        asRole("authenticated", adminUid, () =>
          client.query(`UPDATE public.client_testimonials SET status = 'published' WHERE id = $1`, [noPerm.testimonial.id])
        ),
      /chk_testimonial_publish_requires_permission/
    );

    // Submit testimonial WITH permission -> still enters as pending_review (never auto-published!)
    const withPerm = await asRole("authenticated", clientAUid, async () => {
      const r = await client.query(
        `SELECT public.submit_client_testimonial($1, 'SIENVI doubled our leads!', 'Alice Alpha', 'CEO', 'Alpha Co', true, NULL, 'ts_perm') AS res`,
        [profileAId]
      );
      return r.rows[0].res;
    });
    assert.equal(withPerm.testimonial.status, "pending_review");
    assert.equal(withPerm.testimonial.publish_permission_granted, true);
    assert.ok(withPerm.testimonial.permission_granted_at);

    // Public anon sees 0 testimonials before admin approval
    const beforePub = await asRole("anon", "", async () => {
      return (await client.query(`SELECT id FROM public.client_testimonials`)).rows;
    });
    assert.equal(beforePub.length, 0);

    // Admin approves & publishes -> public anon now sees ONLY the published one
    await asRole("authenticated", adminUid, async () => {
      await client.query(
        `UPDATE public.client_testimonials SET status = 'published', published_at = now() WHERE id = $1`,
        [withPerm.testimonial.id]
      );
    });
    const afterPub = await asRole("anon", "", async () => {
      return (await client.query(`SELECT id FROM public.client_testimonials`)).rows;
    });
    assert.equal(afterPub.length, 1);
    assert.equal(afterPub[0].id, withPerm.testimonial.id);

    // Per-account pause and global automation toggle block milestone triggers for Client B
    await client.query(`UPDATE public.client_profiles SET feedback_paused = true WHERE id = $1`, [profileBId]);
    const pausedRes = await asRole("authenticated", adminUid, async () => {
      return (await client.query(`SELECT public.admin_trigger_milestone_feedback($1, 'Launch') AS res`, [profileBId])).rows[0].res;
    });
    assert.equal(pausedRes.created, false);
    assert.equal(pausedRes.reason, "account_paused");

    await client.query(`UPDATE public.client_profiles SET feedback_paused = false WHERE id = $1`, [profileBId]);
    await client.query(`UPDATE public.feedback_automation_settings SET automation_enabled = false WHERE id = 'default'`);
    const disabledRes = await asRole("authenticated", adminUid, async () => {
      return (await client.query(`SELECT public.admin_trigger_milestone_feedback($1, 'Launch') AS res`, [profileBId])).rows[0].res;
    });
    assert.equal(disabledRes.created, false);
    assert.equal(disabledRes.reason, "global_disabled");
  });
});
