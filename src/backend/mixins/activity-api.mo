import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import Common "../types/common";
import Access "../types/access";
import Activity "../types/activity";
import ActivityLib "../lib/activity";

/// Activity Log endpoints. The five updates record the caller's own sign-in,
/// page views, heartbeats, page ends and sign-out; the four queries read the
/// log and are Managing-Partner-only, enforced in the backend.
mixin (
  accessGrants : Map.Map<Principal, Access.AccessGrant>,
  activitySessions : Map.Map<Activity.SessionId, Activity.ActivitySession>,
  activityPageVisits : Map.Map<Activity.PageVisitId, Activity.ActivityPageVisit>,
  counters : { var nextActivitySessionId : Nat; var nextActivityPageVisitId : Nat },
) {
  /// Start a session for the signed-in caller and return its id.
  public shared ({ caller }) func startActivitySession() : async Activity.SessionId {
    ActivityLib.startSession(
      activitySessions,
      counters,
      accessGrants,
      caller,
      Time.now(),
    );
  };

  /// Start a page visit within a session and return its id.
  public shared ({ caller }) func startActivityPageView(
    sessionId : Activity.SessionId,
    pageName : Text,
    recordLabel : ?Text,
  ) : async Activity.PageVisitId {
    ActivityLib.startPageVisit(
      activitySessions,
      activityPageVisits,
      counters,
      accessGrants,
      caller,
      sessionId,
      pageName,
      recordLabel,
      Time.now(),
    );
  };

  /// Record a heartbeat for the caller's open session and page visit.
  public shared ({ caller }) func activityHeartbeat(
    sessionId : Activity.SessionId,
    pageVisitId : Activity.PageVisitId,
  ) : async () {
    ActivityLib.heartbeat(
      activitySessions,
      activityPageVisits,
      accessGrants,
      caller,
      sessionId,
      pageVisitId,
      Time.now(),
    );
  };

  /// End a page visit, storing its duration.
  public shared ({ caller }) func endActivityPageView(
    sessionId : Activity.SessionId,
    pageVisitId : Activity.PageVisitId,
  ) : async () {
    ActivityLib.endPageVisit(
      activitySessions,
      activityPageVisits,
      accessGrants,
      caller,
      sessionId,
      pageVisitId,
      Time.now(),
    );
  };

  /// Sign the caller out: end the open page visit and close the session.
  public shared ({ caller }) func endActivitySession(
    sessionId : Activity.SessionId,
  ) : async () {
    ActivityLib.signOut(
      activitySessions,
      activityPageVisits,
      accessGrants,
      caller,
      sessionId,
      Time.now(),
    );
  };

  /// The people currently online (active in the last 3 minutes). Managing
  /// Partner only.
  public query ({ caller }) func listActivityOnlineNow() : async [Activity.OnlineUserView] {
    ActivityLib.listOnlineNow(activitySessions, accessGrants, caller, Time.now());
  };

  /// The filtered sessions list, newest first, paginated. Managing Partner only.
  public query ({ caller }) func listActivitySessions(
    filter : Activity.SessionFilter,
    offset : Nat,
    limit : Nat,
  ) : async Activity.SessionPage {
    ActivityLib.listSessions(activitySessions, accessGrants, caller, filter, offset, limit);
  };

  /// One session's page visits, oldest first. Managing Partner only.
  public query ({ caller }) func listActivitySessionPageVisits(
    sessionId : Activity.SessionId,
  ) : async [Activity.PageVisitView] {
    ActivityLib.listSessionPageVisits(activityPageVisits, accessGrants, caller, sessionId);
  };

  /// The CSV rows for the filtered sessions, newest first. Managing Partner only.
  public query ({ caller }) func exportActivitySessionsCsv(
    filter : Activity.SessionFilter,
  ) : async [Activity.CsvRow] {
    ActivityLib.exportSessionsCsv(activitySessions, accessGrants, caller, filter);
  };
};
