// The gallery's made-up tournaments: invented players and scores, played out from a small fixed list
// so every page and picture shows the same ones.
import { fillBracket, planBracket } from "./ui/bracket-plan.js";

export const players = [
  ["Kyoryu", "sovereign"],
  ["Shimada", "champion"],
  ["Ronin", "champion"],
  ["Sparrow", "ascendant"],
  ["Tanuki", "ascendant"],
  ["Mochi", "grandmaster"],
  ["Kitsune", "grandmaster"],
  ["Hanzo's Brother", "master"],
  ["Okami", "master"],
  ["Tsubame", "apprentice"],
  ["Daruma", "apprentice"],
  ["Koi", "rookie"],
].map(([name, tier], i) => ({
  id: `p${i + 1}`,
  name,
  seed: i + 1,
  href: `#${name}`,
  members: [{ name, tier, href: `#${name}` }],
}));

export const teams = [
  ["Night Shift", ["Kyoryu", "Tanuki", "Koi"]],
  ["Three Swords", ["Shimada", "Mochi", "Okami"]],
  ["Late Deflect", ["Ronin", "Kitsune", "Tsubame"]],
  ["Dragon Tax", ["Sparrow", "Hanzo's Brother", "Daruma"]],
  ["Paper Lanterns", ["Yuzu", "Matcha", "Sora"]],
  ["Edash Club", ["Taro", "Nori", "Haru"]],
].map(([name, members], i) => ({
  id: `t${i + 1}`,
  name,
  seed: i + 1,
  members: members.map((member, at) => ({
    name: member,
    href: `#${member}`,
    tier:
      players.find((player) => player.name === member)?.members[0].tier ??
      ["master", "apprentice", "rookie"][at],
  })),
}));

/** `sides` in a plan: the seeds become the sides' ids. */
export const seat = (plan, sides) =>
  plan.map((match) => ({
    ...match,
    sides: match.sides.map((seed) => (seed === null ? null : sides[seed - 1].id)),
  }));

/**
 * The first `count` matches with their results. `scores` is each match's games, first side first.
 */
export function play(plan, scores, options = {}) {
  let now = plan.map((match) => ({
    ...match,
    href: `#match-${match.id}`,
    ...options.each?.(match),
  }));
  for (const [at, games] of scores.entries()) {
    now = fillBracket(now);
    if (games === "FF") {
      now[at] = { ...now[at], winner: 0, forfeit: true };
      continue;
    }
    const [a, b] = [0, 1].map((side) => games.filter((game) => game[side] > game[1 - side]).length);
    now[at] = { ...now[at], games, winner: a > b ? 0 : 1 };
  }
  return fillBracket(now);
}

const bo3 = (match) => ({ bestOf: 3, when: match.part === "winners" ? "Sat 20:00" : "Sun 20:00" });

const a = [
  [15, 9],
  [15, 11],
];
const b = [
  [15, 12],
  [10, 15],
  [15, 13],
];
const c = [
  [8, 15],
  [15, 12],
  [11, 15],
];
const d = [
  [12, 15],
  [9, 15],
];
/** 12 players, double elimination: 11 winners and 11 losers and final matches. */
const cup = seat(planBracket(12, { decider: true }), players);
const results = [a, b, c, a, a, d, b, a, b, c, a, d, "FF", a, b, a, d, a, c, b, a, b];
export const finished = play(cup, results, { each: bo3 });
export const halfway = play(cup, results.slice(0, 9), { each: bo3 }).map((match) =>
  match.id === 10
    ? {
        ...match,
        live: true,
        games: [
          [15, 13],
          [9, 15],
        ],
      }
    : match,
);
export const fresh = play(cup, [], { each: bo3 });
const teamCup = seat(planBracket(6, { format: "single", third: true }), teams);
export const teamsPlayed = play(teamCup, [a, d, b, c], {
  each: () => ({ bestOf: 3, when: "Sun 19:00" }),
});

/** The final between the regions' winners. */
export const regionTeams = [
  { ...teams[0], seed: undefined, region: "EU" },
  { ...teams[5], seed: undefined, region: "NA" },
];
export const regionFinal = {
  id: 1,
  part: "final",
  round: 1,
  order: 0,
  sides: ["t1", "t6"],
  from: [null, null],
  bestOf: 5,
  games: [
    [10, 7],
    [6, 10],
    [10, 8],
    [10, 4],
  ],
  winner: 0,
};
