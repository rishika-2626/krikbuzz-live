
import { useState } from "react";

import {
  ChartNoAxesColumn,
  CircleDot,
} from "lucide-react";

import type {
  MatchSnapshot,
  InningsSnapshot,
  Innings,
  BattingStats,
  BowlingStats,
} from "../../types/match";

import {
  getTeamInitials,
} from "../../utils/cricket";
import InningsSummaryCard from "./InningsSummaryCard";
interface ScorecardProps {
  match: MatchSnapshot;
}

function BattingTable({
  players,
}: {
  players: BattingStats[];
}) {
  if (players.length === 0) {
    return (
      <p className="px-4 py-6 text-center text-sm text-app-muted">
        Batting statistics will appear when
        the innings begins.
      </p>
    );
  }

  return (
    <div
      role="region"
      aria-label="Batting statistics table"
      tabIndex={0}
      className="relative overflow-x-auto"
    >
      <table className="w-full min-w-[440px] text-left text-sm">
        <caption className="sr-only">
          Individual batting statistics
        </caption>

        <thead className="bg-app-elevated text-xs text-app-muted">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Batter
            </th>

            {[
              ["R", "Runs"],
              ["B", "Balls faced"],
              ["4s", "Fours"],
              ["6s", "Sixes"],
              ["SR", "Strike rate"],
            ].map(([label, description]) => (
              <th
                key={label}
                scope="col"
                className="px-2 py-3 text-right font-medium"
                title={description}
              >
                <span aria-hidden="true">
                  {label}
                </span>

                <span className="sr-only">
                  {description}
                </span>
              </th>
            ))}
          </tr>
        </thead>

        <tbody className="divide-y divide-app-border">
          {players.map((player) => (
            <tr
              key={player.player}
              className="hover:bg-app-elevated/40"
            >
              <th
                scope="row"
                className="px-4 py-3 text-left font-normal"
              >
                <p
                  className={`whitespace-nowrap text-sm font-medium ${
                    !player.isOut
                      ? "text-app-primary"
                      : "text-app-text"
                  }`}
                >
                  {player.player}

                  {!player.isOut && (
                    <span
                      aria-label="Not dismissed"
                      className="ml-1"
                    >
                      *
                    </span>
                  )}
                </p>

                <p className="mt-1 text-xs text-app-muted">
                  {player.isOut
                    ? player.dismissal
                        ?.replace(/_/g, " ")
                        .toLowerCase() ?? "Dismissed"
                    : "Not out"}
                </p>
              </th>

              <td className="px-2 py-3 text-right font-semibold tabular-nums">
                {player.runs}
              </td>

              <td className="px-2 py-3 text-right tabular-nums text-app-muted">
                {player.balls}
              </td>

              <td className="px-2 py-3 text-right tabular-nums text-app-muted">
                {player.fours}
              </td>

              <td className="px-2 py-3 text-right tabular-nums text-app-muted">
                {player.sixes}
              </td>

              <td className="px-2 py-3 text-right tabular-nums text-app-muted">
                {player.strikeRate.toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BowlingTable({
  players,
}: {
  players: BowlingStats[];
}) {
  if (players.length === 0) {
    return (
      <p className="px-4 py-6 text-center text-sm text-app-muted">
        Bowling statistics will appear when
        the innings begins.
      </p>
    );
  }

  return (
    <div
      role="region"
      aria-label="Bowling statistics table"
      tabIndex={0}
      className="relative overflow-x-auto"
    >
      <table className="w-full min-w-[440px] text-left text-sm">
        <caption className="sr-only">
          Individual bowling statistics
        </caption>

        <thead className="bg-app-elevated text-xs text-app-muted">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Bowler
            </th>

            {[
              ["O", "Overs"],
              ["M", "Maidens"],
              ["R", "Runs conceded"],
              ["W", "Wickets"],
              ["Econ", "Economy rate"],
            ].map(([label, description]) => (
              <th
                key={label}
                scope="col"
                title={description}
                className="px-2 py-3 text-right font-medium"
              >
                <span aria-hidden="true">
                  {label}
                </span>

                <span className="sr-only">
                  {description}
                </span>
              </th>
            ))}
          </tr>
        </thead>

        <tbody className="divide-y divide-app-border">
          {players.map((player) => (
            <tr
              key={player.player}
              className="hover:bg-app-elevated/40"
            >
              <th
                scope="row"
                className="whitespace-nowrap px-4 py-3 text-left text-sm font-medium"
              >
                {player.player}
              </th>

              <td className="px-2 py-3 text-right tabular-nums text-app-muted">
                {player.overs}
              </td>

              <td className="px-2 py-3 text-right tabular-nums text-app-muted">
                {player.maidens}
              </td>

              <td className="px-2 py-3 text-right tabular-nums text-app-muted">
                {player.runsConceded}
              </td>

              <td
                className={`px-2 py-3 text-right
                  font-semibold tabular-nums ${
                    player.wickets > 0
                      ? "text-app-primary"
                      : "text-app-text"
                  }`}
              >
                {player.wickets}
              </td>

              <td className="px-2 py-3 text-right tabular-nums text-app-muted">
                {player.economy.toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function InningsDetails({
  innings,
}: {
  innings: InningsSnapshot;
}) {
  return (
    <div>
      {/* Batting */}
      <div className="flex items-center justify-between gap-2 px-4 py-4 sm:px-5">
        <h3 className="font-semibold">
          Batting
        </h3>

        <span className="text-xs text-app-muted">
          {innings.battingTeam}
        </span>
      </div>

      <BattingTable
        players={innings.players.batting}
      />

      {/* Extras and total */}
      <div className="space-y-3 border-t border-app-border p-4 sm:p-5">
        <div className="flex justify-between text-sm">
          <span className="text-app-muted">
            Extras
          </span>

          <span className="font-medium tabular-nums">
            {innings.score.extras}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-app-elevated p-3">
          <span className="text-sm font-semibold">
            Total
          </span>

          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold tabular-nums">
              {innings.score.runs}/
              {innings.score.wickets}
            </span>

            <span className="text-xs text-app-muted">
              ({innings.score.overs} ov)
            </span>
          </div>
        </div>

        <p className="text-xs text-app-muted">
          * Not dismissed
        </p>
      </div>

      {/* Bowling */}
      <div className="border-t border-app-border">
        <div className="flex items-center justify-between gap-2 px-4 py-4 sm:px-5">
          <h3 className="font-semibold">
            Bowling
          </h3>

          <span className="text-xs text-app-muted">
            {innings.bowlingTeam}
          </span>
        </div>

        <BowlingTable
          players={innings.players.bowling}
        />
      </div>
    </div>
  );
}

export default function Scorecard({
  match,
}: ScorecardProps) {
  // null means automatically follow the live innings.
  const [selectedInnings, setSelectedInnings] =
    useState<Innings | null>(null);

  const availableSelection = match.innings.some(
    (innings) =>
      innings.innings === selectedInnings
  );

  const activeInnings =
    selectedInnings !== null &&
    availableSelection
      ? selectedInnings
      : match.currentInnings;

  const innings = match.innings.find(
    (item) => item.innings === activeInnings
  );

  const teams: {
    innings: Innings;
    team: string;
  }[] = [
    {
      innings: 1,
      team: match.teamA,
    },
    {
      innings: 2,
      team: match.teamB,
    },
  ];

  return (
    <section
      aria-labelledby="scorecard-title"
      className="min-w-0 overflow-hidden rounded-2xl
        border border-app-border bg-app-surface"
    >
      {/* Header */}
      <div className="border-b border-app-border p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ChartNoAxesColumn
              size={20}
              className="text-app-primary"
              aria-hidden="true"
            />

            <h2
              id="scorecard-title"
              className="text-lg font-semibold"
            >
              Match scorecard
            </h2>
          </div>

          <button
            type="button"
            aria-pressed={selectedInnings === null}
            onClick={() => setSelectedInnings(null)}
            className={`inline-flex items-center
              gap-1.5 rounded-lg border
              px-2.5 py-2 text-xs font-medium
              ${
                selectedInnings === null
                  ? "border-emerald-500/20 bg-emerald-500/10 text-app-primary"
                  : "border-app-border text-app-muted hover:text-app-text"
              }`}
          >
            <CircleDot
              size={13}
              aria-hidden="true"
            />

            Follow live
          </button>
        </div>

        <p className="mt-2 text-xs text-app-muted">
          Real-time batting and bowling statistics
        </p>

        {/* Innings selector */}
        <div
          role="group"
          aria-label="Select innings"
          className="mt-4 grid grid-cols-2 gap-2"
        >
          {teams.map((team) => {
            const data = match.innings.find(
              (item) =>
                item.innings === team.innings
            );

            const selected =
              activeInnings === team.innings;

            return (
              <button
                key={team.innings}
                type="button"
                disabled={!data}
                aria-pressed={selected}
                onClick={() =>
                  setSelectedInnings(team.innings)
                }
                className={`min-w-0 rounded-xl border
                  p-3 text-left transition-colors
                  ${
                    selected
                      ? "border-emerald-500/30 bg-emerald-500/10"
                      : "border-app-border bg-app-elevated"
                  }
                  ${
                    !data
                      ? "opacity-50"
                      : "hover:border-app-primary/50"
                  }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`flex size-8 shrink-0
                      items-center justify-center
                      rounded-lg text-xs font-bold
                      ${
                        team.innings === 1
                          ? "bg-blue-500/15 text-blue-800 dark:text-blue-300"
                          : "bg-amber-500/15 text-amber-800 dark:text-amber-400"
                      }`}
                  >
                    {getTeamInitials(team.team)}
                  </span>

                  <span className="min-w-0 break-words text-xs font-medium">
                    {team.team}
                  </span>
                </div>

                <p
                  className={`mt-3 text-lg font-bold
                    tabular-nums ${
                      selected
                        ? "text-app-primary"
                        : "text-app-text"
                    }`}
                >
                  {data
                    ? `${data.score.runs}/${data.score.wickets}`
                    : "—"}
                </p>

                <p className="mt-1 text-xs text-app-muted">
                  {data
                    ? `${data.score.overs} overs`
                    : "Yet to bat"}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected innings */}
      {/* Selected innings */}
{innings ? (
  <>
    {innings.isComplete && (
      <InningsSummaryCard
        key={`${match.id}:${match.cycle}:${innings.innings}`}
        matchId={match.id}
        cycle={match.cycle}
        innings={innings.innings}
      />
    )}

    <InningsDetails innings={innings} />
  </>
) : (
        <div className="p-8 text-center">
          <p className="text-sm text-app-muted">
            Waiting for innings statistics...
          </p>
        </div>
      )}

      <div className="border-t border-app-border px-4 py-3 text-xs leading-relaxed text-app-muted sm:px-5">
        Statistics update automatically with
        each recorded delivery.
      </div>
    </section>
  );
}
