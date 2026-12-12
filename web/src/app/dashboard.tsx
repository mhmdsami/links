"use client";

import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Link2,
  Loader2,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useDeferredValue, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/logo";
import { SignOutButton } from "@/components/sign-out-button";
import { ApiError, linksApi, shortUrl } from "@/lib/api";
import { formatCount, formatDate } from "@/lib/format";
import type { SessionUser, Link } from "@/lib/types";
import { createLinkSchema, firstError, updateLinkSchema } from "@/lib/validation";
import { cn } from "@/lib/utils";

type FieldErrors = { url?: string; code?: string };

const PAGE_SIZE = 25;

export function Dashboard({ user }: { user: SessionUser }) {
  const router = useRouter();

  const [links, setLinks] = useState<Link[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const [creating, setCreating] = useState(false);
  const [url, setUrl] = useState("");
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const [copied, setCopied] = useState<string | null>(null);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editUrl, setEditUrl] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingCode, setDeletingCode] = useState<string | null>(null);
  const [confirmingCode, setConfirmingCode] = useState<string | null>(null);
  const [busyCode, setBusyCode] = useState<string | null>(null);

  const handleUnauthorized = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 401) {
        router.replace("/login");
        router.refresh();
        return true;
      }
      return false;
    },
    [router],
  );

  const load = useCallback(
    async (nextPage: number, search: string) => {
      setLoading(true);
      setLoadError(null);
      try {
        const result = await linksApi.list({
          limit: PAGE_SIZE,
          offset: (nextPage - 1) * PAGE_SIZE,
          q: search,
        });
        setLinks(result.data);
        setTotal(result.pagination.total);
      } catch (error) {
        if (handleUnauthorized(error)) return;
        setLoadError(error instanceof Error ? error.message : "Could not load links.");
      } finally {
        setLoading(false);
      }
    },
    [handleUnauthorized],
  );

  useEffect(() => {
    void load(page, deferredQuery);
  }, [load, page, deferredQuery]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      event.preventDefault();
      searchRef.current?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function openCreate() {
    setFormError(null);
    setErrors({});
    dialogRef.current?.showModal();
  }

  function closeCreate() {
    if (!creating) dialogRef.current?.close();
  }

  async function submitCreate() {
    setFormError(null);

    const parsed = createLinkSchema.safeParse({ url, code });
    if (!parsed.success) {
      const fieldErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if ((key === "url" || key === "code") && !fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    setCreating(true);
    try {
      await linksApi.create(parsed.data);
      dialogRef.current?.close();
      setUrl("");
      setCode("");
      if (page === 1) {
        await load(1, deferredQuery);
      } else {
        setPage(1);
      }
    } catch (error) {
      if (handleUnauthorized(error)) return;
      if (error instanceof ApiError && error.status === 409) {
        setErrors({ code: "That code is already taken. Pick another one." });
      } else {
        setFormError(error instanceof Error ? error.message : "Could not create the link.");
      }
    } finally {
      setCreating(false);
    }
  }

  async function copy(linkCode: string) {
    try {
      await navigator.clipboard.writeText(shortUrl(linkCode));
      setCopied(linkCode);
      window.setTimeout(() => setCopied((current) => (current === linkCode ? null : current)), 1600);
    } catch {
      setActionError("Clipboard access was denied.");
    }
  }

  function startEdit(link: Link) {
    setEditingCode(link.code);
    setEditUrl(link.url);
    setEditError(null);
    setConfirmingCode(null);
  }

  async function saveEdit(linkCode: string) {
    setEditError(null);
    const parsed = updateLinkSchema.safeParse({ url: editUrl });
    if (!parsed.success) {
      setEditError(firstError(parsed.error));
      return;
    }

    setSaving(true);
    setBusyCode(linkCode);
    try {
      await linksApi.update(linkCode, parsed.data.url);
      setLinks((current) =>
        current.map((link) => (link.code === linkCode ? { ...link, url: parsed.data.url } : link)),
      );
      setEditingCode(null);
    } catch (error) {
      if (handleUnauthorized(error)) return;
      setEditError(error instanceof Error ? error.message : "Could not update the link.");
    } finally {
      setSaving(false);
      setBusyCode(null);
    }
  }

  async function remove(linkCode: string) {
    setDeletingCode(linkCode);
    setBusyCode(linkCode);
    try {
      await linksApi.remove(linkCode);
      setConfirmingCode(null);
      if (links.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        await load(page, deferredQuery);
      }
    } catch (error) {
      if (handleUnauthorized(error)) return;
      setActionError(error instanceof Error ? error.message : "Could not delete the link.");
    } finally {
      setDeletingCode(null);
      setBusyCode(null);
    }
  }

  function clearSearch() {
    setQuery("");
    setPage(1);
    searchRef.current?.focus();
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const firstRow = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastRow = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto flex h-14 w-full max-w-4xl items-center justify-between gap-4 px-5 sm:px-8">
          <Logo />
          <div className="flex min-w-0 items-center gap-4">
            <span className="hidden max-w-[220px] truncate text-[13px] text-muted-foreground sm:inline">
              {user.email}
            </span>
            <SignOutButton compact />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-5 py-8 sm:px-8 sm:py-12">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h1 className="page-title">Links</h1>
            <p className="mt-1.5 text-[13px] text-muted-foreground">
              {query
                ? `${formatCount(total)} ${total === 1 ? "match" : "matches"}`
                : `${formatCount(total)} ${total === 1 ? "link" : "links"}`}
            </p>
          </div>
          <Button onClick={openCreate}>New link</Button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={searchRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                clearSearch();
                event.currentTarget.blur();
              }
            }}
            placeholder="Search by code or destination"
            aria-label="Search links"
            className="h-10 pl-9 pr-16"
          />
          <div className="absolute right-2.5 top-1/2 flex -translate-y-1/2 items-center">
            {query ? (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear search"
                className="flex size-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            ) : (
              <kbd className="pointer-events-none hidden rounded border border-border bg-background/60 px-1.5 py-0.5 font-mono text-[10px] leading-4 text-muted-foreground sm:block">
                /
              </kbd>
            )}
          </div>
        </div>

        {actionError && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[13px] text-destructive"
          >
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span className="flex-1">{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              aria-label="Dismiss"
              className="text-destructive/70 transition-colors hover:text-destructive"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}

        <div className="mt-4">
          {loadError ? (
            <div className="flex flex-col items-center rounded-lg border border-destructive/40 bg-destructive/5 px-6 py-16 text-center">
              <AlertCircle className="size-5 text-destructive" aria-hidden />
              <p className="mt-4 text-sm font-medium">Could not load links</p>
              <p className="mt-1 max-w-md text-[13px] text-muted-foreground">{loadError}</p>
              <Button variant="outline" size="sm" className="mt-5" onClick={() => void load(page, deferredQuery)}>
                Retry
              </Button>
            </div>
          ) : loading ? (
            <div className="overflow-hidden rounded-lg border border-border bg-card shadow-card">
              <div className="flex h-9 items-center gap-8 border-b border-border px-4">
                {["w-10", "w-24", "w-10", "w-14", "w-12"].map((width, index) => (
                  <div key={index} className={cn("h-2 animate-pulse rounded bg-white/5", width)} />
                ))}
              </div>
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="flex h-[45px] items-center gap-8 border-b border-border/80 px-4 last:border-b-0">
                  <div className="h-3 w-20 animate-pulse rounded bg-white/5" />
                  <div className="h-3 flex-1 animate-pulse rounded bg-white/5" />
                  <div className="h-3 w-8 animate-pulse rounded bg-white/5" />
                  <div className="h-3 w-16 animate-pulse rounded bg-white/5" />
                </div>
              ))}
            </div>
          ) : links.length === 0 ? (
            query ? (
              <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-16 text-center">
                <div className="flex size-12 items-center justify-center rounded-lg border border-border bg-card shadow-card">
                  <Search className="size-5 text-muted-foreground" aria-hidden />
                </div>
                <p className="mt-4 text-sm font-medium">No matches</p>
                <p className="mt-1 max-w-xs text-[13px] text-muted-foreground [overflow-wrap:anywhere]">
                  Nothing matches <span className="text-foreground/80">“{query}”</span>.
                </p>
                <Button variant="outline" size="sm" className="mt-5" onClick={clearSearch}>
                  Clear search
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center rounded-lg border border-dashed border-border px-6 py-16 text-center">
                <div className="flex size-12 items-center justify-center rounded-lg border border-border bg-card shadow-card">
                  <Link2 className="size-5 text-muted-foreground" aria-hidden />
                </div>
                <p className="mt-4 text-sm font-medium">No links yet</p>
                <p className="mt-1 max-w-xs text-[13px] text-muted-foreground">
                  Create a short link to get started.
                </p>
                <Button size="sm" className="mt-5" onClick={openCreate}>
                  New link
                </Button>
              </div>
            )
          ) : (
                        <div className="overflow-hidden rounded-lg border border-border bg-card shadow-card">
              <div className="hidden grid-cols-[minmax(0,1fr)_64px_96px_88px] items-center gap-4 border-b border-border px-4 py-2.5 text-[11px] text-muted-foreground sm:grid">
                <span>link</span>
                <span className="text-right">clicks</span>
                <span>created</span>
                <span className="text-right">actions</span>
              </div>
              <div className="divide-y divide-border/80">
                {links.map((link) => {
                  const isEditing = editingCode === link.code;
                  const isBusy = busyCode === link.code;

                  return (
                    <div
                      key={link.id}
                      className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 transition-colors hover:bg-white/[0.025] sm:grid-cols-[minmax(0,1fr)_64px_96px_88px]"
                    >
                      <div className="min-w-0 flex-1">
                        {isEditing ? (
                          <div className="space-y-1.5">
                            <Input
                              value={editUrl}
                              onChange={(event) => {
                                setEditUrl(event.target.value);
                                setEditError(null);
                              }}
                              onKeyDown={(event) => {
                                if (event.key === "Enter") void saveEdit(link.code);
                                if (event.key === "Escape") setEditingCode(null);
                              }}
                              autoFocus
                              aria-label={`Destination for ${link.code}`}
                            />
                            {editError && <p className="text-[12px] text-destructive">{editError}</p>}
                          </div>
                        ) : (
                          <>
                            <span className="block truncate font-mono text-[13px] text-foreground">/{link.code}</span>
                            <a
                              href={link.url}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="mt-0.5 block truncate font-mono text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                              title={link.url}
                            >
                              {link.url}
                            </a>
                          </>
                        )}
                      </div>
                      <span className="hidden text-right text-[12px] tabular-nums text-muted-foreground sm:block">
                        {formatCount(link.clicks ?? 0)}
                      </span>
                      <span className="hidden text-[12px] text-muted-foreground sm:block">
                        {formatDate(link.createdAt)}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        {isEditing ? (
                          <>
                            <Button
                              size="sm"
                              onClick={() => void saveEdit(link.code)}
                              disabled={saving || isBusy}
                              aria-label={`Save ${link.code}`}
                            >
                              {saving && isBusy ? (
                                <Loader2 className="animate-spin" aria-hidden />
                              ) : (
                                <Check aria-hidden />
                              )}
                              Save
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-8 rounded-lg"
                              onClick={() => setEditingCode(null)}
                              disabled={saving}
                              aria-label="Cancel edit"
                            >
                              <X aria-hidden />
                            </Button>
                          </>
                        ) : confirmingCode === link.code ? (
                          <>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => void remove(link.code)}
                              disabled={deletingCode === link.code}
                            >
                              {deletingCode === link.code ? (
                                <Loader2 className="animate-spin" aria-hidden />
                              ) : (
                                <Trash2 aria-hidden />
                              )}
                              Delete
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-8 rounded-lg"
                              onClick={() => setConfirmingCode(null)}
                              disabled={deletingCode === link.code}
                              aria-label="Cancel delete"
                            >
                              <X aria-hidden />
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => void copy(link.code)}
                              aria-label={copied === link.code ? "Copied" : `Copy short link for ${link.code}`}
                              title="Copy short link"
                              className={cn("size-8 rounded-lg", copied === link.code && "text-primary")}
                            >
                              {copied === link.code ? <Check aria-hidden /> : <Copy aria-hidden />}
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-8 rounded-lg"
                              onClick={() => startEdit(link)}
                              aria-label={`Edit ${link.code}`}
                              title="Edit destination"
                            >
                              <Pencil aria-hidden />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => {
                                setConfirmingCode(link.code);
                                setEditingCode(null);
                              }}
                              aria-label={`Delete ${link.code}`}
                              title="Delete link"
                              className="size-8 rounded-lg hover:text-destructive"
                            >
                              <Trash2 aria-hidden />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {totalPages > 1 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[12px] text-muted-foreground">
              Showing {firstRow}–{lastRow} of {total}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page <= 1 || loading}
              >
                <ChevronLeft aria-hidden />
                Previous
              </Button>
              <span className="text-[12px] tabular-nums text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                disabled={page >= totalPages || loading}
              >
                Next
                <ChevronRight aria-hidden />
              </Button>
            </div>
          </div>
        )}
      </main>

      <dialog
        ref={dialogRef}
        onClick={(event) => {
          if (event.target === dialogRef.current) closeCreate();
        }}
        onCancel={(event) => {
          if (creating) event.preventDefault();
        }}
        className="fixed inset-0 m-auto h-fit w-[min(480px,calc(100vw-2rem))] rounded-lg border border-border bg-card p-0 text-foreground shadow-overlay"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <span className="text-sm font-semibold">New link</span>
          <button
            type="button"
            onClick={closeCreate}
            disabled={creating}
            aria-label="Close"
            className="text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
          >
            <X className="size-4" />
          </button>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submitCreate();
          }}
          className="grid gap-4 p-5"
        >
          <div className="grid gap-1.5">
            <Label htmlFor="destination">Destination URL</Label>
            <Input
              id="destination"
              inputMode="url"
              placeholder="https://example.com/some/long/path"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                setErrors((current) => ({ ...current, url: undefined }));
              }}
              aria-invalid={Boolean(errors.url)}
              aria-describedby={errors.url ? "destination-error" : undefined}
              autoComplete="url"
              autoFocus
            />
            {errors.url && (
              <p id="destination-error" className="text-[12px] text-destructive">
                {errors.url}
              </p>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="short-code">Short code</Label>
            <Input
              id="short-code"
              placeholder="launch"
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
                setErrors((current) => ({ ...current, code: undefined }));
              }}
              aria-invalid={Boolean(errors.code)}
              aria-describedby={errors.code ? "short-code-error" : undefined}
              autoComplete="off"
              spellCheck={false}
              className="font-mono"
            />
            {errors.code && (
              <p id="short-code-error" className="text-[12px] text-destructive">
                {errors.code}
              </p>
            )}
          </div>

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-[13px] text-destructive"
            >
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={closeCreate} disabled={creating}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void submitCreate()} disabled={creating}>
              {creating ? <Loader2 className="animate-spin" aria-hidden /> : null}
              Create
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
