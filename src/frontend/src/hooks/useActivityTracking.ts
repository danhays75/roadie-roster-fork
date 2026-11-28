import { type PageVisitId, type SessionId, createActor } from "@/backend";
import { useActor } from "@caffeineai/core-infrastructure";
import { useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

/** How often a heartbeat is sent while the tab is visible. */
const HEARTBEAT_MS = 60_000;

/** A page the tracker should record: its human-readable name and record label. */
export interface TrackedPage {
  pageName: string;
  recordLabel: string | null;
}

/**
 * Map a router pathname onto the human-readable page name and the record viewed
 * (for example which roadie's profile, which leader, which event). The names are
 * stable English identifiers stored in the log; the Activity Log renders them
 * through the copy dictionary so they read naturally in either language.
 */
export function describeRoute(pathname: string): TrackedPage {
  const segments = pathname.split("/").filter(Boolean);
  const [root, id] = segments;
  switch (root) {
    case undefined:
      return { pageName: "Today", recordLabel: null };
    case "today":
      return { pageName: "Today", recordLabel: null };
    case "dashboard":
      return { pageName: "Dashboard", recordLabel: null };
    case "roster":
      return id
        ? { pageName: "Roadie profile", recordLabel: id }
        : { pageName: "Roster", recordLabel: null };
    case "my-profile":
      return { pageName: "My profile", recordLabel: null };
    case "approvals":
      return { pageName: "Approve new hires", recordLabel: null };
    case "admin":
      return { pageName: "Admin", recordLabel: null };
    case "kiosk":
      return { pageName: "Kiosk", recordLabel: null };
    case "export":
      return { pageName: "Export", recordLabel: null };
    case "gift-bags":
      return { pageName: "Gift Bags", recordLabel: null };
    case "leaders":
      return id
        ? { pageName: "Leader profile", recordLabel: id }
        : { pageName: "Leaders", recordLabel: null };
    case "groups":
      return { pageName: "Groups", recordLabel: null };
    case "orientation":
      return { pageName: "Orientation", recordLabel: null };
    case "opening-questions":
      return { pageName: "Opening Qs", recordLabel: null };
    case "uniforms":
      return { pageName: "Uniforms", recordLabel: null };
    case "leader-talks":
      return { pageName: "Leader talks", recordLabel: null };
    case "events":
      return id
        ? { pageName: "Event", recordLabel: id }
        : { pageName: "Events", recordLabel: null };
    default:
      return { pageName: root, recordLabel: id ?? null };
  }
}

/**
 * Track a signed-in registered user's activity: open a session on sign-in,
 * record each page opened with its name and the record viewed, send a heartbeat
 * about every 60 seconds while the tab is visible, and end the page visit on a
 * route change and the session on sign-out, tab hide or close.
 *
 * `enabled` must be true only for a signed-in registered user. Kiosk visitors
 * who are not signed in never mount this hook, so they are never tracked. Every
 * call is best effort: a failed write is swallowed so tracking never breaks the
 * app.
 */
export function useActivityTracking(enabled: boolean): void {
  const { actor } = useActor(createActor);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const sessionRef = useRef<SessionId | null>(null);
  const visitRef = useRef<PageVisitId | null>(null);
  const startingRef = useRef(false);

  // Start the session once the actor is ready and tracking is enabled.
  useEffect(() => {
    if (!enabled || !actor) return;
    let cancelled = false;
    if (sessionRef.current !== null || startingRef.current) return;
    startingRef.current = true;
    actor
      .startActivitySession()
      .then((id) => {
        if (cancelled) {
          void actor.endActivitySession(id).catch(() => {});
          return;
        }
        sessionRef.current = id;
      })
      .catch(() => {})
      .finally(() => {
        startingRef.current = false;
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, actor]);

  // Record each page opened, ending the previous visit first.
  useEffect(() => {
    if (!enabled || !actor) return;
    let cancelled = false;
    const { pageName, recordLabel } = describeRoute(pathname);
    const open = async () => {
      const sessionId = sessionRef.current;
      if (sessionId === null) return;
      const previous = visitRef.current;
      if (previous !== null) {
        visitRef.current = null;
        await actor.endActivityPageView(sessionId, previous).catch(() => {});
      }
      const visitId = await actor
        .startActivityPageView(sessionId, pageName, recordLabel)
        .catch(() => null);
      if (!cancelled && visitId !== null) visitRef.current = visitId;
    };
    void open();
    return () => {
      cancelled = true;
    };
  }, [enabled, actor, pathname]);

  // Heartbeat while the tab is visible.
  useEffect(() => {
    if (!enabled || !actor) return;
    const timer = window.setInterval(() => {
      const sessionId = sessionRef.current;
      const visitId = visitRef.current;
      if (sessionId === null || visitId === null) return;
      if (document.visibilityState !== "visible") return;
      void actor.activityHeartbeat(sessionId, visitId).catch(() => {});
    }, HEARTBEAT_MS);
    return () => window.clearInterval(timer);
  }, [enabled, actor]);

  // End the page visit when the tab is hidden, and the session when it closes.
  useEffect(() => {
    if (!enabled || !actor) return;
    const onVisibility = () => {
      const sessionId = sessionRef.current;
      const visitId = visitRef.current;
      if (document.visibilityState === "hidden") {
        if (sessionId !== null && visitId !== null) {
          visitRef.current = null;
          void actor.endActivityPageView(sessionId, visitId).catch(() => {});
        }
      }
    };
    const onPageHide = () => {
      const sessionId = sessionRef.current;
      if (sessionId !== null) {
        sessionRef.current = null;
        void actor.endActivitySession(sessionId).catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [enabled, actor]);
}
