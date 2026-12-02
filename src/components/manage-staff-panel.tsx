"use client";

import { useState } from "react";
import {
  ALL_AREA_PERMISSIONS,
  AREA_PERMISSION_LABELS,
  defaultPermissionsForRole,
  isOwnerPerson,
  type AreaPermission,
  type AuthRole,
  type LoginPerson,
} from "@/lib/demo-data";
import { useOps } from "@/lib/ops-store";
import { cn } from "@/lib/utils";

const ROLE_OPTIONS: Exclude<AuthRole, "owner">[] = [
  "staff",
  "kitchen",
  "cashier",
];

const ROLE_LABEL: Record<Exclude<AuthRole, "owner">, string> = {
  staff: "Staff",
  kitchen: "Kitchen",
  cashier: "Cashier",
};

export function ManageStaffPanel() {
  const {
    state,
    updateLoginPerson,
    addLoginPerson,
    removeLoginPerson,
  } = useOps();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftRole, setDraftRole] =
    useState<Exclude<AuthRole, "owner">>("staff");
  const [draftPerms, setDraftPerms] = useState<AreaPermission[]>([
    "employee",
  ]);
  const [draftPass, setDraftPass] = useState("");
  const [savedFlash, setSavedFlash] = useState("");
  const [flashTone, setFlashTone] = useState<"ok" | "err">("ok");
  const [saving, setSaving] = useState(false);

  const people = state.loginPeople;

  function startEdit(person: LoginPerson) {
    setAdding(false);
    setEditingId(person.id);
    setDraftName(person.name);
    setDraftRole(
      person.primaryRole === "owner" ? "staff" : person.primaryRole,
    );
    setDraftPerms([...person.permissions]);
    setDraftPass(person.passcode);
    setSavedFlash("");
  }

  function startAdd() {
    setEditingId(null);
    setAdding(true);
    setDraftName("");
    setDraftRole("staff");
    setDraftPerms(defaultPermissionsForRole("staff"));
    setDraftPass("");
    setSavedFlash("");
  }

  function cancelForm() {
    setEditingId(null);
    setAdding(false);
    setDraftName("");
    setDraftPass("");
    setSavedFlash("");
  }

  function togglePerm(area: AreaPermission) {
    setDraftPerms((prev) =>
      prev.includes(area)
        ? prev.filter((p) => p !== area)
        : [...prev, area],
    );
  }

  async function saveEdit() {
    if (!editingId || saving) return;
    const person = people.find((p) => p.id === editingId);
    if (!person) return;

    setSaving(true);
    setSavedFlash("");
    try {
      // Owner: passcode only (name / role / areas stay locked).
      if (isOwnerPerson(person)) {
        const result = await updateLoginPerson(editingId, {
          passcode: draftPass.trim(),
        });
        if (!result.ok) {
          setFlashTone("err");
          setSavedFlash(result.error || "Could not save Owner passcode");
          return;
        }
        setFlashTone("ok");
        setSavedFlash(
          draftPass.trim() ? "Owner passcode saved" : "Owner passcode cleared",
        );
        setEditingId(null);
        return;
      }

      const name = draftName.trim();
      if (!name) return;
      const result = await updateLoginPerson(editingId, {
        name,
        primaryRole: draftRole,
        permissions:
          draftPerms.length > 0
            ? draftPerms
            : defaultPermissionsForRole(draftRole),
        passcode: draftPass.trim(),
        active: true,
      });
      if (!result.ok) {
        setFlashTone("err");
        setSavedFlash(result.error || "Could not save — try again");
        return;
      }
      setFlashTone("ok");
      setSavedFlash("Saved");
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  }

  function saveAdd() {
    const name = draftName.trim();
    if (!name) return;
    const id = addLoginPerson({
      name,
      primaryRole: draftRole,
      permissions:
        draftPerms.length > 0
          ? draftPerms
          : defaultPermissionsForRole(draftRole),
      passcode: draftPass.trim(),
    });
    if (id) {
      setSavedFlash("Added");
      setAdding(false);
      setDraftName("");
      setDraftPass("");
    }
  }

  function deactivate(id: string) {
    const person = people.find((p) => p.id === id);
    if (!person || isOwnerPerson(person)) {
      return;
    }
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Remove ${person.name} from login? They will no longer appear on home.`,
      )
    ) {
      return;
    }
    removeLoginPerson(id);
    if (editingId === id) cancelForm();
  }

  return (
    <>
      <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--garden-deep)]">
        Manage Staff
      </h2>
      <p className="text-sm text-[var(--garden-ink)]/55">
        People, primary role, area access, and passcodes. Owner (Milan) keeps
        every page — set or change his passcode here.
      </p>

      {savedFlash ? (
        <p
          className={cn(
            "text-center text-[11px]",
            flashTone === "err"
              ? "text-amber-800"
              : "text-[var(--garden-leaf)]",
          )}
        >
          {savedFlash}
        </p>
      ) : null}

      <ul className="space-y-2">
        {people
          .filter((p) => p.active || p.primaryRole === "owner")
          .map((person) => {
            const isOwner = isOwnerPerson(person);
            const editing = editingId === person.id;
            return (
              <li
                key={person.id}
                className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10"
              >
                {!editing ? (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--garden-deep)]">
                          {person.name}
                        </p>
                        <p className="text-xs text-[var(--garden-ink)]/50">
                          {isOwner
                            ? `Owner · all areas · ${
                                person.passcode.trim()
                                  ? "passcode set"
                                  : "passcode not set"
                              }`
                            : `${ROLE_LABEL[person.primaryRole as Exclude<AuthRole, "owner">] ?? person.primaryRole} · ${
                                person.passcode.trim()
                                  ? "passcode set"
                                  : "passcode not set"
                              }`}
                        </p>
                        {!isOwner ? (
                          <p className="mt-1 text-[11px] text-[var(--garden-ink)]/45">
                            Access:{" "}
                            {person.permissions
                              .map((a) => AREA_PERMISSION_LABELS[a])
                              .join(" · ") || "none"}
                          </p>
                        ) : (
                          <p className="mt-1 text-[11px] text-[var(--garden-ink)]/45">
                            Access: all areas (locked)
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-col gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(person)}
                          className="rounded-xl bg-[var(--garden-fog)] px-3 py-2 text-xs font-semibold text-[var(--garden-deep)]"
                        >
                          Edit
                        </button>
                        {!isOwner ? (
                          <button
                            type="button"
                            onClick={() => deactivate(person.id)}
                            className="rounded-xl px-3 py-2 text-xs font-semibold text-red-800"
                          >
                            Remove
                          </button>
                        ) : (
                          <span className="rounded-full bg-[var(--garden-gold)]/80 px-2.5 py-1 text-center text-[10px] font-semibold text-[var(--garden-deep)]">
                            Owner
                          </span>
                        )}
                      </div>
                    </div>
                  </>
                ) : isOwner ? (
                  <OwnerPasscodeForm
                    draftPass={draftPass}
                    onPass={setDraftPass}
                    onSave={saveEdit}
                    onCancel={cancelForm}
                    saving={saving}
                  />
                ) : (
                  <PersonForm
                    draftName={draftName}
                    draftRole={draftRole}
                    draftPerms={draftPerms}
                    draftPass={draftPass}
                    onName={setDraftName}
                    onRole={(role) => {
                      setDraftRole(role);
                      setDraftPerms(defaultPermissionsForRole(role));
                    }}
                    onTogglePerm={togglePerm}
                    onPass={setDraftPass}
                    onSave={saveEdit}
                    onCancel={cancelForm}
                    saveLabel="Save person"
                    saving={saving}
                  />
                )}
              </li>
            );
          })}
      </ul>

      {adding ? (
        <div className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
          <p className="font-semibold text-[var(--garden-deep)]">Add person</p>
          <div className="mt-3">
            <PersonForm
              draftName={draftName}
              draftRole={draftRole}
              draftPerms={draftPerms}
              draftPass={draftPass}
              onName={setDraftName}
              onRole={(role) => {
                setDraftRole(role);
                setDraftPerms(defaultPermissionsForRole(role));
              }}
              onTogglePerm={togglePerm}
              onPass={setDraftPass}
              onSave={saveAdd}
              onCancel={cancelForm}
              saveLabel="Add person"
            />
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={startAdd}
          className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
        >
          Add person
        </button>
      )}
    </>
  );
}

function OwnerPasscodeForm({
  draftPass,
  onPass,
  onSave,
  onCancel,
  saving,
}: {
  draftPass: string;
  onPass: (v: string) => void;
  onSave: () => void;
  onCancel: () => void;
  saving?: boolean;
}) {
  return (
    <div className="space-y-3">
      <p className="font-semibold text-[var(--garden-deep)]">Milan Lopchan</p>
      <p className="text-xs text-[var(--garden-ink)]/50">
        Owner · name, role, and full access stay locked. Set or change the
        Owner passcode only.
      </p>
      <label className="block text-[11px] text-[var(--garden-ink)]/50">
        Owner passcode
        {!draftPass.trim() ? (
          <span className="ml-1 text-[10px] text-amber-700/80">
            (empty · first Owner tap will create one)
          </span>
        ) : null}
        <input
          type="password"
          autoComplete="new-password"
          value={draftPass}
          onChange={(e) => onPass(e.target.value)}
          disabled={saving}
          placeholder="Set Owner passcode"
          className="mt-1 h-11 w-full rounded-xl border border-[var(--garden-leaf)]/15 px-3 text-sm font-semibold text-[var(--garden-deep)] disabled:opacity-60"
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="flex min-h-12 items-center justify-center rounded-xl bg-[var(--garden-fog)] text-sm font-semibold disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className="flex min-h-12 items-center justify-center rounded-xl bg-[var(--garden-deep)] text-sm font-semibold text-white disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save passcode"}
        </button>
      </div>
    </div>
  );
}

function PersonForm({
  draftName,
  draftRole,
  draftPerms,
  draftPass,
  onName,
  onRole,
  onTogglePerm,
  onPass,
  onSave,
  onCancel,
  saveLabel,
  saving,
}: {
  draftName: string;
  draftRole: Exclude<AuthRole, "owner">;
  draftPerms: AreaPermission[];
  draftPass: string;
  onName: (v: string) => void;
  onRole: (v: Exclude<AuthRole, "owner">) => void;
  onTogglePerm: (a: AreaPermission) => void;
  onPass: (v: string) => void;
  onSave: () => void;
  onCancel: () => void;
  saving?: boolean;
  saveLabel: string;
}) {
  return (
    <div className="space-y-3">
      <label className="block text-[11px] text-[var(--garden-ink)]/50">
        Display name
        <input
          value={draftName}
          onChange={(e) => onName(e.target.value)}
          className="mt-1 h-11 w-full rounded-xl border border-[var(--garden-leaf)]/15 px-3 text-sm font-semibold text-[var(--garden-deep)]"
          placeholder="Name"
        />
      </label>
      <label className="block text-[11px] text-[var(--garden-ink)]/50">
        Primary role (home button)
        <select
          value={draftRole}
          onChange={(e) =>
            onRole(e.target.value as Exclude<AuthRole, "owner">)
          }
          className="mt-1 h-11 w-full rounded-xl border border-[var(--garden-leaf)]/15 px-3 text-sm font-semibold text-[var(--garden-deep)]"
        >
          {ROLE_OPTIONS.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </select>
      </label>
      <div>
        <p className="text-[11px] text-[var(--garden-ink)]/50">
          Area access
        </p>
        <div className="mt-2 space-y-2">
          {ALL_AREA_PERMISSIONS.map((area) => (
            <label
              key={area}
              className="flex min-h-11 items-center gap-3 rounded-xl bg-[var(--garden-fog)]/70 px-3 text-sm text-[var(--garden-deep)]"
            >
              <input
                type="checkbox"
                checked={draftPerms.includes(area)}
                onChange={() => onTogglePerm(area)}
                className="h-4 w-4 accent-[var(--garden-deep)]"
              />
              <span className="font-medium">
                {AREA_PERMISSION_LABELS[area]}
              </span>
            </label>
          ))}
        </div>
        {draftPerms.length === 0 ? (
          <p className="mt-1 text-[11px] text-amber-800">
            Pick at least one area (or primary role default is used on save).
          </p>
        ) : null}
      </div>
      <label className="block text-[11px] text-[var(--garden-ink)]/50">
        Passcode
        {!draftPass.trim() ? (
          <span className="ml-1 text-[10px] text-amber-700/80">
            (empty · cannot login)
          </span>
        ) : null}
        <input
          type="password"
          autoComplete="new-password"
          value={draftPass}
          onChange={(e) => onPass(e.target.value)}
          placeholder="Set passcode"
          className="mt-1 h-11 w-full rounded-xl border border-[var(--garden-leaf)]/15 px-3 text-sm font-semibold text-[var(--garden-deep)]"
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="flex min-h-12 items-center justify-center rounded-xl bg-[var(--garden-fog)] text-sm font-semibold disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!draftName.trim() || saving}
          onClick={onSave}
          className={cn(
            "flex min-h-12 items-center justify-center rounded-xl bg-[var(--garden-deep)] text-sm font-semibold text-white",
            (!draftName.trim() || saving) && "opacity-60",
          )}
        >
          {saving ? "Saving…" : saveLabel}
        </button>
      </div>
    </div>
  );
}
