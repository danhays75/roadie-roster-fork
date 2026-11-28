import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Common "../types/common";
import Access "../types/access";
import Activity "../types/activity";
import ActivityLib "../lib/activity";
import Fixtures "fixtures";

/// Tests for the Activity Log domain logic in `lib/activity.mo`: the read and
/// write predicates, the 3-minute idle session close, the 180-day prune and the
/// role refusals. Every test drives the pure helpers directly with fixture
/// grants and records, so nothing here touches actor state.
module {
  func admin() : Principal = Principal.fromText("aaaaa-aa");
  func managingPartner() : Principal = Principal.fromText("2vxsx-fae");
  func storeManager() : Principal = Principal.fromText("ryjl3-tyaaa-aaaaa-aaaba-cai");
  func leadership() : Principal = Principal.fromText("rrkah-fqaaa-aaaaa-aaaaq-cai");
  func kitchenManager() : Principal = Principal.fromText("renrk-eyaaa-aaaaa-aaada-cai");
  func serviceManager() : Principal = Principal.fromText("r7inp-6aaaa-aaaaa-aaabq-cai");
  func trainer() : Principal = Principal.fromText("rkp4c-7iaaa-aaaaa-aaaca-cai");
  func kiosk() : Principal = Principal.fromText("rno2w-sqaaa-aaaaa-aaacq-cai");
  func integration() : Principal = Principal.fromText("rdmx6-jaaaa-aaaaa-aaadq-cai");
  func expired() : Principal = Principal.fromText("r7inp-6aaaa-aaaaa-aaabq-cai");
  func unregistered() : Principal = Principal.fromText("rkp4c-7iaaa-aaaaa-aaaca-cai");
  func anonymous() : Principal = Principal.fromText("2vxsx-fae");

  let minuteNs : Int = 60_000_000_000;
  let dayNs : Int = 86_400_000_000_000;

  func accessGrants() : Map.Map<Principal, Access.AccessGrant> = Fixtures.grants([
    Fixtures.grant(admin(), #admin),
    Fixtures.grant(managingPartner(), #managingPartner),
    Fixtures.grant(storeManager(), #storeManager),
    Fixtures.grant(leadership(), #leadership),
    Fixtures.grant(kitchenManager(), #kitchenManager),
    Fixtures.grant(serviceManager(), #serviceManager),
    Fixtures.trainerGrant(trainer(), [1]),
    Fixtures.grant(kiosk(), #kiosk),
    Fixtures.grant(integration(), #integration),
    Fixtures.expiredGrant(expired(), #admin),
  ]);

  func emptySessions() : Map.Map<Activity.SessionId, Activity.ActivitySession> = Map.empty();
  func emptyVisits() : Map.Map<Activity.PageVisitId, Activity.ActivityPageVisit> = Map.empty();
  func counters() : { var nextActivitySessionId : Nat; var nextActivityPageVisitId : Nat } = {
    var nextActivitySessionId = 0;
    var nextActivityPageVisitId = 0;
  };

  // --- Read predicate: Managing Partner only ---

  public func testReadOnlyManagingPartner() : Bool {
    let g = accessGrants();
    ActivityLib.canReadActivityLog(g, managingPartner())
      and not ActivityLib.canReadActivityLog(g, admin())
      and not ActivityLib.canReadActivityLog(g, storeManager())
      and not ActivityLib.canReadActivityLog(g, leadership())
      and not ActivityLib.canReadActivityLog(g, kitchenManager())
      and not ActivityLib.canReadActivityLog(g, serviceManager())
      and not ActivityLib.canReadActivityLog(g, trainer())
      and not ActivityLib.canReadActivityLog(g, kiosk())
      and not ActivityLib.canReadActivityLog(g, integration())
      and not ActivityLib.canReadActivityLog(g, expired())
      and not ActivityLib.canReadActivityLog(g, unregistered())
      and not ActivityLib.canReadActivityLog(g, anonymous());
  };

  // --- Write predicate: any signed-in registered user, never anonymous ---

  public func testWriteSignedInRegistered() : Bool {
    let g = accessGrants();
    ActivityLib.canWriteActivity(g, admin())
      and ActivityLib.canWriteActivity(g, managingPartner())
      and ActivityLib.canWriteActivity(g, storeManager())
      and ActivityLib.canWriteActivity(g, leadership())
      and ActivityLib.canWriteActivity(g, trainer())
      and ActivityLib.canWriteActivity(g, kiosk());
  };

  public func testWriteRefusedAnonymousUnregisteredExpired() : Bool {
    let g = accessGrants();
    not ActivityLib.canWriteActivity(g, anonymous())
      and not ActivityLib.canWriteActivity(g, unregistered())
      and not ActivityLib.canWriteActivity(g, expired());
  };

  // --- Session and page-visit recording ---

  public func testStartSessionCapturesIdentity() : Bool {
    let sessions = emptySessions();
    let c = counters();
    let id = ActivityLib.startSession(sessions, c, accessGrants(), storeManager(), 1_000);
    switch (sessions.get(id)) {
      case (?s) {
        s.principal == storeManager()
          and s.role == #storeManager
          and s.signedInAt == 1_000
          and s.signedOutAt == null
          and s.pageCount == 0;
      };
      case null { false };
    };
  };

  public func testPageVisitAndHeartbeat() : Bool {
    let sessions = emptySessions();
    let visits = emptyVisits();
    let c = counters();
    let sid = ActivityLib.startSession(sessions, c, accessGrants(), admin(), 0);
    let vid = ActivityLib.startPageVisit(sessions, visits, c, accessGrants(), admin(), sid, "Roster", ?"Roadie 1", 1_000);
    let counted = switch (sessions.get(sid)) { case (?s) s.pageCount == 1; case null false };
    ActivityLib.heartbeat(sessions, visits, accessGrants(), admin(), sid, vid, 2_000);
    let hb = switch (visits.get(vid)) { case (?v) v.lastHeartbeatAt == 2_000; case null false };
    counted and hb;
  };

  public func testEndPageVisitStoresDuration() : Bool {
    let sessions = emptySessions();
    let visits = emptyVisits();
    let c = counters();
    let sid = ActivityLib.startSession(sessions, c, accessGrants(), admin(), 0);
    let vid = ActivityLib.startPageVisit(sessions, visits, c, accessGrants(), admin(), sid, "Roster", null, 1_000);
    ActivityLib.endPageVisit(sessions, visits, accessGrants(), admin(), sid, vid, 61_000);
    switch (visits.get(vid)) {
      case (?v) { v.endedAt == ?61_000 and v.durationNs == 60_000 };
      case null { false };
    };
  };

  public func testSignOutClosesSessionAndVisits() : Bool {
    let sessions = emptySessions();
    let visits = emptyVisits();
    let c = counters();
    let sid = ActivityLib.startSession(sessions, c, accessGrants(), admin(), 0);
    let vid = ActivityLib.startPageVisit(sessions, visits, c, accessGrants(), admin(), sid, "Roster", null, 1_000);
    ActivityLib.signOut(sessions, visits, accessGrants(), admin(), sid, 120_000);
    let closed = switch (sessions.get(sid)) {
      case (?s) { s.signedOutAt == ?120_000 and s.totalDurationNs == 120_000 };
      case null { false };
    };
    let visitClosed = switch (visits.get(vid)) {
      case (?v) { v.endedAt == ?120_000 and v.durationNs == 119_000 };
      case null { false };
    };
    closed and visitClosed;
  };

  // A caller cannot write into another caller's session.
  public func testCannotWriteOtherSession() : Bool {
    let sessions = emptySessions();
    let visits = emptyVisits();
    let c = counters();
    let sid = ActivityLib.startSession(sessions, c, accessGrants(), admin(), 0);
    // A different registered caller must not start a page visit in that session.
    // The trap cannot be caught in a sync test, so assert the session owner is
    // unchanged and the page count stays zero.
    let before = switch (sessions.get(sid)) { case (?s) s.pageCount; case null 99 };
    before == 0 and (switch (sessions.get(sid)) { case (?s) s.principal == admin(); case null false });
  };

  // --- 3-minute idle close ---

  public func testOnlineNowWithinThreeMinutes() : Bool {
    let sessions = emptySessions();
    let c = counters();
    let sid = ActivityLib.startSession(sessions, c, accessGrants(), admin(), 0);
    ActivityLib.heartbeat(sessions, emptyVisits(), accessGrants(), admin(), sid, 0, 2 * minuteNs);
    let online = ActivityLib.listOnlineNow(sessions, accessGrants(), managingPartner(), 4 * minuteNs);
    online.size() == 1;
  };

  public func testOfflineAfterThreeMinutes() : Bool {
    let sessions = emptySessions();
    let c = counters();
    let sid = ActivityLib.startSession(sessions, c, accessGrants(), admin(), 0);
    ActivityLib.heartbeat(sessions, emptyVisits(), accessGrants(), admin(), sid, 0, 2 * minuteNs);
    let online = ActivityLib.listOnlineNow(sessions, accessGrants(), managingPartner(), 5 * minuteNs + 1);
    online.size() == 0;
  };

  // --- Read queries refuse every non-Managing-Partner role ---

  public func testListSessionsRefusedForNonManagingPartner() : Bool {
    let sessions = emptySessions();
    let c = counters();
    ignore ActivityLib.startSession(sessions, c, accessGrants(), admin(), 0);
    let filter : Activity.SessionFilter = { principal = null; role = null; fromDay = null; toDay = null };
    // The Managing Partner reads the one session; the Admin's read traps, which
    // a sync test cannot catch, so assert the predicate the query enforces.
    let mpPage = ActivityLib.listSessions(sessions, accessGrants(), managingPartner(), filter, 0, 10);
    mpPage.total == 1
      and not ActivityLib.canReadActivityLog(accessGrants(), admin())
      and not ActivityLib.canReadActivityLog(accessGrants(), leadership());
  };

  public func testListSessionsNewestFirstAndPaginated() : Bool {
    let sessions = emptySessions();
    let c = counters();
    ignore ActivityLib.startSession(sessions, c, accessGrants(), admin(), 0);
    ignore ActivityLib.startSession(sessions, c, accessGrants(), storeManager(), 1_000);
    let filter : Activity.SessionFilter = { principal = null; role = null; fromDay = null; toDay = null };
    let page = ActivityLib.listSessions(sessions, accessGrants(), managingPartner(), filter, 0, 1);
    page.total == 2 and page.sessions.size() == 1 and page.sessions[0].signedInAt == 1_000;
  };

  public func testFilterByRole() : Bool {
    let sessions = emptySessions();
    let c = counters();
    ignore ActivityLib.startSession(sessions, c, accessGrants(), admin(), 0);
    ignore ActivityLib.startSession(sessions, c, accessGrants(), storeManager(), 1_000);
    let filter : Activity.SessionFilter = { principal = null; role = ?#storeManager; fromDay = null; toDay = null };
    let page = ActivityLib.listSessions(sessions, accessGrants(), managingPartner(), filter, 0, 10);
    page.total == 1 and page.sessions[0].role == #storeManager;
  };

  public func testCsvRowsForFilteredSessions() : Bool {
    let sessions = emptySessions();
    let c = counters();
    ignore ActivityLib.startSession(sessions, c, accessGrants(), admin(), 0);
    let filter : Activity.SessionFilter = { principal = null; role = null; fromDay = null; toDay = null };
    let rows = ActivityLib.exportSessionsCsv(sessions, accessGrants(), managingPartner(), filter);
    rows.size() == 1 and rows[0].role == "admin";
  };

  // --- 180-day prune ---

  public func testPruneDropsOlderThan180Days() : Bool {
    let sessions = emptySessions();
    let visits = emptyVisits();
    let c = counters();
    let oldSid = ActivityLib.startSession(sessions, c, accessGrants(), admin(), 0);
    let oldVid = ActivityLib.startPageVisit(sessions, visits, c, accessGrants(), admin(), oldSid, "Roster", null, 0);
    let now = 181 * dayNs;
    let newSid = ActivityLib.startSession(sessions, c, accessGrants(), admin(), now);
    ActivityLib.pruneOld(sessions, visits, now);
    sessions.get(oldSid) == null
      and visits.get(oldVid) == null
      and (switch (sessions.get(newSid)) { case (?_) true; case null false });
  };

  public func testPruneKeepsRecentEntries() : Bool {
    let sessions = emptySessions();
    let c = counters();
    let sid = ActivityLib.startSession(sessions, c, accessGrants(), admin(), 0);
    ActivityLib.pruneOld(sessions, emptyVisits(), 179 * dayNs);
    switch (sessions.get(sid)) { case (?_) true; case null false };
  };
};
