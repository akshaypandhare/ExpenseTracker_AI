"use client";

import { useMemo, useState } from "react";
import { Button, FieldLabel, FieldSelect, TextField } from "@/components/ui/fields";
import { Panel, PanelTitle } from "@/components/ui/panel";

type CategoryNode = {
  id: string;
  name: string;
  color: string | null;
  parentId: string | null;
  isActive: boolean;
  children: CategoryNode[];
};

export function CategoriesClient({
  initialTree,
}: {
  initialTree: CategoryNode[];
}) {
  const [tree, setTree] = useState(initialTree);
  const [parentName, setParentName] = useState("");
  const [childParentId, setChildParentId] = useState(initialTree[0]?.id ?? "");
  const [childName, setChildName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const parents = useMemo(() => tree, [tree]);

  async function refresh() {
    const res = await fetch("/api/categories?manage=1");
    const json = await res.json();
    if (res.ok) {
      setTree(json.tree ?? []);
      if (!childParentId && json.tree?.[0]?.id) {
        setChildParentId(json.tree[0].id);
      }
    }
  }

  async function addParent(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const res = await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: parentName }),
    });
    const json = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(json.error ?? "Could not add category");
      return;
    }
    setParentName("");
    await refresh();
  }

  async function addChild(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const res = await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: childName, parentId: childParentId }),
    });
    const json = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(json.error ?? "Could not add subcategory");
      return;
    }
    setChildName("");
    await refresh();
  }

  async function renameCategory(id: string, currentName: string) {
    const next = prompt("Rename category", currentName);
    if (!next || !next.trim() || next.trim() === currentName) return;
    const res = await fetch(`/api/categories/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: next.trim() }),
    });
    if (!res.ok) {
      const json = await res.json();
      setError(json.error ?? "Could not rename");
      return;
    }
    await refresh();
  }

  async function toggleActive(id: string, isActive: boolean) {
    const res = await fetch(`/api/categories/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive }),
    });
    if (!res.ok) {
      const json = await res.json();
      setError(json.error ?? "Could not update category");
      return;
    }
    await refresh();
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel>
          <PanelTitle
            title="Add parent category"
            subtitle="Example: Food, Travel, Shopping"
          />
          <form className="space-y-4" onSubmit={addParent}>
            <div>
              <FieldLabel htmlFor="parent-name">Name</FieldLabel>
              <TextField
                id="parent-name"
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
                placeholder="Investments"
                required
              />
            </div>
            <Button type="submit" disabled={saving}>
              Add parent
            </Button>
          </form>
        </Panel>

        <Panel>
          <PanelTitle
            title="Add subcategory"
            subtitle="Example: under Food → Cafe snacks"
          />
          <form className="space-y-4" onSubmit={addChild}>
            <div>
              <FieldLabel htmlFor="child-parent">Parent</FieldLabel>
              <FieldSelect
                id="child-parent"
                value={childParentId}
                onChange={(e) => setChildParentId(e.target.value)}
                required
              >
                {parents.map((parent) => (
                  <option key={parent.id} value={parent.id}>
                    {parent.name}
                    {!parent.isActive ? " (inactive)" : ""}
                  </option>
                ))}
              </FieldSelect>
            </div>
            <div>
              <FieldLabel htmlFor="child-name">Subcategory name</FieldLabel>
              <TextField
                id="child-name"
                value={childName}
                onChange={(e) => setChildName(e.target.value)}
                placeholder="Cafe snacks"
                required
              />
            </div>
            <Button type="submit" disabled={saving || !childParentId}>
              Add subcategory
            </Button>
          </form>
        </Panel>
      </div>

      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}

      <Panel>
        <PanelTitle
          title="Your categories"
          subtitle="Deactivate instead of delete so old expenses stay readable."
        />
        <div className="space-y-4">
          {tree.map((parent) => (
            <div
              key={parent.id}
              className="rounded-2xl bg-white/65 p-4 ring-1 ring-[var(--panel-border)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: parent.color ?? "#0F766E" }}
                  />
                  <p className="font-medium">
                    {parent.name}
                    {!parent.isActive ? (
                      <span className="ml-2 text-xs text-[var(--muted)]">
                        inactive
                      </span>
                    ) : null}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => void renameCategory(parent.id, parent.name)}
                  >
                    Rename
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => void toggleActive(parent.id, !parent.isActive)}
                  >
                    {parent.isActive ? "Deactivate" : "Activate"}
                  </Button>
                </div>
              </div>

              {parent.children.length > 0 ? (
                <ul className="mt-3 space-y-2 border-t border-[var(--panel-border)] pt-3">
                  {parent.children.map((child) => (
                    <li
                      key={child.id}
                      className="flex flex-wrap items-center justify-between gap-2"
                    >
                      <p className="text-sm text-[var(--muted)]">
                        → {child.name}
                        {!child.isActive ? " (inactive)" : ""}
                      </p>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => void renameCategory(child.id, child.name)}
                        >
                          Rename
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() =>
                            void toggleActive(child.id, !child.isActive)
                          }
                        >
                          {child.isActive ? "Deactivate" : "Activate"}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-[var(--muted)]">
                  No subcategories — this parent can be selected directly in Quick Add.
                </p>
              )}
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
