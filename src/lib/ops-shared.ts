import type { LoginPerson, OpsState } from "@/lib/demo-data";

/** Board id for the single shared cafe snapshot. */
export const OPS_BOARD_ID = "garden";

/**
 * Ops fields that stay on the device (session cookie / local UI), not the
 * shared Postgres board.
 */
export type SharedOpsState = Omit<OpsState, "session" | "role" | "waiterName"> & {
  session: null;
  role: OpsState["role"];
  waiterName: string;
};

/** Drop device session + clear plaintext passcodes before DB / network. */
export function toSharedOpsState(state: OpsState): SharedOpsState {
  return {
    ...state,
    session: null,
    role: "owner",
    waiterName: "",
    loginPeople: state.loginPeople.map((p) => stripPersonPasscode(p)),
  };
}

function stripPersonPasscode(person: LoginPerson): LoginPerson {
  return { ...person, passcode: "" };
}

/**
 * Re-attach local passcodes (credential cookie sync source) after a remote pull.
 * Shared roster / permissions win; device keeps its own passcode strings.
 */
export function mergeLoginPasscodes(
  remotePeople: LoginPerson[] | undefined,
  localPeople: LoginPerson[],
): LoginPerson[] {
  if (!remotePeople?.length) return localPeople;
  const localById = new Map(localPeople.map((p) => [p.id, p]));
  return remotePeople.map((remote) => {
    const local = localById.get(remote.id);
    return {
      ...remote,
      passcode: local?.passcode?.trim() ? local.passcode : remote.passcode || "",
    };
  });
}

/** Same-origin write guard for cookie-authenticated API routes. */
export function assertSameOriginMutation(request: Request): Response | null {
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return null;
  if (site != null && site !== "") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  return null;
}
