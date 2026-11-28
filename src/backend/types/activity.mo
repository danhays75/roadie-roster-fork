import Common "common";

/// Activity Log types. The backend records, per signed-in user, one session per
/// sign-in and one page visit per page opened. Only the Managing Partner may
/// read them; nobody may edit or delete them from the UI. Entries older than
/// 180 days are dropped automatically.
module {
  /// Identifier for an activity session.
  public type SessionId = Nat;

  /// Identifier for an activity page visit.
  public type PageVisitId = Nat;

  /// A stored activity session: one per sign-in. `displayName` and `role` are
  /// captured at sign-in time so the log stays accurate after a role change.
  /// `signedOutAt` is null while the session is open; `lastHeartbeatAt` is the
  /// most recent heartbeat (session or page) and drives the 3-minute idle close.
  /// `totalDurationNs` is the session's stored duration in nanoseconds.
  public type ActivitySession = {
    id : SessionId;
    principal : Principal;
    displayName : Text;
    role : Common.Role;
    signedInAt : Common.Timestamp;
    signedOutAt : ?Common.Timestamp;
    lastHeartbeatAt : Common.Timestamp;
    totalDurationNs : Int;
    pageCount : Nat;
  };

  /// A stored activity page visit: one per page opened within a session.
  /// `recordLabel` names the record viewed (for example a roadie's name), or is
  /// null when the page has no specific record. `endedAt` is null while the
  /// visit is open; `durationNs` is the visit's stored duration in nanoseconds.
  public type ActivityPageVisit = {
    id : PageVisitId;
    sessionId : SessionId;
    pageName : Text;
    recordLabel : ?Text;
    startedAt : Common.Timestamp;
    lastHeartbeatAt : Common.Timestamp;
    endedAt : ?Common.Timestamp;
    durationNs : Int;
  };

  /// A session row for the Activity Log sessions list: person, role, sign-in,
  /// sign-out, total time and number of pages viewed.
  public type SessionView = {
    id : SessionId;
    principal : Principal;
    displayName : Text;
    role : Common.Role;
    signedInAt : Common.Timestamp;
    signedOutAt : ?Common.Timestamp;
    totalDurationNs : Int;
    pageCount : Nat;
  };

  /// A page-visit row shown when a session is opened: page name, the record
  /// viewed if any, start time and time spent on the page.
  public type PageVisitView = {
    id : PageVisitId;
    pageName : Text;
    recordLabel : ?Text;
    startedAt : Common.Timestamp;
    durationNs : Int;
  };

  /// A person currently online (active in the last 3 minutes).
  public type OnlineUserView = {
    principal : Principal;
    displayName : Text;
    role : Common.Role;
    signedInAt : Common.Timestamp;
    lastHeartbeatAt : Common.Timestamp;
  };

  /// Filters for the sessions list and the CSV export. `principal` limits to
  /// one person, `role` to one role, and `fromDay`/`toDay` to a store-local
  /// calendar date range (UTC-midnight date-only timestamps, inclusive).
  public type SessionFilter = {
    principal : ?Principal;
    role : ?Common.Role;
    fromDay : ?Common.DateOnly;
    toDay : ?Common.DateOnly;
  };

  /// One page of the filtered sessions list, newest first.
  public type SessionPage = {
    sessions : [SessionView];
    total : Nat;
  };

  /// One CSV row for the filtered sessions export.
  public type CsvRow = {
    displayName : Text;
    role : Text;
    signedInAt : Common.Timestamp;
    signedOutAt : ?Common.Timestamp;
    totalDurationNs : Int;
    pageCount : Nat;
  };
};
