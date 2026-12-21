-- CreateEnum
CREATE TYPE "ExtraType" AS ENUM ('WIDE', 'NO_BALL', 'BYE', 'LEG_BYE');

-- CreateEnum
CREATE TYPE "WicketType" AS ENUM ('BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET');

-- CreateTable
CREATE TABLE "matches" (
    "id" TEXT NOT NULL,
    "teamA" TEXT NOT NULL,
    "teamB" TEXT NOT NULL,
    "nextSeq" INTEGER NOT NULL DEFAULT 1,
    "cycle" INTEGER NOT NULL DEFAULT 1,
    "scriptIndex" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "script_balls" (
    "id" SERIAL NOT NULL,
    "matchId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "innings" INTEGER NOT NULL,
    "over" INTEGER NOT NULL,
    "ball" INTEGER NOT NULL,
    "striker" TEXT NOT NULL,
    "nonStriker" TEXT NOT NULL,
    "bowler" TEXT NOT NULL,
    "batRuns" INTEGER NOT NULL,
    "extraRuns" INTEGER NOT NULL,
    "extraType" "ExtraType",
    "wicketType" "WicketType",
    "playerOut" TEXT,
    "isFreeHit" BOOLEAN NOT NULL DEFAULT false,
    "commentary" TEXT,

    CONSTRAINT "script_balls_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "balls" (
    "matchId" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "cycle" INTEGER NOT NULL,
    "scriptBallId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "balls_pkey" PRIMARY KEY ("matchId","seq")
);

-- CreateIndex
CREATE UNIQUE INDEX "script_balls_matchId_position_key" ON "script_balls"("matchId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "script_balls_matchId_id_key" ON "script_balls"("matchId", "id");

-- CreateIndex
CREATE INDEX "balls_matchId_cycle_seq_idx" ON "balls"("matchId", "cycle", "seq");

-- AddForeignKey
ALTER TABLE "script_balls" ADD CONSTRAINT "script_balls_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "matches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balls" ADD CONSTRAINT "balls_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "matches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balls" ADD CONSTRAINT "balls_matchId_scriptBallId_fkey" FOREIGN KEY ("matchId", "scriptBallId") REFERENCES "script_balls"("matchId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Match state integrity

ALTER TABLE "matches"
ADD CONSTRAINT "matches_next_seq_positive"
CHECK ("nextSeq" >= 1);

ALTER TABLE "matches"
ADD CONSTRAINT "matches_cycle_positive"
CHECK ("cycle" >= 1);

ALTER TABLE "matches"
ADD CONSTRAINT "matches_script_index_nonnegative"
CHECK ("scriptIndex" >= 0);

ALTER TABLE "matches"
ADD CONSTRAINT "matches_distinct_teams"
CHECK ("teamA" <> "teamB");

-- Script delivery integrity

ALTER TABLE "script_balls"
ADD CONSTRAINT "script_balls_valid_position"
CHECK ("position" >= 0);

ALTER TABLE "script_balls"
ADD CONSTRAINT "script_balls_valid_innings"
CHECK ("innings" IN (1, 2));

ALTER TABLE "script_balls"
ADD CONSTRAINT "script_balls_valid_over"
CHECK ("over" BETWEEN 0 AND 19);

ALTER TABLE "script_balls"
ADD CONSTRAINT "script_balls_valid_ball"
CHECK ("ball" BETWEEN 0 AND 5);

ALTER TABLE "script_balls"
ADD CONSTRAINT "script_balls_nonnegative_runs"
CHECK ("batRuns" >= 0 AND "extraRuns" >= 0);

ALTER TABLE "script_balls"
ADD CONSTRAINT "script_balls_valid_extras"
CHECK (
  ("extraType" IS NULL AND "extraRuns" = 0)
  OR
  ("extraType" IS NOT NULL AND "extraRuns" >= 1)
);

ALTER TABLE "script_balls"
ADD CONSTRAINT "script_balls_valid_extra_bat_runs"
CHECK (
  "extraType" IS NULL
  OR "extraType" = 'NO_BALL'
  OR "batRuns" = 0
);

ALTER TABLE "script_balls"
ADD CONSTRAINT "script_balls_valid_wicket"
CHECK (
  ("wicketType" IS NULL AND "playerOut" IS NULL)
  OR
  ("wicketType" IS NOT NULL AND "playerOut" IS NOT NULL)
);

ALTER TABLE "script_balls"
ADD CONSTRAINT "script_balls_distinct_batters"
CHECK ("striker" <> "nonStriker");

-- Historical delivery event integrity

ALTER TABLE "balls"
ADD CONSTRAINT "balls_seq_positive"
CHECK ("seq" >= 1);

ALTER TABLE "balls"
ADD CONSTRAINT "balls_cycle_positive"
CHECK ("cycle" >= 1);

-- Database security

ALTER TABLE public.matches
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.script_balls
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.balls
ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES
ON TABLE
  public.matches,
  public.script_balls,
  public.balls
FROM anon, authenticated;