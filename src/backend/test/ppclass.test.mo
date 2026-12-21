import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Common "../types/common";
import Access "../types/access";
import Roadie "../types/roadie";
import Store "../types/store";
import Signup "../types/signup";
import StoreLib "../lib/store";
import SignupLib "../lib/signup";
import RoadieLib "../lib/roadie";
import Fixtures "fixtures";

/// Tests for the P&P class feature: seat counts (`ppClassSeatsTaken` and
/// `listPpClassOptions`), the full-class refusal in `submitSignup`, the
/// approval carry-over of the pick onto the new roadie, and the manager
/// `setRoadiePpClass` write. Every test drives the real lib functions with a
/// real grant and demo mode off, so the guards and seat math run for real.
module {
  func admin() : Principal = Principal.fromText("aaaaa-aa");
  func storeManager() : Principal = Principal.fromText("ryjl3-tyaaa-aaaaa-aaaba-cai");
  func kiosk() : Principal = Principal.fromText("r7inp-6aaaa-aaaaa-aaabq-cai");

  func accessGrants() : Map.Map<Principal, Access.AccessGrant> = Fixtures.grants([
    Fixtures.grant(admin(), #admin),
    Fixtures.grant(storeManager(), #storeManager),
    Fixtures.grant(kiosk(), #kiosk),
  ]);

  func demoOff() : Common.DemoState = {
    var enabled = false;
    var turnedOnAt = null;
    var autoOffAt = null;
    var pretendDate = null;
    var demoRoles = Map.empty<Principal, Common.DemoRoleEntry>();
    var demoTrainerAs = Map.empty<Principal, Principal>();
    var demoManagerAs = Map.empty<Principal, Principal>();
  };

  func demoOn(caller : Principal) : Common.DemoState = {
    var enabled = true;
    var turnedOnAt = null;
    var autoOffAt = null;
    var pretendDate = null;
    var demoRoles = Fixtures.demoRoles([(caller, #admin)]);
    var demoTrainerAs = Map.empty<Principal, Principal>();
    var demoManagerAs = Map.empty<Principal, Principal>();
  };

  func storeInfo() : Store.StoreInfo = {
    appName = "Roadie Roster";
    storeNumber = "975";
    locationName = "Test";
    address = "1 Main St";
    storePhone = "5550000000";
    openingDate = 0;
    timeZone = "America/Chicago";
    amShiftStart = 600;
    amShiftEnd = 900;
    pmShiftStart = 960;
    pmShiftEnd = 1260;
    leaderTalkName = "Leader Talk";
    trainingGroupSize = 4;
    leaderTalkSize = 8;
    ppClassSize = 2;
    logo = null;
    secondaryLogo = null;
  };

  func storeInfoRef() : { var value : Store.StoreInfo } = { var value = storeInfo() };

  func signupCounters() : SignupLib.Counters = {
    var nextSignupId = 100;
    var nextRoadieId = 500;
    var nextChangeLogId = 0;
    var nextRoadieNumber = 1;
  };

  func roadieCounters() : RoadieLib.Counters = {
    var nextCrewId = 0;
    var nextChangeLogId = 0;
    var nextGroupChangeNoticeId = 0;
    var nextRoadieNumber = 1;
  };

  func changeLog() : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry> = Map.empty();

  // A P&P class event starting far in the future (so it is upcoming).
  func ppEvent(id : Common.EventId, start : Common.DateTime) : Store.ScheduleEvent = {
    id;
    kind = #ppClass;
    name = "P&P Class";
    start;
    end = ?(start + 7_200_000_000_000);
  };

  func schedule(events : [Store.ScheduleEvent]) : Map.Map<Common.EventId, Store.ScheduleEvent> {
    let m = Map.empty<Common.EventId, Store.ScheduleEvent>();
    for (e in events.values()) { m.add(e.id, e) };
    m;
  };

  func roadieWithPp(id : Common.RoadieId, eventId : ?Common.EventId, status : Roadie.RoadieStatus) : Roadie.Roadie {
    let r = Fixtures.roadie(id, 1, status, false);
    { r with ppClassEventId = eventId };
  };

  func signupWithPp(id : Common.SignupId, eventId : ?Common.EventId, status : Signup.SignupStatus) : Signup.SignupSubmission {
    let s = Fixtures.signup(id, false);
    { s with ppClassEventId = eventId; status };
  };

  func signups(entries : [Signup.SignupSubmission]) : Map.Map<Common.SignupId, Signup.SignupSubmission> {
    let m = Map.empty<Common.SignupId, Signup.SignupSubmission>();
    for (s in entries.values()) { m.add(s.id, s) };
    m;
  };

  func positions() : Map.Map<Common.PositionId, Store.Position> {
    let m = Map.empty<Common.PositionId, Store.Position>();
    m.add(1, Fixtures.position(1, "Server"));
    m;
  };

  // A profile and contact set for a kiosk submission.
  func profile() : Roadie.RoadieProfile = (Fixtures.signup(1, false)).profile;
  func contactSet() : Roadie.ContactSet = (Fixtures.signup(1, false)).contactSet;

  // --- Seat counts ---

  // Pending sign-ups that picked the class plus non-archived roadies assigned
  // to it; archived roadies and other classes do not count.
  public func seatsTakenCountsPendingAndRoadies() : Bool {
    let roadies = Fixtures.roadies([
      roadieWithPp(1, ?7, #active),
      roadieWithPp(2, ?7, #archived),
      roadieWithPp(3, ?8, #active),
    ]);
    let su = signups([
      signupWithPp(10, ?7, #pending),
      signupWithPp(11, ?7, #approved(1)),
      signupWithPp(12, ?8, #pending),
    ]);
    // Class 7: roadie 1 (active) + signup 10 (pending) = 2; archived roadie 2
    // and the approved signup 11 do not count.
    StoreLib.ppClassSeatsTaken(roadies, su, false, 7) == 2
      and StoreLib.ppClassSeatsTaken(roadies, su, false, 8) == 2;
  };

  // listPpClassOptions returns only upcoming #ppClass events, sorted by start,
  // with seatsTaken and seatsLeft (size 2 here).
  public func listOptionsUpcomingSortedWithSeats() : Bool {
    let now = 1_000_000_000_000_000;
    let sched = schedule([
      ppEvent(7, now + 10_000_000_000_000),
      ppEvent(8, now + 5_000_000_000_000),
      { id = 9; kind = #orientation; name = "Orientation"; start = now + 1_000_000_000_000; end = null },
      ppEvent(10, now - 1_000_000_000_000),
    ]);
    let roadies = Fixtures.roadies([roadieWithPp(1, ?7, #active), roadieWithPp(2, ?7, #active)]);
    let su = signups([]);
    let opts = StoreLib.listPpClassOptions(accessGrants(), demoOff(), sched, roadies, su, storeInfoRef(), kiosk());
    // Two upcoming classes (8 then 7); class 7 is full (2 of 2), class 8 empty.
    opts.size() == 2
      and opts[0].id == 8 and opts[0].seatsTaken == 0 and opts[0].seatsLeft == 2
      and opts[1].id == 7 and opts[1].seatsTaken == 2 and opts[1].seatsLeft == 0;
  };

  // listAllPpClasses returns every #ppClass event, past and upcoming, sorted by
  // start, with seatsTaken and seatsLeft; a Kiosk caller is refused.
  public func listAllPpClassesPastAndUpcomingSorted() : async Bool {
    let now = 1_000_000_000_000_000;
    let sched = schedule([
      ppEvent(7, now + 10_000_000_000_000),
      ppEvent(8, now - 5_000_000_000_000),
      { id = 9; kind = #orientation; name = "Orientation"; start = now + 1_000_000_000_000; end = null },
      ppEvent(10, now + 20_000_000_000_000),
    ]);
    let roadies = Fixtures.roadies([roadieWithPp(1, ?7, #active), roadieWithPp(2, ?7, #active)]);
    let su = signups([signupWithPp(10, ?8, #pending)]);
    let all = StoreLib.listAllPpClasses(accessGrants(), demoOff(), sched, roadies, su, storeInfoRef(), admin());
    // Three classes (8 past, 7 and 10 upcoming), sorted by start; class 7 full.
    let sorted = all.size() == 3
      and all[0].id == 8 and all[0].seatsTaken == 1 and all[0].seatsLeft == 1
      and all[1].id == 7 and all[1].seatsTaken == 2 and all[1].seatsLeft == 0
      and all[2].id == 10 and all[2].seatsTaken == 0 and all[2].seatsLeft == 2;
    let refused = try {
      ignore StoreLib.listAllPpClasses(accessGrants(), demoOff(), sched, roadies, su, storeInfoRef(), kiosk());
      false;
    } catch (_) { true };
    sorted and refused;
  };

  // --- Full-class refusal in submitSignup ---

  // A full class is refused; a class with a free seat is accepted and stored.
  public func submitRefusesFullClass() : async Bool {
    let now = 1_000_000_000_000_000;
    let sched = schedule([ppEvent(7, now + 10_000_000_000_000)]);
    // Two roadies already fill the size-2 class.
    let roadies = Fixtures.roadies([roadieWithPp(1, ?7, #active), roadieWithPp(2, ?7, #active)]);
    let su = signups([]);
    let c = signupCounters();
    let refused = try {
      ignore SignupLib.submitSignup(accessGrants(), demoOff(), su, roadies, sched, c, storeInfo(), kiosk(), profile(), null, null, null, contactSet(), ?7, false);
      false;
    } catch (_) { true };
    // A class with a free seat is accepted.
    let sched2 = schedule([ppEvent(8, now + 10_000_000_000_000)]);
    let id = SignupLib.submitSignup(accessGrants(), demoOff(), su, roadies, sched2, c, storeInfo(), kiosk(), profile(), null, null, null, contactSet(), ?8, false);
    let stored = switch (su.get(id)) { case (?s) { s.ppClassEventId == ?8 }; case null { false } };
    refused and stored;
  };

  // A non-#ppClass event is refused.
  public func submitRefusesNonPpClass() : async Bool {
    let now = 1_000_000_000_000_000;
    let sched = schedule([{ id = 9; kind = #orientation; name = "Orientation"; start = now + 10_000_000_000_000; end = null }]);
    let su = signups([]);
    let refused = try {
      ignore SignupLib.submitSignup(accessGrants(), demoOff(), su, Fixtures.roadies([]), sched, signupCounters(), storeInfo(), kiosk(), profile(), null, null, null, contactSet(), ?9, false);
      false;
    } catch (_) { true };
    refused;
  };

  // --- Approval carry-over ---

  // The applicant's kiosk pick is copied onto the new roadie when the manager
  // does not override it.
  public func approvalCarriesKioskPick() : Bool {
    let now = 1_000_000_000_000_000;
    let sched = schedule([ppEvent(7, now + 10_000_000_000_000)]);
    let su = signups([signupWithPp(10, ?7, #pending)]);
    let roadies = Map.empty<Common.RoadieId, Roadie.Roadie>();
    let c = signupCounters();
    let decision : Signup.ApprovalDecision = {
      mainPositionId = 1;
      secondPositionId = null;
      crewId = null;
      orientationEventId = null;
      ppClassEventId = null;
      startDate = null;
      isHourly = null;
    };
    let roadieId = SignupLib.approveSignup(accessGrants(), demoOff(), su, roadies, positions(), sched, storeInfoRef(), changeLog(), c, admin(), 10, decision, "sig");
    switch (roadies.get(roadieId)) {
      case (?r) { r.ppClassEventId == ?7 };
      case null { false };
    };
  };

  // A manager's explicit pick overrides the applicant's kiosk pick.
  public func approvalManagerPickOverrides() : Bool {
    let now = 1_000_000_000_000_000;
    let sched = schedule([ppEvent(7, now + 10_000_000_000_000), ppEvent(8, now + 20_000_000_000_000)]);
    let su = signups([signupWithPp(10, ?7, #pending)]);
    let roadies = Map.empty<Common.RoadieId, Roadie.Roadie>();
    let c = signupCounters();
    let decision : Signup.ApprovalDecision = {
      mainPositionId = 1;
      secondPositionId = null;
      crewId = null;
      orientationEventId = null;
      ppClassEventId = ?8;
      startDate = null;
      isHourly = null;
    };
    let roadieId = SignupLib.approveSignup(accessGrants(), demoOff(), su, roadies, positions(), sched, storeInfoRef(), changeLog(), c, admin(), 10, decision, "sig");
    switch (roadies.get(roadieId)) {
      case (?r) { r.ppClassEventId == ?8 };
      case null { false };
    };
  };

  // --- setRoadiePpClass ---

  // A manager can set and clear a roadie's P&P class; the change is logged.
  public func setRoadiePpClassSetsAndClears() : Bool {
    let now = 1_000_000_000_000_000;
    let sched = schedule([ppEvent(7, now + 10_000_000_000_000)]);
    let roadies = Fixtures.roadies([roadieWithPp(1, null, #active)]);
    let log = changeLog();
    let c = roadieCounters();
    RoadieLib.setRoadiePpClass(accessGrants(), demoOff(), roadies, sched, log, c, storeManager(), 1, ?7);
    let set = switch (roadies.get(1)) { case (?r) { r.ppClassEventId == ?7 }; case null { false } };
    RoadieLib.setRoadiePpClass(accessGrants(), demoOff(), roadies, sched, log, c, storeManager(), 1, null);
    let cleared = switch (roadies.get(1)) { case (?r) { r.ppClassEventId == null }; case null { false } };
    set and cleared and log.size() == 2;
  };

  // --- Roadie numbers ---

  // A real hire gets the next roadie number and the counter advances, so the
  // following hire gets the next one in order.
  public func hireAssignsNextRoadieNumber() : Bool {
    let now = 1_000_000_000_000_000;
    let sched = schedule([ppEvent(7, now + 10_000_000_000_000)]);
    let su = signups([signupWithPp(10, ?7, #pending), signupWithPp(11, ?7, #pending)]);
    let roadies = Map.empty<Common.RoadieId, Roadie.Roadie>();
    let c = signupCounters();
    let decision : Signup.ApprovalDecision = {
      mainPositionId = 1;
      secondPositionId = null;
      crewId = null;
      orientationEventId = null;
      ppClassEventId = null;
      startDate = null;
      isHourly = null;
    };
    let first = SignupLib.approveSignup(accessGrants(), demoOff(), su, roadies, positions(), sched, storeInfoRef(), changeLog(), c, admin(), 10, decision, "sig");
    let second = SignupLib.approveSignup(accessGrants(), demoOff(), su, roadies, positions(), sched, storeInfoRef(), changeLog(), c, admin(), 11, decision, "sig");
    let firstNumber = switch (roadies.get(first)) { case (?r) { r.roadieNumber }; case null { null } };
    let secondNumber = switch (roadies.get(second)) { case (?r) { r.roadieNumber }; case null { null } };
    firstNumber == ?1 and secondNumber == ?2 and c.nextRoadieNumber == 3;
  };

  // A demo hire gets no roadie number and does not advance the counter.
  public func demoHireGetsNoRoadieNumber() : Bool {
    let now = 1_000_000_000_000_000;
    let sched = schedule([ppEvent(7, now + 10_000_000_000_000)]);
    let demoSignup = { Fixtures.signup(10, true) with ppClassEventId = ?7; status = #pending };
    let su = signups([demoSignup]);
    let roadies = Map.empty<Common.RoadieId, Roadie.Roadie>();
    let c = signupCounters();
    let decision : Signup.ApprovalDecision = {
      mainPositionId = 1;
      secondPositionId = null;
      crewId = null;
      orientationEventId = null;
      ppClassEventId = null;
      startDate = null;
      isHourly = null;
    };
    let id = SignupLib.approveSignup(accessGrants(), demoOn(admin()), su, roadies, positions(), sched, storeInfoRef(), changeLog(), c, admin(), 10, decision, "sig");
    let number = switch (roadies.get(id)) { case (?r) { r.roadieNumber }; case null { ?99 } };
    number == null and c.nextRoadieNumber == 1;
  };
};
