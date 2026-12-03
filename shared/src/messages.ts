import type { FxEvent, MatchResults } from "./flow.js";
import type { HubPanelPayload } from "./hub.js";
import type {
  DebugSetPositionPayload,
  DoorInteractPayload,
  FillTeamsPayload,
  HubInteractPayload,
  InspectPayload,
  JoinTeamPayload,
  PlayerInput,
  ReadyPayload,
  VotePayload,
} from "./types.js";

export const CLIENT_MESSAGES = {
  PLAYER_INPUT: "player:input",
  PLAYER_ACTION: "player:action",
  LOBBY_READY: "lobby:ready",
  LOBBY_JOIN_TEAM: "lobby:join-team",
  LOBBY_FILL: "lobby:fill",
  LOBBY_START: "lobby:start",
  MATCH_SKIP: "match:skip",
  MATCH_VOTE: "match:vote",
  MATCH_AGAIN: "match:again",
  CLUE_INSPECT: "clue:inspect",
  HUB_INTERACT: "hub:interact",
  DOOR_INTERACT: "door:interact",
  DEBUG_SET_POSITION: "debug:set-position",
} as const;

export type ClientMessageName = (typeof CLIENT_MESSAGES)[keyof typeof CLIENT_MESSAGES];

export interface ClientMessagePayloads {
  [CLIENT_MESSAGES.PLAYER_INPUT]: PlayerInput;
  [CLIENT_MESSAGES.PLAYER_ACTION]: undefined;
  [CLIENT_MESSAGES.LOBBY_READY]: ReadyPayload;
  [CLIENT_MESSAGES.LOBBY_JOIN_TEAM]: JoinTeamPayload;
  [CLIENT_MESSAGES.LOBBY_FILL]: FillTeamsPayload;
  [CLIENT_MESSAGES.LOBBY_START]: undefined;
  [CLIENT_MESSAGES.MATCH_SKIP]: undefined;
  [CLIENT_MESSAGES.MATCH_VOTE]: VotePayload;
  [CLIENT_MESSAGES.MATCH_AGAIN]: undefined;
  [CLIENT_MESSAGES.CLUE_INSPECT]: InspectPayload;
  [CLIENT_MESSAGES.HUB_INTERACT]: HubInteractPayload;
  [CLIENT_MESSAGES.DOOR_INTERACT]: DoorInteractPayload;
  [CLIENT_MESSAGES.DEBUG_SET_POSITION]: DebugSetPositionPayload;
}

export const SERVER_MESSAGES = {
  HUB_PANEL: "hub:panel",
  MATCH_FX: "match:fx",
  MATCH_RESULTS: "match:results",
} as const;

export type ServerMessageName = (typeof SERVER_MESSAGES)[keyof typeof SERVER_MESSAGES];

export interface ServerMessagePayloads {
  [SERVER_MESSAGES.HUB_PANEL]: HubPanelPayload;
  [SERVER_MESSAGES.MATCH_FX]: FxEvent;
  [SERVER_MESSAGES.MATCH_RESULTS]: MatchResults;
}

export type ClientMessage = {
  [Name in ClientMessageName]: {
    name: Name;
    payload: ClientMessagePayloads[Name];
  };
}[ClientMessageName];
