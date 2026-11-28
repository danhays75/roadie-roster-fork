import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Runtime "mo:core/Runtime";
import Common "../types/common";
import Access "../types/access";
import Activity "../types/activity";
import Auth "auth";

/// Activity Log domain logic: the pure read/write predicates plus the session
/// and page-visit recording and reading helpers. Only the Managing Partner may
/// read the log; any signed-in registered user may write their own events.
module {
  /// Nanoseconds in one day.
  let dayNs : Int = 86_400_000_000_000;

  /// A session is closed at its last heartbeat once no heartbeat has arrived
  /// for this long (3 minutes).
  let idleCloseNs : Int = 180_000_000_000;

  /// Entries older than this are dropped by the daily retention timer (180 days).
  let retentionNs : Int = 15_552_000_000_000_000;

  /// The Managing Partner-only read rule: true only when the caller's REAL,
  /// non-expired role is the Managing Partner. Never consults a demo role, so
  /// demo impersonation can never grant Activity Log access.
  public func canReadActivityLog(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    caller : Principal,
  ) : Bool {
    Auth.isRealManagingPartner(accessGrants, caller);
  };

  /// The signed-in registered-user write rule: true only when the caller is a
  /// signed-in (non-anonymous) principal holding a real, non-expired access
  /// grant. Kiosk visitors who are not signed in are never logged.
  public func canWriteActivity(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    caller : Principal,
  ) : Bool {
    if (caller.isAnonymous()) {
      return false;
    };
    switch (Auth.realRole(accessGrants, caller)) {
      case (?_) { true };
      case null { false };
    };
  };

  /// The display name for a grant: preferred name, else full name, else the
  /// principal as text.
  func displayNameFor(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    caller : Principal,
  ) : Text {
    switch (accessGrants.get(caller)) {
      case (?grant) {
        switch (grant.staffProfile) {
          case (?p) {
            switch (p.preferredName) {
              case (?preferred) {
                let trimmed = preferred.trim(#predicate(func(c : Char) : Bool { c.isWhitespace() }));
                if (trimmed.size() > 0) { trimmed } else { p.fullName };
              };
              case null { p.fullName };
            };
          };
          case null { caller.toText() };
        };
      };
      case null { caller.toText() };
    };
  };

  /// The role label for a role.
  func roleText(role : Common.Role) : Text {
    switch (role) {
      case (#admin) "admin";
      case (#managingPartner) "managingPartner";
      case (#kitchenManager) "kitchenManager";
      case (#serviceManager) "serviceManager";
      case (#storeManager) "storeManager";
      case (#trainingManager) "trainingManager";
      case (#leadership) "leadership";
      case (#visitingManager) "visitingManager";
      case (#trainer) "trainer";
      case (#kiosk) "kiosk";
      case (#integration) "integration";
    };
  };

  /// The caller's real, non-expired role, or trap when unregistered/anonymous.
  func requireWriter(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    caller : Principal,
  ) : Common.Role {
    if (not canWriteActivity(accessGrants, caller)) {
      Runtime.trap("Access denied: a signed-in registered user is required");
    };
    Auth.realRole(accessGrants, caller) ?? Runtime.trap("Access denied: a signed-in registered user is required");
  };

  /// Trap unless the caller's real role is the Managing Partner.
  func requireReader(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    caller : Principal,
  ) : () {
    if (not canReadActivityLog(accessGrants, caller)) {
      Runtime.trap("Access denied: Managing Partner role required");
    };
  };

  /// Start a session for the caller and return its id.
  public func startSession(
    sessions : Map.Map<Activity.SessionId, Activity.ActivitySession>,
    counters : { var nextActivitySessionId : Nat },
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    caller : Principal,
    now : Common.Timestamp,
  ) : Activity.SessionId {
    let role = requireWriter(accessGrants, caller);
    let id = counters.nextActivitySessionId;
    counters.nextActivitySessionId := id + 1;
    sessions.add(id, {
      id;
      principal = caller;
      displayName = displayNameFor(accessGrants, caller);
      role;
      signedInAt = now;
      signedOutAt = null;
      lastHeartbeatAt = now;
      totalDurationNs = 0;
      pageCount = 0;
    });
    id;
  };

  /// Start a page visit within a session and return its id.
  public func startPageVisit(
    sessions : Map.Map<Activity.SessionId, Activity.ActivitySession>,
    pageVisits : Map.Map<Activity.PageVisitId, Activity.ActivityPageVisit>,
    counters : { var nextActivityPageVisitId : Nat },
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    caller : Principal,
    sessionId : Activity.SessionId,
    pageName : Text,
    recordLabel : ?Text,
    now : Common.Timestamp,
  ) : Activity.PageVisitId {
    ignore requireWriter(accessGrants, caller);
    let session = sessions.get(sessionId)
      ?? Runtime.trap("Activity session not found");
    if (session.principal != caller) {
      Runtime.trap("Access denied: not your activity session");
    };
    if (session.signedOutAt != null) {
      Runtime.trap("Activity session has ended");
    };
    let id = counters.nextActivityPageVisitId;
    counters.nextActivityPageVisitId := id + 1;
    pageVisits.add(id, {
      id;
      sessionId;
      pageName;
      recordLabel;
      startedAt = now;
      lastHeartbeatAt = now;
      endedAt = null;
      durationNs = 0;
    });
    sessions.add(sessionId, {
      session with
      lastHeartbeatAt = now;
      pageCount = session.pageCount + 1;
    });
    id;
  };

  /// Record a heartbeat for the caller's open session and page visit.
  public func heartbeat(
    sessions : Map.Map<Activity.SessionId, Activity.ActivitySession>,
    pageVisits : Map.Map<Activity.PageVisitId, Activity.ActivityPageVisit>,
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    caller : Principal,
    sessionId : Activity.SessionId,
    pageVisitId : Activity.PageVisitId,
    now : Common.Timestamp,
  ) : () {
    ignore requireWriter(accessGrants, caller);
    switch (sessions.get(sessionId)) {
      case (?session) {
        if (session.principal == caller and session.signedOutAt == null) {
          sessions.add(sessionId, { session with lastHeartbeatAt = now });
        };
      };
      case null {};
    };
    switch (pageVisits.get(pageVisitId)) {
      case (?visit) {
        if (visit.sessionId == sessionId and visit.endedAt == null) {
          pageVisits.add(pageVisitId, { visit with lastHeartbeatAt = now });
        };
      };
      case null {};
    };
  };

  /// End a page visit, storing its duration.
  public func endPageVisit(
    sessions : Map.Map<Activity.SessionId, Activity.ActivitySession>,
    pageVisits : Map.Map<Activity.PageVisitId, Activity.ActivityPageVisit>,
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    caller : Principal,
    sessionId : Activity.SessionId,
    pageVisitId : Activity.PageVisitId,
    now : Common.Timestamp,
  ) : () {
    ignore requireWriter(accessGrants, caller);
    switch (sessions.get(sessionId)) {
      case (?session) {
        if (session.principal != caller) {
          Runtime.trap("Access denied: not your activity session");
        };
      };
      case null { Runtime.trap("Activity session not found") };
    };
    switch (pageVisits.get(pageVisitId)) {
      case (?visit) {
        if (visit.sessionId == sessionId and visit.endedAt == null) {
          pageVisits.add(pageVisitId, {
            visit with
            endedAt = ?now;
            durationNs = now - visit.startedAt;
          });
        };
      };
      case null {};
    };
  };

  /// Sign the caller out: end the open page visit and close the session.
  public func signOut(
    sessions : Map.Map<Activity.SessionId, Activity.ActivitySession>,
    pageVisits : Map.Map<Activity.PageVisitId, Activity.ActivityPageVisit>,
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    caller : Principal,
    sessionId : Activity.SessionId,
    now : Common.Timestamp,
  ) : () {
    ignore requireWriter(accessGrants, caller);
    switch (sessions.get(sessionId)) {
      case (?session) {
        if (session.principal != caller) {
          Runtime.trap("Access denied: not your activity session");
        };
        if (session.signedOutAt == null) {
          // End every still-open page visit of this session.
          for ((vid, visit) in pageVisits.entries()) {
            if (visit.sessionId == sessionId and visit.endedAt == null) {
              pageVisits.add(vid, {
                visit with
                endedAt = ?now;
                durationNs = now - visit.startedAt;
              });
            };
          };
          sessions.add(sessionId, {
            session with
            signedOutAt = ?now;
            lastHeartbeatAt = now;
            totalDurationNs = now - session.signedInAt;
          });
        };
      };
      case null {};
    };
  };

  /// The people currently online: sessions with a heartbeat in the last 3
  /// minutes. Managing Partner only.
  public func listOnlineNow(
    sessions : Map.Map<Activity.SessionId, Activity.ActivitySession>,
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    caller : Principal,
    now : Common.Timestamp,
  ) : [Activity.OnlineUserView] {
    requireReader(accessGrants, caller);
    let rows = sessions.values()
      .filter(func(s) = s.signedOutAt == null and now - s.lastHeartbeatAt < idleCloseNs)
      .map(func(s) = {
        principal = s.principal;
        displayName = s.displayName;
        role = s.role;
        signedInAt = s.signedInAt;
        lastHeartbeatAt = s.lastHeartbeatAt;
      })
      .toArray();
    rows.sort(func(a, b) = Int.compare(b.lastHeartbeatAt, a.lastHeartbeatAt));
  };

  /// True when a session matches the filter.
  func matchesFilter(session : Activity.ActivitySession, filter : Activity.SessionFilter) : Bool {
    let byPrincipal = switch (filter.principal) {
      case (?p) { session.principal == p };
      case null { true };
    };
    let byRole = switch (filter.role) {
      case (?r) { session.role == r };
      case null { true };
    };
    let byFrom = switch (filter.fromDay) {
      case (?from) { session.signedInAt >= from };
      case null { true };
    };
    let byTo = switch (filter.toDay) {
      case (?to) { session.signedInAt < to + dayNs };
      case null { true };
    };
    byPrincipal and byRole and byFrom and byTo;
  };

  /// The filtered sessions, newest first.
  func filteredSessions(
    sessions : Map.Map<Activity.SessionId, Activity.ActivitySession>,
    filter : Activity.SessionFilter,
  ) : [Activity.ActivitySession] {
    let rows = sessions.values()
      .filter(func(s) = matchesFilter(s, filter))
      .toArray();
    rows.sort(func(a, b) = Int.compare(b.signedInAt, a.signedInAt));
  };

  /// The filtered sessions list, newest first, paginated. Managing Partner only.
  public func listSessions(
    sessions : Map.Map<Activity.SessionId, Activity.ActivitySession>,
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    caller : Principal,
    filter : Activity.SessionFilter,
    offset : Nat,
    limit : Nat,
  ) : Activity.SessionPage {
    requireReader(accessGrants, caller);
    let all = filteredSessions(sessions, filter);
    let total = all.size();
    let page = all.values().drop(offset).take(limit).map(func(s) = {
      id = s.id;
      principal = s.principal;
      displayName = s.displayName;
      role = s.role;
      signedInAt = s.signedInAt;
      signedOutAt = s.signedOutAt;
      totalDurationNs = s.totalDurationNs;
      pageCount = s.pageCount;
    }).toArray();
    { sessions = page; total };
  };

  /// One session's page visits, oldest first. Managing Partner only.
  public func listSessionPageVisits(
    pageVisits : Map.Map<Activity.PageVisitId, Activity.ActivityPageVisit>,
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    caller : Principal,
    sessionId : Activity.SessionId,
  ) : [Activity.PageVisitView] {
    requireReader(accessGrants, caller);
    let rows = pageVisits.values()
      .filter(func(v) = v.sessionId == sessionId)
      .map(func(v) = {
        id = v.id;
        pageName = v.pageName;
        recordLabel = v.recordLabel;
        startedAt = v.startedAt;
        durationNs = v.durationNs;
      })
      .toArray();
    rows.sort(func(a, b) = Int.compare(a.startedAt, b.startedAt));
  };

  /// The CSV rows for the filtered sessions, newest first. Managing Partner only.
  public func exportSessionsCsv(
    sessions : Map.Map<Activity.SessionId, Activity.ActivitySession>,
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    caller : Principal,
    filter : Activity.SessionFilter,
  ) : [Activity.CsvRow] {
    requireReader(accessGrants, caller);
    filteredSessions(sessions, filter).map(func(s) = {
      displayName = s.displayName;
      role = roleText(s.role);
      signedInAt = s.signedInAt;
      signedOutAt = s.signedOutAt;
      totalDurationNs = s.totalDurationNs;
      pageCount = s.pageCount;
    });
  };

  /// Drop sessions and page visits older than 180 days. Called by the daily
  /// retention timer.
  public func pruneOld(
    sessions : Map.Map<Activity.SessionId, Activity.ActivitySession>,
    pageVisits : Map.Map<Activity.PageVisitId, Activity.ActivityPageVisit>,
    now : Common.Timestamp,
  ) : () {
    let cutoff = now - retentionNs;
    let staleSessions = sessions.values()
      .filter(func(s) = s.signedInAt < cutoff)
      .map(func(s) = s.id)
      .toArray();
    for (id in staleSessions.values()) {
      sessions.remove(id);
    };
    let staleVisits = pageVisits.values()
      .filter(func(v) = v.startedAt < cutoff)
      .map(func(v) = v.id)
      .toArray();
    for (id in staleVisits.values()) {
      pageVisits.remove(id);
    };
  };
};
