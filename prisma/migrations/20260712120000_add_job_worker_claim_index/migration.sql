-- CreateIndex
CREATE INDEX "idx_job_worker_claim" ON "jobs"("claimedBy", "status");
