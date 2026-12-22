-- CreateEnum
CREATE TYPE "PredictionBucket" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "PredictionStatus" AS ENUM ('PENDING', 'SETTLED', 'VOID');

-- CreateTable
CREATE TABLE "predictions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "cycle" INTEGER NOT NULL,
    "innings" INTEGER NOT NULL,
    "over" INTEGER NOT NULL,
    "bucket" "PredictionBucket" NOT NULL,
    "status" "PredictionStatus" NOT NULL DEFAULT 'PENDING',
    "actualRuns" INTEGER,
    "actualBucket" "PredictionBucket",
    "points" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settledAt" TIMESTAMP(3),

    CONSTRAINT "predictions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "predictions_matchId_cycle_innings_over_status_idx" ON "predictions"("matchId", "cycle", "innings", "over", "status");

-- CreateIndex
CREATE INDEX "predictions_matchId_status_userId_idx" ON "predictions"("matchId", "status", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "predictions_userId_matchId_cycle_innings_over_key" ON "predictions"("userId", "matchId", "cycle", "innings", "over");

-- AddForeignKey
ALTER TABLE "predictions" ADD CONSTRAINT "predictions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "predictions" ADD CONSTRAINT "predictions_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "matches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ==================== DATA INTEGRITY ====================

ALTER TABLE "predictions"
ADD CONSTRAINT "predictions_valid_cycle"
CHECK ("cycle" >= 1);

ALTER TABLE "predictions"
ADD CONSTRAINT "predictions_valid_innings"
CHECK ("innings" IN (1, 2));

ALTER TABLE "predictions"
ADD CONSTRAINT "predictions_valid_over"
CHECK ("over" BETWEEN 0 AND 19);

ALTER TABLE "predictions"
ADD CONSTRAINT "predictions_valid_actual_runs"
CHECK ("actualRuns" IS NULL OR "actualRuns" >= 0);

ALTER TABLE "predictions"
ADD CONSTRAINT "predictions_valid_points"
CHECK ("points" IS NULL OR "points" IN (0, 3, 10));

-- Ensure settlement fields match the prediction status.

ALTER TABLE "predictions"
ADD CONSTRAINT "predictions_valid_status_fields"
CHECK (
    (
        "status" = 'PENDING'
        AND "actualRuns" IS NULL
        AND "actualBucket" IS NULL
        AND "points" IS NULL
        AND "settledAt" IS NULL
    )
    OR
    (
        "status" = 'SETTLED'
        AND "actualRuns" IS NOT NULL
        AND "actualBucket" IS NOT NULL
        AND "points" IS NOT NULL
        AND "settledAt" IS NOT NULL
    )
    OR
    (
        "status" = 'VOID'
        AND "actualRuns" IS NULL
        AND "actualBucket" IS NULL
        AND "points" IS NULL
        AND "settledAt" IS NOT NULL
    )
);

-- Ensure the actual bucket corresponds to actual runs.

ALTER TABLE "predictions"
ADD CONSTRAINT "predictions_valid_actual_bucket"
CHECK (
    "status" <> 'SETTLED'
    OR (
        ("actualRuns" BETWEEN 0 AND 5
            AND "actualBucket" = 'LOW')
        OR
        ("actualRuns" BETWEEN 6 AND 10
            AND "actualBucket" = 'MEDIUM')
        OR
        ("actualRuns" >= 11
            AND "actualBucket" = 'HIGH')
    )
);

-- Ensure settlement cannot precede submission.

ALTER TABLE "predictions"
ADD CONSTRAINT "predictions_valid_settlement_time"
CHECK (
    "settledAt" IS NULL
    OR "settledAt" >= "createdAt"
);

-- ==================== SECURITY ====================

ALTER TABLE public.predictions
ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES
ON TABLE public.predictions
FROM anon, authenticated;
