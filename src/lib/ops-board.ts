// server-only — shared cafe ops snapshot in Postgres / PGlite
import { createSeedState, type OpsState } from "@/lib/demo-data";
import { applyAutoClose } from "@/lib/business-day";
import { sql } from "@/lib/db";
import {
  OPS_BOARD_ID,
  toSharedOpsState,
  type SharedOpsState,
} from "@/lib/ops-shared";

type BoardRow = {
  state: SharedOpsState | OpsState | string;
  version: string | number | bigint;
};

function parseState(raw: BoardRow["state"]): SharedOpsState {
  const value = typeof raw === "string" ? (JSON.parse(raw) as unknown) : raw;
  if (!value || typeof value !== "object") {
    throw new Error("Invalid ops board state");
  }
  return toSharedOpsState(value as OpsState);
}

function asVersion(v: BoardRow["version"]): number {
  return typeof v === "bigint" ? Number(v) : Number(v);
}

export type OpsBoardLoad = {
  state: SharedOpsState;
  version: number;
  /** True when this request inserted the demo seed into an empty DB. */
  seeded: boolean;
};

// Archive sales and advance the day in one versioned write, before role
// projection. A floor device must never prune orders without saving history.
export async function loadOpsBoard(): Promise<OpsBoardLoad> {
  let board = await readBoard();
  for (let attempt = 0; attempt < 5; attempt++) {
    const next = applyAutoClose(board.state);
    if (next === board.state) return board;
    const result = await saveOpsBoard(toSharedOpsState(next), board.version);
    board = { state: result.state, version: result.version, seeded: false };
    if (result.ok) return board;
  }
  throw new Error("Could not advance business day");
}

async function readBoard(): Promise<OpsBoardLoad> {
  const existing = await sql<BoardRow>(
    "select state, version from ops_board where id = $1",
    [OPS_BOARD_ID],
  );
  if (existing[0]) {
    return {
      state: parseState(existing[0].state),
      version: asVersion(existing[0].version),
      seeded: false,
    };
  }

  const seed = toSharedOpsState(createSeedState());
  // Only the inserter may treat the board as freshly seeded — a concurrent
  // device that loses the insert must adopt the winner's row (not push local).
  const inserted = await sql<BoardRow>(
    `insert into ops_board (id, state, version)
     values ($1, $2::jsonb, 1)
     on conflict (id) do nothing
     returning state, version`,
    [OPS_BOARD_ID, JSON.stringify(seed)],
  );
  if (inserted[0]) {
    return {
      state: parseState(inserted[0].state),
      version: asVersion(inserted[0].version),
      seeded: true,
    };
  }

  const again = await sql<BoardRow>(
    "select state, version from ops_board where id = $1",
    [OPS_BOARD_ID],
  );
  if (!again[0]) {
    throw new Error("Failed to seed ops board");
  }
  return {
    state: parseState(again[0].state),
    version: asVersion(again[0].version),
    seeded: false,
  };
}

export type OpsBoardSaveResult =
  | { ok: true; version: number; state: SharedOpsState }
  | { ok: false; conflict: true; version: number; state: SharedOpsState };

function assertSharedShape(value: unknown): asserts value is OpsState {
  if (!value || typeof value !== "object") {
    throw new Error("Invalid ops state");
  }
  const obj = value as Record<string, unknown>;
  const arrays = [
    "menuItems",
    "tables",
    "orders",
    "kitchenTickets",
    "stock",
    "loginPeople",
  ] as const;
  for (const key of arrays) {
    if (!Array.isArray(obj[key])) {
      throw new Error(`Invalid ops state: ${key}`);
    }
  }
}

export async function saveOpsBoard(
  shared: SharedOpsState,
  expectedVersion: number,
): Promise<OpsBoardSaveResult> {
  const updated = await sql<BoardRow>(
    `update ops_board
     set state = $1::jsonb,
         version = version + 1,
         updated_at = now()
     where id = $2 and version = $3
     returning state, version`,
    [JSON.stringify(shared), OPS_BOARD_ID, expectedVersion],
  );
  if (updated[0]) {
    return {
      ok: true,
      version: asVersion(updated[0].version),
      state: parseState(updated[0].state),
    };
  }

  // Ensure a row exists, then report conflict with current snapshot.
  const current = await readBoard();
  return {
    ok: false,
    conflict: true,
    version: current.version,
    state: current.state,
  };
}

export { assertSharedShape };
