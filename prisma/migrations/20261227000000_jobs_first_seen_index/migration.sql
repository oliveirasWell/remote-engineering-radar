-- CreateIndex
CREATE INDEX IF NOT EXISTS "jobs_active_remote_policy_first_seen_at_idx" ON "jobs"("is_active", "remote_policy", "first_seen_at");
