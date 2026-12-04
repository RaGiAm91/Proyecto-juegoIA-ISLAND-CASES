import { MAX_TEAMS, TEAM_SIZE } from "./constants.js";
import { NO_TEAM } from "./flow.js";

export interface LobbyMember {
  team: number;
  ready: boolean;
  connected: boolean;
  bot: boolean;
}

export function teamSizes(members: Iterable<LobbyMember>): Map<number, number> {
  const sizes = new Map<number, number>();

  for (const member of members) {
    if (member.team !== NO_TEAM) {
      sizes.set(member.team, (sizes.get(member.team) ?? 0) + 1);
    }
  }

  return sizes;
}

export function firstEmptyTeam(members: Iterable<LobbyMember>): number {
  const sizes = teamSizes(members);

  for (let team = 0; team < MAX_TEAMS; team += 1) {
    if (!sizes.has(team)) {
      return team;
    }
  }

  return NO_TEAM;
}

export function firstOpenTeam(members: Iterable<LobbyMember>): number {
  const list = [...members];
  const sizes = teamSizes(list);

  for (let team = 0; team < MAX_TEAMS; team += 1) {
    if ((sizes.get(team) ?? 0) === TEAM_SIZE - 1) {
      return team;
    }
  }

  return firstEmptyTeam(list);
}

export function canJoinTeam(members: Iterable<LobbyMember>, team: number): boolean {
  if (team < 0 || team >= MAX_TEAMS) {
    return false;
  }

  return (teamSizes(members).get(team) ?? 0) < TEAM_SIZE;
}

export function canStartMatch(members: readonly LobbyMember[]): boolean {
  const humans = members.filter((member) => !member.bot && member.connected);

  return humans.length > 0 && humans.every((member) => member.ready && member.team !== NO_TEAM);
}

export interface BotPlan {
  partnerTeams: number[];
  newTeams: number[];
}

export function planBots(members: readonly LobbyMember[], fillTeams: number): BotPlan {
  const sizes = teamSizes(members);
  const partnerTeams = [...sizes.entries()]
    .filter(([, size]) => size < TEAM_SIZE)
    .map(([team]) => team)
    .sort((a, b) => a - b);
  const newTeams: number[] = [];
  const target = Math.min(MAX_TEAMS, Math.max(fillTeams, sizes.size));

  for (let team = 0; team < MAX_TEAMS && sizes.size + newTeams.length < target; team += 1) {
    if (!sizes.has(team)) {
      newTeams.push(team);
    }
  }

  return { partnerTeams, newTeams };
}
