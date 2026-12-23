import Char "mo:core/Char";
import Int "mo:core/Int";
import List "mo:core/List";
import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Runtime "mo:core/Runtime";
import Time "mo:core/Time";
import Common "../types/common";
import Roadie "../types/roadie";
import Store "../types/store";
import Access "../types/access";
import Phase23 "../types/phase23";
import Auth "auth";
import ChangeLog "changelog";
import Age "age";
import Clock "clock";
import StoreLib "store";
import Phase23Lib "phase23";

module {
  public type Counters = {
    var nextCrewId : Nat;
    var nextChangeLogId : Nat;
    var nextGroupChangeNoticeId : Nat;
    var nextRoadieNumber : Nat;
  };

  /// The store's default time zone when none is configured.
  let defaultTimeZone : Common.TimeZone = "America/Chicago";

  /// Recompute the non-sensitive derived fields (`isMinor`, `birthdayMonthDay`)
  /// from the stored age answers, so a roadie who answered "18 or older" = No
  /// stays flagged as a minor. A roadie with no contact set keeps the stored
  /// values. `now` is the effective clock (the pretend date while demo mode is
  /// on).
  func refreshDerived(roadie : Roadie.Roadie, now : Common.Timestamp, timeZone : Common.TimeZone) : Roadie.Roadie {
    ignore (now, timeZone);
    switch (roadie.contactSet) {
      case (?cs) {
        {
          roadie with
          isMinor = Age.isMinorFromAnswers(cs.is18OrOlder);
          birthdayMonthDay = roadie.birthdayMonthDay;
        };
      };
      case null { roadie };
    };
  };

  /// Strip the contact set and the full photo bytes from a roadie card for
  /// callers that may not see them. The photo is fetched separately via
  /// `getPhoto`. When `stripMedia` is set (the list queries) the original photo,
  /// the thumbnail and both contact-set signatures are stripped too, so a list
  /// reply stays small; the single-card read keeps them. The derived `stage` is
  /// recomputed on every read from the roadie's status, roster state, paperwork
  /// and training check-ins, so the roster list, card and position roster can
  /// never disagree.
  func redact(
    roadie : Roadie.Roadie,
    canSee : Bool,
    stripMedia : Bool,
    now : Common.Timestamp,
    checklists : { var value : Store.Checklists },
    positions : Map.Map<Common.PositionId, Store.Position>,
    checkoffs : Map.Map<Common.RoadieId, Phase23.OrientationCheckoff>,
    checkIns : Map.Map<Text, Phase23.CheckInRecord>,
    schedule : Map.Map<Common.EventId, Store.ScheduleEvent>,
    demo : Bool,
    weeklyCheckIns : Map.Map<Common.RoadieId, [Roadie.WeeklyCheckIn]>,
  ) : Roadie.Roadie {
    let refreshed = refreshDerived(roadie, now, defaultTimeZone);
    let stage = stageFor(refreshed, checklists, positions, checkoffs, checkIns, schedule, demo);
    let stored = switch (checkoffs.get(refreshed.id)) {
      case (?c) { if (c.isDemo == demo) { ?c } else { null } };
      case null { null };
    };
    let paperworkStep = Phase23Lib.paperworkStepFor(checklists.value, positions, refreshed, stored, stage);
    let withStage = { refreshed with stage; paperworkStep; checkIns = checkInsFor(weeklyCheckIns, refreshed.id) };
    if (canSee) {
      // Managers keep the contact set but never the full photo bytes. The list
      // queries also drop the original photo, the thumbnail and both
      // signatures; those are fetched separately via `getPhoto`,
      // `getThumbnail` and `getContactSet`.
      if (stripMedia) {
        {
          withStage with
          photo = null;
          photoOriginal = null;
          thumbnail = null;
          contactSet = switch (withStage.contactSet) {
            case (?cs) { ?{ cs with availabilitySignature = null; managerSignature = null } };
            case null { null };
          };
        };
      } else {
        { withStage with photo = null };
      };
    } else {
      if (stripMedia) {
        {
          withStage with
          photo = null;
          photoOriginal = null;
          thumbnail = null;
          contactSet = null;
        };
      } else {
        { withStage with photo = null; contactSet = null };
      };
    };
  };

  /// Internal: the derived hiring stage for a roadie, from the shared
  /// `Phase23Lib.computeStage` helper so every view builder agrees.
  func stageFor(
    roadie : Roadie.Roadie,
    checklists : { var value : Store.Checklists },
    positions : Map.Map<Common.PositionId, Store.Position>,
    checkoffs : Map.Map<Common.RoadieId, Phase23.OrientationCheckoff>,
    checkIns : Map.Map<Text, Phase23.CheckInRecord>,
    schedule : Map.Map<Common.EventId, Store.ScheduleEvent>,
    demo : Bool,
  ) : ?Roadie.RoadieStage {
    let stored = switch (checkoffs.get(roadie.id)) {
      case (?c) { if (c.isDemo == demo) { ?c } else { null } };
      case null { null };
    };
    let paperworkComplete = Phase23Lib.paperworkStatusWith(checklists.value, positions, roadie, stored) == #complete;
    Phase23Lib.computeStage(roadie, paperworkComplete, Phase23Lib.hasTrainingCheckIn(checkIns, schedule, demo, roadie.id));
  };

  /// List roadie cards visible to the caller, with contact-set fields stripped
  /// for every role except Admin and Store Manager. Integration sees only the
  /// Shareable export, never roadie cards. Full photo bytes are never returned;
  /// fetch a photo with `getPhoto`. While demo mode is on only demo records are
  /// returned; while it is off demo records are invisible.
  public func listRoadies(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    storeInfo : Store.StoreInfo,
    checklists : { var value : Store.Checklists },
    positions : Map.Map<Common.PositionId, Store.Position>,
    checkoffs : Map.Map<Common.RoadieId, Phase23.OrientationCheckoff>,
    checkIns : Map.Map<Text, Phase23.CheckInRecord>,
    schedule : Map.Map<Common.EventId, Store.ScheduleEvent>,
    weeklyCheckIns : Map.Map<Common.RoadieId, [Roadie.WeeklyCheckIn]>,
    caller : Principal,
  ) : [Roadie.Roadie] {
    let role = Auth.requireReadable(accessGrants, demoState, caller);
    let canSee = Auth.canSeeContactSet(accessGrants, demoState, caller);
    let now = Clock.effectiveNow(demoState, storeInfo);
    let demo = Auth.demoActive(demoState);
    roadies.values()
      .filter(func(r) = r.isDemo == demo and visibleToRole(r, role, accessGrants, demoState, caller))
      .map(func(r) = redact(r, canSee, true, now, checklists, positions, checkoffs, checkIns, schedule, demo, weeklyCheckIns))
      .toArray();
  };

  /// Read one roadie card, with contact-set fields stripped for non-managers.
  public func getRoadie(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    storeInfo : Store.StoreInfo,
    checklists : { var value : Store.Checklists },
    positions : Map.Map<Common.PositionId, Store.Position>,
    checkoffs : Map.Map<Common.RoadieId, Phase23.OrientationCheckoff>,
    checkIns : Map.Map<Text, Phase23.CheckInRecord>,
    schedule : Map.Map<Common.EventId, Store.ScheduleEvent>,
    weeklyCheckIns : Map.Map<Common.RoadieId, [Roadie.WeeklyCheckIn]>,
    caller : Principal,
    id : Common.RoadieId,
  ) : ?Roadie.Roadie {
    let role = Auth.requireReadable(accessGrants, demoState, caller);
    let canSee = Auth.canSeeContactSet(accessGrants, demoState, caller);
    let now = Clock.effectiveNow(demoState, storeInfo);
    let demo = Auth.demoActive(demoState);
    switch (roadies.get(id)) {
      case (?r) {
        if (r.isDemo != demo or not visibleToRole(r, role, accessGrants, demoState, caller)) {
          Runtime.trap("Access denied: roadie is not visible to this role");
        };
        ?redact(r, canSee, false, now, checklists, positions, checkoffs, checkIns, schedule, demo, weeklyCheckIns);
      };
      case null { null };
    };
  };

  /// Read a roadie's photo bytes by id, for a caller allowed to see the roadie.
  /// Returns null when the roadie has no photo or is not visible to the caller.
  public func getPhoto(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    caller : Principal,
    id : Common.RoadieId,
  ) : ?Common.PhotoRef {
    let role = Auth.requireReadable(accessGrants, demoState, caller);
    switch (roadies.get(id)) {
      case (?r) {
        if (r.isDemo != Auth.demoActive(demoState) or not visibleToRole(r, role, accessGrants, demoState, caller)) {
          return null;
        };
        r.photo;
      };
      case null { null };
    };
  };

  /// List the roster for one position, including archived roadies.
  public func listRosterForPosition(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    storeInfo : Store.StoreInfo,
    checklists : { var value : Store.Checklists },
    positions : Map.Map<Common.PositionId, Store.Position>,
    checkoffs : Map.Map<Common.RoadieId, Phase23.OrientationCheckoff>,
    checkIns : Map.Map<Text, Phase23.CheckInRecord>,
    schedule : Map.Map<Common.EventId, Store.ScheduleEvent>,
    weeklyCheckIns : Map.Map<Common.RoadieId, [Roadie.WeeklyCheckIn]>,
    caller : Principal,
    positionId : Common.PositionId,
  ) : [Roadie.Roadie] {
    let role = Auth.requireReadable(accessGrants, demoState, caller);
    let canSee = Auth.canSeeContactSet(accessGrants, demoState, caller);
    let now = Clock.effectiveNow(demoState, storeInfo);
    let demo = Auth.demoActive(demoState);
    roadies.values()
      .filter(func(r) = r.isDemo == demo and r.mainPositionId == positionId and visibleToRole(r, role, accessGrants, demoState, caller))
      .map(func(r) = redact(r, canSee, true, now, checklists, positions, checkoffs, checkIns, schedule, demo, weeklyCheckIns))
      .toArray();
  };

  /// Edit a roadie's non-contact details (Admin/Store Manager only).
  public func updateRoadieDetails(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.RoadieId,
    profile : Roadie.RoadieProfile,
  ) : () {
    Auth.requireManager(accessGrants, demoState, caller);
    let roadie = requireVisibleRoadie(roadies, demoState, id);
    roadies.add(id, { roadie with profile });
    logWrite(changeLog, counters, demoState, caller, "updateRoadieDetails", ?id, false, "Updated roadie details");
  };

  /// Change a roadie's position or crew, moving the on-hand count (Admin/Store
  /// Manager only). Blocks when the roadie's real age in store time is below
  /// the minimum age of either the main or the second position.
  public func changePosition(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    positions : Map.Map<Common.PositionId, Store.Position>,
    storeInfo : Store.StoreInfo,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.RoadieId,
    mainPositionId : Common.PositionId,
    secondPositionId : ?Common.PositionId,
    crewId : ?Common.CrewId,
  ) : () {
    Auth.requireManager(accessGrants, demoState, caller);
    let roadie = requireVisibleRoadie(roadies, demoState, id);
    let main = positions.get(mainPositionId) ?? Runtime.trap("Position not found");
    let second = switch (secondPositionId) {
      case (?sid) { ?(positions.get(sid) ?? Runtime.trap("Second position not found")) };
      case null { null };
    };
    // Age gate: the roadie must meet the minimum age of every assigned position.
    switch (roadie.contactSet) {
      case (?cs) {
        if (not Age.meetsMinimumAgeAnswers(cs.is18OrOlder, cs.is21OrOlder, main.minimumAge)) {
          Runtime.trap("Roadie is below the minimum age for this position");
        };
        switch (second) {
          case (?p) {
            if (not Age.meetsMinimumAgeAnswers(cs.is18OrOlder, cs.is21OrOlder, p.minimumAge)) {
              Runtime.trap("Roadie is below the minimum age for the second position");
            };
          };
          case null {};
        };
      };
      case null {};
    };
    roadies.add(id, { roadie with mainPositionId; secondPositionId; crewId });
    logWrite(changeLog, counters, demoState, caller, "changePosition", ?id, false, "Changed position");
  };

  /// Archive a roadie with a required reason (Admin/Store Manager only). The
  /// archived roadie is removed from every current or future shift board in
  /// their own partition, and a "Your group changed" notice is recorded for the
  /// trainer of each group they left.
  public func archiveRoadie(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    shiftBoards : Map.Map<Text, Phase23.ShiftBoard>,
    groupChangeNotices : Map.Map<Nat, Phase23.GroupChangeNotice>,
    schedule : Map.Map<Common.EventId, Store.ScheduleEvent>,
    storeInfo : Store.StoreInfo,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.RoadieId,
    reason : Roadie.ArchiveReason,
  ) : () {
    Auth.requireManager(accessGrants, demoState, caller);
    let roadie = requireVisibleRoadie(roadies, demoState, id);
    roadies.add(id, { roadie with status = #archived; archivedReason = ?reason; archivedAt = ?Clock.effectiveNow(demoState, storeInfo) });
    Phase23Lib.removeArchivedRoadieFromBoards(accessGrants, demoState, shiftBoards, groupChangeNotices, roadies, schedule, counters, storeInfo, id, caller);
    logWrite(changeLog, counters, demoState, caller, "archiveRoadie", ?id, false, "Archived roadie");
  };

  /// Rehire an archived roadie (Admin/Store Manager only). A non-blank reason
  /// is always required. The roadie returns to pending and is assigned to the
  /// next upcoming orientation session; any final sign-off they had is cleared.
  /// The rehire is logged with who and the reason.
  public func rehireRoadie(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    finalSignOffs : Map.Map<Common.RoadieId, Phase23.FinalSignOff>,
    schedule : Map.Map<Common.EventId, Store.ScheduleEvent>,
    storeInfo : Store.StoreInfo,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.RoadieId,
    reason : ?Text,
  ) : () {
    Auth.requireManager(accessGrants, demoState, caller);
    let trimmed = switch (reason) {
      case (?r) { r.trim(#predicate(func(c : Char) : Bool { c.isWhitespace() })) };
      case null { "" };
    };
    if (trimmed.size() == 0) {
      Runtime.trap("A rehire reason is required");
    };
    let roadie = requireVisibleRoadie(roadies, demoState, id);
    let now = Clock.effectiveNow(demoState, storeInfo);
    let orientationEventId = switch (StoreLib.nextOrientationEvent(schedule, now)) {
      case (?event) { ?event.id };
      case null { roadie.orientationEventId };
    };
    roadies.add(id, {
      roadie with
      status = #hired;
      rosterState = #pending;
      archivedReason = null;
      archivedAt = null;
      orientationEventId;
    });
    finalSignOffs.remove(id);
    logWrite(changeLog, counters, demoState, caller, "rehireRoadie", ?id, false, "Rehired roadie: " # trimmed);
  };

  /// Set or clear a roadie's P&P class (Admin, Managing Partner, Store Manager,
  /// Training Manager, Kitchen Manager or Service Manager). A non-null pick must
  /// be an existing #ppClass event; managers may overbook a full class. Archived
  /// roadies and the other demo partition are refused. Logged.
  public func setRoadiePpClass(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    schedule : Map.Map<Common.EventId, Store.ScheduleEvent>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.RoadieId,
    eventId : ?Common.EventId,
  ) : () {
    let role = Auth.effectiveRole(accessGrants, demoState, caller)
      ?? Runtime.trap("Access denied: caller is not registered or access has ended");
    if (not roleCanSetPpClass(role)) {
      Runtime.trap("Access denied: manager role required");
    };
    let roadie = requireVisibleRoadie(roadies, demoState, id);
    if (roadie.status == #archived) {
      Runtime.trap("Roadie is archived; rehire first");
    };
    let picked = switch (eventId) {
      case (?eid) {
        let event = schedule.get(eid) ?? Runtime.trap("P&P class not found");
        if (event.kind != #ppClass) { Runtime.trap("Not a P&P class") };
        ?eid;
      };
      case null { null };
    };
    roadies.add(id, { roadie with ppClassEventId = picked });
    let detail = switch (picked) {
      case (?eid) { "Set P&P class " # eid.toText() };
      case null { "Cleared P&P class" };
    };
    logWrite(changeLog, counters, demoState, caller, "setRoadiePpClass", ?id, false, detail);
  };

  /// Internal: whether a role may set a roadie's P&P class: Admin, Managing
  /// Partner, Store Manager, Training Manager, Kitchen Manager or Service
  /// Manager.
  func roleCanSetPpClass(role : Common.Role) : Bool {
    Auth.roleHasFourAreaAccess(role) or role == #trainingManager;
  };

  /// Read a roadie's contact set. Admin and Store Manager receive the contact
  /// set; every other read-capable role receives an empty array (never a trap
  /// and never undefined), so the redaction is observable and consistent.
  public func getContactSet(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    caller : Principal,
    id : Common.RoadieId,
  ) : [Roadie.ContactSet] {
    let role = Auth.requireReadable(accessGrants, demoState, caller);
    if (not Auth.canSeeContactSet(accessGrants, demoState, caller)) {
      return [];
    };
    switch (roadies.get(id)) {
      case (?r) {
        if (r.isDemo != Auth.demoActive(demoState) or not visibleToRole(r, role, accessGrants, demoState, caller)) {
          return [];
        };
        switch (r.contactSet) {
          case (?cs) { [cs] };
          case null { [] };
        };
      };
      case null { [] };
    };
  };

  /// Per-position roster counts: on-hand roadies and open spots. Each roadie
  /// counts once, under their main position only; the second position is
  /// cross-trained and does not count toward on-hand. Open spots is the
  /// build-to target minus on-hand, clamped at zero. Demo records count only
  /// while demo mode is on.
  public func getRosterSummary(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    positions : Map.Map<Common.PositionId, Store.Position>,
    caller : Principal,
  ) : [Roadie.RosterSummary] {
    ignore Auth.requireReadable(accessGrants, demoState, caller);
    let active = roadies.values().filter(func r = r.isDemo == Auth.demoActive(demoState) and r.status != #archived).toArray();
    positions.values().map(func(p) {
      let forPosition = active.filter(func(r) = r.mainPositionId == p.id);
      let onHand = forPosition.size();
      let pending = forPosition.filter(func(r) = r.rosterState == #pending).size();
      let activeCount = forPosition.filter(func(r) = r.rosterState == #active).size();
      {
        positionId = p.id;
        positionName = p.name;
        onHand;
        pending;
        active = activeCount;
        buildTo = p.openingBuildTo;
        openSpots = saturatingSub(p.openingBuildTo, onHand);
      };
    }).toArray();
  };

  /// Internal: `a - b`, clamped at zero, without a trapping Nat subtraction.
  func saturatingSub(a : Nat, b : Nat) : Nat {
    if (a <= b) { 0 } else { a - b };
  };

  // --- Weekly check-ins ---

  /// Nanoseconds in one day.
  let dayNs : Int = 86_400_000_000_000;

  /// Internal: the UTC timestamp of the Wednesday that starts the store-local
  /// week containing `ts`. Weeks run Wednesday through Tuesday, so the week
  /// start is the most recent Wednesday at or before the local calendar date.
  func weekStartOf(ts : Common.Timestamp, timeZone : Common.TimeZone) : Common.Timestamp {
    let dayStart = Clock.localDayStart(ts, timeZone);
    // 1970-01-01 was a Thursday, so days-since-epoch modulo 7 gives the weekday
    // with 0 = Thursday. Wednesday is 6 in that rotation.
    let days = dayStart / dayNs;
    let rem = days % 7;
    let r = if (rem < 0) { rem + 7 } else { rem };
    let back = (r + 1) % 7;
    dayStart - back * dayNs;
  };

  /// Internal: the roadie's weekly check-in list, newest week first.
  func checkInsFor(
    weeklyCheckIns : Map.Map<Common.RoadieId, [Roadie.WeeklyCheckIn]>,
    roadieId : Common.RoadieId,
  ) : [Roadie.WeeklyCheckIn] {
    weeklyCheckIns.get(roadieId) ?? [];
  };

  /// Internal: the roadie's weekly check-in list with `at` recorded for its
  /// week, replacing any earlier entry in that same week. Newest week first.
  func withCheckIn(
    existing : [Roadie.WeeklyCheckIn],
    at : Common.Timestamp,
    timeZone : Common.TimeZone,
  ) : [Roadie.WeeklyCheckIn] {
    let week = weekStartOf(at, timeZone);
    let kept = existing.filter(func(e) = weekStartOf(e.at, timeZone) != week);
    let merged = kept.concat([{ at }]);
    merged.sort(func(a, b) = Int.compare(b.at, a.at));
  };

  /// Internal: whether a role may check a roadie in: Admin, Managing Partner,
  /// Store Manager, Training Manager, Kitchen Manager or Service Manager.
  func roleCanCheckIn(role : Common.Role) : Bool {
    Auth.roleHasFourAreaAccess(role) or role == #trainingManager;
  };

  /// Internal: whether the caller leads the crew the roadie belongs to. While
  /// demo mode is on the caller's impersonated demo leader is matched.
  func leadsRoadieCrew(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    crews : Map.Map<Common.CrewId, Roadie.Crew>,
    roadie : Roadie.Roadie,
    caller : Principal,
  ) : Bool {
    let demo = Auth.demoActive(demoState);
    let acting = Auth.actingPrincipal(demoState, caller);
    switch (roadie.crewId) {
      case (?cid) {
        switch (crews.get(cid)) {
          case (?c) { c.isDemo == demo and c.leaderPrincipal == ?acting };
          case null { false };
        };
      };
      case null { false };
    };
  };

  /// Check a roadie in for this week, saving the current store-local date and
  /// time to their weekly check-in list. One entry per week: a second check-in
  /// in the same week replaces that week's entry. Admin, Managing Partner,
  /// Store Manager, Training Manager, Kitchen Manager and Service Manager may
  /// check in any roadie; a crew leader may check in only roadies in their own
  /// crew. Archived roadies and the other demo partition are refused. Logged.
  public func checkInRoadie(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    crews : Map.Map<Common.CrewId, Roadie.Crew>,
    weeklyCheckIns : Map.Map<Common.RoadieId, [Roadie.WeeklyCheckIn]>,
    storeInfo : Store.StoreInfo,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.RoadieId,
  ) : () {
    let role = Auth.effectiveRole(accessGrants, demoState, caller)
      ?? Runtime.trap("Access denied: caller is not registered or access has ended");
    let roadie = requireVisibleRoadie(roadies, demoState, id);
    if (roadie.status == #archived) {
      Runtime.trap("Roadie is archived; rehire first");
    };
    if (not roleCanCheckIn(role) and not leadsRoadieCrew(accessGrants, demoState, crews, roadie, caller)) {
      Runtime.trap("Access denied: only managers or this roadie's crew leader may check them in");
    };
    let now = Clock.effectiveNow(demoState, storeInfo);
    let updated = withCheckIn(checkInsFor(weeklyCheckIns, id), now, storeInfo.timeZone);
    weeklyCheckIns.add(id, updated);
    logWrite(changeLog, counters, demoState, caller, "checkInRoadie", ?id, false, "Checked in roadie");
  };

  /// Update a roadie's contact set (Admin/Store Manager only).
  public func updateContactSet(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.RoadieId,
    contactSet : Roadie.ContactSet,
  ) : () {
    Auth.requireManager(accessGrants, demoState, caller);
    let roadie = requireVisibleRoadie(roadies, demoState, id);
    roadies.add(id, { roadie with contactSet = ?contactSet });
    logWrite(changeLog, counters, demoState, caller, "updateContactSet", ?id, true, "Updated contact set");
  };

  /// Edit a roadie's kiosk sign-up answers (Managing Partner only). Merges only
  /// the fields the caller changed into the latest saved data, so untouched
  /// fields, the photo, the original photo and both signatures are preserved.
  /// Refuses a blank first or last name or position hired for, and refuses a
  /// date of birth below the minimum age of the roadie's main or second
  /// position. An availability change sets `availabilityResignPending` so the
  /// existing manager re-sign shows it needs a fresh signature. Logged.
  public func editRoadieAnswers(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    positions : Map.Map<Common.PositionId, Store.Position>,
    storeInfo : Store.StoreInfo,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.RoadieId,
    profile : Roadie.RoadieProfile,
    contactSet : Roadie.ContactSet,
  ) : () {
    Auth.requireRealManagingPartner(accessGrants, caller);
    let roadie = requireVisibleRoadie(roadies, demoState, id);
    let mergedProfile = mergeProfile(roadie.profile, profile);
    requireProfileRequired(mergedProfile);
    let mergedContact = switch (roadie.contactSet) {
      case (?cs) { mergeContactSet(cs, contactSet) };
      case null { contactSet };
    };
    // Age gate: the new age answers must meet the minimum age of every assigned
    // position, so a wrong answer cannot silently save an under-age roadie.
    switch (positions.get(roadie.mainPositionId)) {
      case (?p) {
        if (not Age.meetsMinimumAgeAnswers(mergedContact.is18OrOlder, mergedContact.is21OrOlder, p.minimumAge)) {
          Runtime.trap("Roadie is below the minimum age for this position");
        };
      };
      case null {};
    };
    switch (roadie.secondPositionId) {
      case (?sid) {
        switch (positions.get(sid)) {
          case (?p) {
            if (not Age.meetsMinimumAgeAnswers(mergedContact.is18OrOlder, mergedContact.is21OrOlder, p.minimumAge)) {
              Runtime.trap("Roadie is below the minimum age for the second position");
            };
          };
          case null {};
        };
      };
      case null {};
    };
    let availabilityChanged = not sameAvailability(roadie.contactSet, mergedContact);
    let finalContact : Roadie.ContactSet = if (availabilityChanged) {
      { mergedContact with availabilityResignPending = true };
    } else {
      mergedContact;
    };
    roadies.add(id, { roadie with profile = mergedProfile; contactSet = ?finalContact });
    logWrite(changeLog, counters, demoState, caller, "editRoadieAnswers", ?id, true, "Edited sign-up answers");
  };

  /// Set a roadie's cropped photo (Managing Partner only). The cropped photo
  /// becomes the roadie's photo; the uncropped original is kept in
  /// `photoOriginal` (the current photo when none was stored yet) so it can be
  /// re-cropped later. Logged.
  public func setRoadiePhoto(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.RoadieId,
    photo : Common.PhotoRef,
    thumbnail : Common.PhotoRef,
  ) : () {
    Auth.requireRealManagingPartner(accessGrants, caller);
    let roadie = requireVisibleRoadie(roadies, demoState, id);
    let original = switch (roadie.photoOriginal) {
      case (?o) { ?o };
      case null { roadie.photo };
    };
    roadies.add(id, { roadie with photo = ?photo; photoOriginal = original; thumbnail = ?thumbnail });
    logWrite(changeLog, counters, demoState, caller, "setRoadiePhoto", ?id, false, "Adjusted photo");
  };

  /// Read a roadie's thumbnail bytes by id, for a caller allowed to see the
  /// roadie. Same access rule as `getPhoto`. Returns null when the roadie has no
  /// thumbnail or is not visible to the caller.
  public func getThumbnail(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    caller : Principal,
    id : Common.RoadieId,
  ) : ?Common.PhotoRef {
    let role = Auth.requireReadable(accessGrants, demoState, caller);
    switch (roadies.get(id)) {
      case (?r) {
        if (r.isDemo != Auth.demoActive(demoState) or not visibleToRole(r, role, accessGrants, demoState, caller)) {
          return null;
        };
        r.thumbnail;
      };
      case null { null };
    };
  };

  /// Read up to 30 roadies' thumbnails in one call, pairing each requested id
  /// with its thumbnail (null when the roadie has no thumbnail or is not visible
  /// to the caller). At most the first 30 ids are read.
  public func getThumbnails(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    caller : Principal,
    ids : [Common.RoadieId],
  ) : [(Common.RoadieId, ?Common.PhotoRef)] {
    let role = Auth.requireReadable(accessGrants, demoState, caller);
    let demo = Auth.demoActive(demoState);
    let capped = if (ids.size() > 30) { ids.sliceToArray(0, 30) } else { ids };
    capped.map(func(id) {
      let thumb = switch (roadies.get(id)) {
        case (?r) {
          if (r.isDemo != demo or not visibleToRole(r, role, accessGrants, demoState, caller)) {
            null;
          } else {
            r.thumbnail;
          };
        };
        case null { null };
      };
      (id, thumb);
    });
  };

  /// Set a roadie's thumbnail (Managing Partner or Admin only), made from the
  /// roadie's current cropped photo. Logged.
  public func setRoadieThumbnail(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.RoadieId,
    thumbnail : Common.PhotoRef,
  ) : () {
    if (not Auth.isRealAdmin(accessGrants, caller)) {
      Runtime.trap("Access denied: Managing Partner or Admin role required");
    };
    let roadie = requireVisibleRoadie(roadies, demoState, id);
    roadies.add(id, { roadie with thumbnail = ?thumbnail });
    logWrite(changeLog, counters, demoState, caller, "setRoadieThumbnail", ?id, false, "Made thumbnail");
  };

  /// Internal: merge only the fields the caller changed into the latest saved
  /// profile. A field is treated as changed when the incoming value differs
  /// from the current one; an unchanged field keeps the stored value.
  func mergeProfile(current : Roadie.RoadieProfile, incoming : Roadie.RoadieProfile) : Roadie.RoadieProfile {
    {
      name = incoming.name;
      preferredName = pickOpt(current.preferredName, incoming.preferredName);
      hometown = pickOpt(current.hometown, incoming.hometown);
      hobbies = pickOpt(current.hobbies, incoming.hobbies);
      favoriteMovie = pickOpt(current.favoriteMovie, incoming.favoriteMovie);
      favoriteSnack = pickOpt(current.favoriteSnack, incoming.favoriteSnack);
      favoriteTeam = pickOpt(current.favoriteTeam, incoming.favoriteTeam);
      favoriteDrink = pickOpt(current.favoriteDrink, incoming.favoriteDrink);
      favoriteColor = pickOpt(current.favoriteColor, incoming.favoriteColor);
      funFact = pickOpt(current.funFact, incoming.funFact);
      goalHere = pickOpt(current.goalHere, incoming.goalHere);
      positionAppliedFor = pickOpt(current.positionAppliedFor, incoming.positionAppliedFor);
      shirtSize = pickOpt(current.shirtSize, incoming.shirtSize);
      hatSize = pickOpt(current.hatSize, incoming.hatSize);
      shiftsWantedPerWeek = pickOpt(current.shiftsWantedPerWeek, incoming.shiftsWantedPerWeek);
      weekdayLunch = pickOpt(current.weekdayLunch, incoming.weekdayLunch);
    };
  };

  /// Internal: the incoming optional value when it differs from the current
  /// one, otherwise the current value.
  func pickOpt<T>(current : ?T, incoming : ?T) : ?T {
    switch (incoming) {
      case null { current };
      case (?v) { ?v };
    };
  };

  /// Internal: refuse a blank first name, last name or position hired for. The
  /// name is stored as one combined full name, so both halves must be present.
  func requireProfileRequired(profile : Roadie.RoadieProfile) {
    let trimmed = profile.name.trim(#predicate(func(c : Char) : Bool { c.isWhitespace() }));
    let parts = trimmed.split(#char ' ').toArray().filter(func(p) = p.size() > 0);
    if (parts.size() < 2) {
      Runtime.trap("First and last name are required");
    };
    switch (profile.positionAppliedFor) {
      case (?p) {
        if (p.trim(#predicate(func(c : Char) : Bool { c.isWhitespace() })).size() == 0) {
          Runtime.trap("Position hired for is required");
        };
      };
      case null { Runtime.trap("Position hired for is required") };
    };
  };

  /// Internal: merge only the fields the caller changed into the latest saved
  /// contact set. Signatures and the re-sign flag are preserved; the new
  /// availability hours are taken when given.
  func mergeContactSet(current : Roadie.ContactSet, incoming : Roadie.ContactSet) : Roadie.ContactSet {
    {
      current with
      email = incoming.email;
      is18OrOlder = incoming.is18OrOlder;
      is21OrOlder = incoming.is21OrOlder;
      availability = incoming.availability;
      availabilityHours = incoming.availabilityHours;
    };
  };

  /// Internal: whether the AM/PM availability or the per-day hours differ
  /// between the stored contact set and the merged one.
  func sameAvailability(stored : ?Roadie.ContactSet, merged : Roadie.ContactSet) : Bool {
    switch (stored) {
      case (?cs) {
        sameSlots(cs.availability, merged.availability) and sameHours(cs.availabilityHours, merged.availabilityHours);
      };
      case null { false };
    };
  };

  /// Internal: whether two availability-slot lists are equal as sets.
  func sameSlots(a : [Roadie.AvailabilitySlot], b : [Roadie.AvailabilitySlot]) : Bool {
    a.size() == b.size() and a.all(func(s) = b.any(func(t) = t.day == s.day and t.shift == s.shift));
  };

  /// Internal: whether two availability-hours lists are equal as sets.
  func sameHours(a : [Roadie.AvailabilityHours], b : [Roadie.AvailabilityHours]) : Bool {
    a.size() == b.size() and a.all(func(h) = b.any(func(g) = g.day == h.day and g.earliestStart == h.earliestStart and g.latestEnd == h.latestEnd));
  };

  /// Re-sign a roadie's availability (Admin/Store Manager only).
  public func resignAvailability(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    storeInfo : Store.StoreInfo,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.RoadieId,
    signature : Common.SignatureRef,
  ) : () {
    Auth.requireManager(accessGrants, demoState, caller);
    let roadie = requireVisibleRoadie(roadies, demoState, id);
    let cs = roadie.contactSet ?? Runtime.trap("Roadie has no contact set");
    let updated : Roadie.ContactSet = {
      cs with
      availabilitySignature = ?signature;
      availabilitySignedAt = ?Clock.effectiveNow(demoState, storeInfo);
      availabilityResignPending = false;
    };
    roadies.add(id, { roadie with contactSet = ?updated });
    logWrite(changeLog, counters, demoState, caller, "resignAvailability", ?id, true, "Re-signed availability");
  };

  /// Set the "Needs contact" mark on a roadie (any role that can approve
  /// sign-ups). `active` turns the mark on or off; `reason` is an optional short
  /// note of at most 200 characters, kept only while the mark is on. Records who
  /// set it and when, and logs the change.
  public func setNeedsContact(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.RoadieId,
    active : Bool,
    reason : ?Text,
  ) : () {
    Auth.requireSignupApprover(accessGrants, demoState, caller);
    let roadie = requireVisibleRoadie(roadies, demoState, id);
    let trimmed = switch (reason) {
      case (?r) {
        let t = r.trim(#text " ");
        if (t.size() > 200) {
          Runtime.trap("Needs contact reason must be 200 characters or fewer");
        };
        ?t;
      };
      case null { null };
    };
    let finalReason : ?Text = if (active) {
      switch (trimmed) {
        case (?r) { if (r.size() == 0) { null } else { ?r } };
        case null { null };
      };
    } else {
      null;
    };
    let needsContact : Roadie.NeedsContact = if (active) {
      { active = true; reason = finalReason; setBy = ?caller; setAt = ?Time.now() };
    } else {
      { active = false; reason = null; setBy = ?caller; setAt = ?Time.now() };
    };
    roadies.add(id, { roadie with needsContact });
    let detail = if (active) {
      switch (finalReason) {
        case (?r) { "Marked needs contact: " # r };
        case null { "Marked needs contact" };
      };
    } else {
      "Cleared needs contact";
    };
    logWrite(changeLog, counters, demoState, caller, "setNeedsContact", ?id, false, detail);
  };

  /// Set whether a roadie is an hourly employee (Admin/Store Manager only).
  /// Only hourly roadies are issued a roadie number; a non-hourly person never
  /// receives one and never consumes a number in the sequence. Turning hourly
  /// off clears the roadie's number; turning it on for a roadie that has none
  /// issues the next number in hire order. An existing number is never changed
  /// or reused. Logged.
  public func setRoadieHourly(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.RoadieId,
    isHourly : Bool,
  ) : () {
    Auth.requireManager(accessGrants, demoState, caller);
    let roadie = requireVisibleRoadie(roadies, demoState, id);
    let demo = Auth.demoActive(demoState);
    // Only an hourly, non-demo roadie carries a number. Turning hourly off
    // clears the number; turning it on for a roadie that has none issues the
    // next number in hire order. An existing number is never changed or reused.
    let roadieNumber : ?Nat = if (isHourly) {
      switch (roadie.roadieNumber) {
        case (?n) { ?n };
        case null {
          if (demo) {
            null;
          } else {
            let n = counters.nextRoadieNumber;
            counters.nextRoadieNumber := n + 1;
            ?n;
          };
        };
      };
    } else {
      null;
    };
    roadies.add(id, { roadie with isHourly; roadieNumber });
    let detail = if (isHourly) { "Marked hourly" } else { "Marked non-hourly" };
    logWrite(changeLog, counters, demoState, caller, "setRoadieHourly", ?id, false, detail);
  };

  /// List crews (any role except Kiosk). Demo crews are visible only while demo
  /// mode is on.
  public func listCrews(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    crews : Map.Map<Common.CrewId, Roadie.Crew>,
    caller : Principal,
  ) : [Roadie.Crew] {
    ignore Auth.requireReadable(accessGrants, demoState, caller);
    let demo = Auth.demoActive(demoState);
    crews.values().filter(func(c) = c.isDemo == demo).toArray();
  };

  /// List crews with their member counts (pending + active, archived excluded),
  /// for the kiosk approval Crew dropdown. Any role except Kiosk. Demo crews
  /// are visible only while demo mode is on.
  public func listCrewSummaries(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    crews : Map.Map<Common.CrewId, Roadie.Crew>,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    caller : Principal,
  ) : [Roadie.CrewSummary] {
    ignore Auth.requireReadable(accessGrants, demoState, caller);
    let demo = Auth.demoActive(demoState);
    crews.values()
      .filter(func(c) = c.isDemo == demo)
      .map(func(c) {
        let count = roadies.values()
          .filter(func(r) = r.isDemo == demo and r.crewId == ?c.id and r.status != #archived)
          .size();
        {
          id = c.id;
          name = c.name;
          leaderPrincipal = c.leaderPrincipal;
          roadieCount = count;
          isDemo = c.isDemo;
        };
      })
      .toArray();
  };

  /// Create a crew owned by `leaderPrincipal` (Admin/Store Manager only). The
  /// owner is required and must be an approved Admin, Managing Partner, Store
  /// Manager, Training Manager, Kitchen Manager or Service Manager leader; a
  /// manager may own only one crew. A crew created while demo mode is on is a
  /// demo crew.
  public func createCrew(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    crews : Map.Map<Common.CrewId, Roadie.Crew>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    name : Text,
    leaderPrincipal : Principal,
  ) : Common.CrewId {
    Auth.requireManager(accessGrants, demoState, caller);
    requireCrewOwnerEligible(accessGrants, demoState, leaderPrincipal);
    requireOwnerFree(accessGrants, demoState, crews, leaderPrincipal, null);
    let id = counters.nextCrewId;
    counters.nextCrewId := id + 1;
    crews.add(id, { id; name; leaderPrincipal = ?leaderPrincipal; isDemo = Auth.demoActive(demoState) });
    logWrite(changeLog, counters, demoState, caller, "createCrew", null, false, "Created crew " # name);
    id;
  };

  /// Rename a crew and/or change its owner (Admin/Store Manager only). A new
  /// owner must be an approved Admin, Managing Partner, Store Manager, Training
  /// Manager, Kitchen Manager or Service Manager leader and may own only one
  /// crew.
  public func updateCrew(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    crews : Map.Map<Common.CrewId, Roadie.Crew>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.CrewId,
    name : Text,
    leaderPrincipal : ?Principal,
  ) : () {
    Auth.requireManager(accessGrants, demoState, caller);
    let crew = requireVisibleCrew(crews, demoState, id);
    let owner = switch (leaderPrincipal) {
      case (?p) {
        requireCrewOwnerEligible(accessGrants, demoState, p);
        requireOwnerFree(accessGrants, demoState, crews, p, ?id);
        ?p;
      };
      case null { null };
    };
    crews.add(id, { crew with name; leaderPrincipal = owner });
    logWrite(changeLog, counters, demoState, caller, "updateCrew", null, false, "Updated crew " # name);
  };

  /// Delete a crew (Admin/Store Manager only). Refuses while any roadie is
  /// assigned to the crew.
  public func deleteCrew(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    crews : Map.Map<Common.CrewId, Roadie.Crew>,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.CrewId,
  ) : () {
    Auth.requireManager(accessGrants, demoState, caller);
    let crew = requireVisibleCrew(crews, demoState, id);
    let demo = Auth.demoActive(demoState);
    if (roadies.values().any(func(r) = r.isDemo == demo and r.crewId == ?id)) {
      Runtime.trap("Move its roadies first.");
    };
    crews.remove(id);
    logWrite(changeLog, counters, demoState, caller, "deleteCrew", null, false, "Deleted crew " # crew.name);
  };

  /// List change-log entries visible to the caller. Integration sees only the
  /// Shareable export, so it receives no change log. A trainer sees only
  /// entries about roadies in their approved stations. Demo entries are visible
  /// only while demo mode is on.
  public func listChangeLog(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    caller : Principal,
  ) : [Roadie.ChangeLogEntry] {
    let role = Auth.requireReadable(accessGrants, demoState, caller);
    if (role == #integration) {
      return [];
    };
    changeLog.values()
      .filter(func(e) = e.isDemo == Auth.demoActive(demoState) and changeLogVisibleToRole(e, role, accessGrants, demoState, caller, roadies))
      .toArray();
  };

  /// Internal: whether a change-log entry is visible to a role. Contact-set
  /// entries are hidden from every non-manager role, consistent with the roadie
  /// contact-set redaction. Trainers are further limited to entries about
  /// roadies in their approved stations.
  func changeLogVisibleToRole(
    entry : Roadie.ChangeLogEntry,
    role : Common.Role,
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    caller : Principal,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
  ) : Bool {
    if (entry.touchesContactSet and not Auth.canSeeContactSet(accessGrants, demoState, caller)) {
      return false;
    };
    if (role != #trainer) {
      return true;
    };
    switch (entry.subjectRoadieId) {
      case (?rid) {
        switch (roadies.get(rid)) {
          case (?r) { visibleToRole(r, role, accessGrants, demoState, caller) };
          case null { false };
        };
      };
      case null { false };
    };
  };

  /// Compute whether a roadie is a minor as of now, in store time. While demo
  /// mode is on, the pretend date drives the age math.
  public func isMinor(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    storeInfo : Store.StoreInfo,
    caller : Principal,
    id : Common.RoadieId,
  ) : Bool {
    ignore Auth.requireReadable(accessGrants, demoState, caller);
    switch (roadies.get(id)) {
      case (?r) {
        if (r.isDemo != Auth.demoActive(demoState)) {
          return false;
        };
        switch (r.contactSet) {
          case (?cs) { Age.isMinorFromAnswers(cs.is18OrOlder) };
          case null { r.isMinor };
        };
      };
      case null { false };
    };
  };

  /// Internal: fetch a roadie that belongs to the active demo/real partition,
  /// or trap.
  func requireVisibleRoadie(
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    demoState : Common.DemoState,
    id : Common.RoadieId,
  ) : Roadie.Roadie {
    let roadie = roadies.get(id) ?? Runtime.trap("Roadie not found");
    if (roadie.isDemo != Auth.demoActive(demoState)) {
      Runtime.trap("Roadie not found");
    };
    roadie;
  };

  /// Internal: fetch a crew that belongs to the active demo/real partition, or
  /// trap.
  func requireVisibleCrew(
    crews : Map.Map<Common.CrewId, Roadie.Crew>,
    demoState : Common.DemoState,
    id : Common.CrewId,
  ) : Roadie.Crew {
    let crew = crews.get(id) ?? Runtime.trap("Crew not found");
    if (crew.isDemo != Auth.demoActive(demoState)) {
      Runtime.trap("Crew not found");
    };
    crew;
  };

  /// Internal: require a principal to be an approved Admin, Managing Partner,
  /// Store Manager, Training Manager, Kitchen Manager or Service Manager leader
  /// in the active partition, or trap. NSO Trainer, Visiting Manager and
  /// Leadership are never eligible crew owners.
  func requireCrewOwnerEligible(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    leaderPrincipal : Principal,
  ) : () {
    let demo = Auth.demoActive(demoState);
    switch (accessGrants.get(leaderPrincipal)) {
      case (?grant) {
        if (Auth.isDemoLeader(grant) != demo) {
          Runtime.trap("Pick a manager for this crew");
        };
        switch (grant.role) {
          case (#admin) {};
          case (#managingPartner) {};
          case (#storeManager) {};
          case (#trainingManager) {};
          case (#kitchenManager) {};
          case (#serviceManager) {};
          case (_) { Runtime.trap("Pick a manager for this crew") };
        };
      };
      case null { Runtime.trap("Pick a manager for this crew") };
    };
  };

  /// Internal: require a manager to own no crew yet in the active partition, or
  /// trap with "<Name> already has a crew". `exceptCrewId` is the crew being
  /// edited, so re-saving a crew with its own owner is allowed.
  func requireOwnerFree(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    crews : Map.Map<Common.CrewId, Roadie.Crew>,
    leaderPrincipal : Principal,
    exceptCrewId : ?Common.CrewId,
  ) : () {
    let demo = Auth.demoActive(demoState);
    let taken = crews.values().any(func(c) =
      c.isDemo == demo and c.leaderPrincipal == ?leaderPrincipal and (
        switch (exceptCrewId) {
          case (?exceptId) { c.id != exceptId };
          case null { true };
        }
      )
    );
    if (taken) {
      Runtime.trap(ownerName(accessGrants, leaderPrincipal) # " already has a crew");
    };
  };

  /// Internal: a manager's display name for the "already has a crew" message,
  /// preferring the staff profile's preferred name and falling back to the full
  /// name or a short principal form.
  func ownerName(accessGrants : Map.Map<Principal, Access.AccessGrant>, p : Principal) : Text {
    switch (accessGrants.get(p)) {
      case (?grant) {
        switch (grant.staffProfile) {
          case (?sp) {
            switch (sp.preferredName) {
              case (?pn) { if (pn.size() > 0) { pn } else { sp.fullName } };
              case null { sp.fullName };
            };
          };
          case null { p.toText() };
        };
      };
      case null { p.toText() };
    };
  };

  /// Internal: write a change-log entry into the active partition.
  func logWrite(
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    demoState : Common.DemoState,
    by : Principal,
    action : Text,
    subjectRoadieId : ?Common.RoadieId,
    touchesContactSet : Bool,
    detail : Text,
  ) : () {
    if (Auth.demoActive(demoState)) {
      ignore ChangeLog.recordDemo(changeLog, counters, by, action, subjectRoadieId, touchesContactSet, detail);
    } else {
      ignore ChangeLog.record(changeLog, counters, by, action, subjectRoadieId, touchesContactSet, detail);
    };
  };

  /// Internal: whether a roadie is visible to a role. Every read role except
  /// Integration sees every roadie card (names, photos and card fields);
  /// contact-set fields are still stripped for non-managers by `redact`.
  /// Integration sees only the Shareable export, never roadie cards.
  func visibleToRole(
    roadie : Roadie.Roadie,
    role : Common.Role,
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    caller : Principal,
  ) : Bool {
    switch (role) {
      case (#integration) { false };
      case (_) { true };
    };
  };
};
