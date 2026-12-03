import { PROTOCOL_VERSION, ROOM_NAME } from "@island-cases/shared";
import { defineRoom, defineServer } from "colyseus";
import cors from "cors";
import express from "express";
import helmet from "helmet";

import { getMatchResult } from "./gameplay/matchResults.js";
import { MatchRoom } from "./rooms/MatchRoom.js";

const MATCH_ID_PATTERN = /^[\w-]{1,64}$/;

export const server = defineServer({
  rooms: {
    [ROOM_NAME]: defineRoom(MatchRoom),
  },
  express: (app) => {
    app.use(cors({ origin: true, credentials: true }));
    app.use(
      helmet({
        contentSecurityPolicy: false,
        crossOriginEmbedderPolicy: false,
      }),
    );
    app.use(express.json({ limit: "32kb" }));

    app.get("/health", (_request, response) => {
      response.json({
        ok: true,
        service: "island-cases-server",
        protocol: PROTOCOL_VERSION,
      });
    });

    app.get("/api/matches/:id/result", (request, response) => {
      const id = request.params.id;
      const result = MATCH_ID_PATTERN.test(id) ? getMatchResult(id) : undefined;

      if (!result) {
        response.status(404).json({ error: "match_not_found" });
        return;
      }

      response.json(result);
    });
  },
});

export default server;
