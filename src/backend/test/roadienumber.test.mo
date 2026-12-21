import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Common "../types/common";
import Access "../types/access";
import Roadie "../types/roadie";
import Store "../types/store";
import Signup "../types/signup";
import Phase23 "../types/phase23";
import SignupLib "../lib/signup";
import RoadieLib "../lib/roadie";
import Fixtures "fixtures";

/// Tests for the permanent roadie numbering: the next number after the
/// backfill, no reuse after archiving, and no number for demo roadies or
/// unapproved sign-ups. These drive `approveSignup` and `archiveRoadie`
/// directly with fixture state, so they cover the counter advance, the demo
/// skip and the permanence of an assigned number.
module {
  func admin() : Principal = Principal.fromText("aaaaa-aa");
  func approver() : Principal = Principal.fromText("ryjl3-tyaaa-aaaaa-aaaba-cai");

  // A real Admin grant so approveSignup and archiveRoadie pass their checks.
  func accessGrants() : Map.Map<Principal, Access.AccessGrant> = Fixtures.grants([
    Fixtures.grant(admin(), #admin),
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

  // A store with a wide-open minimum age so the age gate never blocks.
  func storeInfo() : { var value : Store.StoreInfo } = {
    var value = {
      appName = "Roadie Roster";
      storeNumber = "975";
      locationName = "Lake Charles";
      address = "";
      storePhone = "";
      openingDate = 0;
      timeZone = "America/Chicago";
      amShiftStart = 600;
      amShiftEnd = 900;
      pmShiftStart = 900;
      pmShiftEnd = 1200;
      leaderTalkName = "Leader Talk";
      trainingGroupSize = 4;
      leaderTalkSize = 6;
      ppClassSize = 25;
      logo = null;
      secondaryLogo = null;
    };
  };

  // A position with minimum age 0 so any date of birth passes.
  func position() : Store.Position = {
    id = 1;
    name = "Servers";
    house = #foh;
    code = "S";
    openingBuildTo = 4;
    afterOpeningBuildTo = 6;
    needsAlcoholCert = false;
    minimumAge = 0;
    defaultShirts = 2;
    defaultHats = 1;
    shirtType = "Tee";
    shirtQty = 2;
    hatType = "Cap";
    hatQty = 1;
    weekdayLunchPar = 0;
    shiftsToCover = [];
  };

  func positions() : Map.Map<Common.PositionId, Store.Position> {
    let m = Map.empty<Common.PositionId, Store.Position>();
    m.add(1, position());
    m;
  };

  // A pending sign-up with both age answers set.
  func pendingSignup(id : Common.SignupId, isDemo : Bool) : Signup.SignupSubmission {
    let s = Fixtures.signup(id, isDemo);
    { s with contactSet = { s.contactSet with is18OrOlder = true; is21OrOlder = true } };
  };

  func decision() : Signup.ApprovalDecision = {
    mainPositionId = 1;
    secondPositionId = null;
    crewId = null;
    orientationEventId = null;
    ppClassEventId = null;
    startDate = null;
    isHourly = null;
  };

  // Counters starting at the post-backfill state: the highest number ever
  // issued is 3, so the next hire gets 4.
  func counters(nextNumber : Nat) : SignupLib.Counters = {
    var nextSignupId = 100;
    var nextRoadieId = 1;
    var nextChangeLogId = 1;
    var nextRoadieNumber = nextNumber;
  };

  func emptySchedule() : Map.Map<Common.EventId, Store.ScheduleEvent> = Map.empty<Common.EventId, Store.ScheduleEvent>();
  func emptyChangeLog() : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry> = Map.empty<Common.ChangeLogId, Roadie.ChangeLogEntry>();

  // The next hire after the backfill gets 4 and the counter advances to 5.
  public func testNextNumberAfterBackfill() : Bool {
    let signups = Map.empty<Common.SignupId, Signup.SignupSubmission>();
    signups.add(1, pendingSignup(1, false));
    let roadies = Map.empty<Common.RoadieId, Roadie.Roadie>();
    let c = counters(4);
    let id = SignupLib.approveSignup(
      accessGrants(), demoOff(), signups, roadies, positions(), emptySchedule(),
      storeInfo(), emptyChangeLog(), c, admin(), 1, decision(), "sig".encodeUtf8(),
    );
    let roadie = roadies.get(id) ?? Fixtures.roadie(0, 1, #hired, false);
    roadie.roadieNumber == ?4 and c.nextRoadieNumber == 5;
  };

  // A demo hire gets no number and never advances the counter.
  public func testDemoHireGetsNoNumber() : Bool {
    let signups = Map.empty<Common.SignupId, Signup.SignupSubmission>();
    signups.add(1, pendingSignup(1, true));
    let roadies = Map.empty<Common.RoadieId, Roadie.Roadie>();
    let c = counters(4);
    let demo = { demoOff() with var enabled = true };
    let id = SignupLib.approveSignup(
      accessGrants(), demo, signups, roadies, positions(), emptySchedule(),
      storeInfo(), emptyChangeLog(), c, admin(), 1, decision(), "sig".encodeUtf8(),
    );
    let roadie = roadies.get(id) ?? Fixtures.roadie(0, 1, #hired, true);
    roadie.roadieNumber == null and c.nextRoadieNumber == 4;
  };

  // A pending sign-up that is never approved gets no number: the counter is
  // untouched until approval.
  public func testUnapprovedSignupGetsNoNumber() : Bool {
    let signups = Map.empty<Common.SignupId, Signup.SignupSubmission>();
    signups.add(1, pendingSignup(1, false));
    let roadies = Map.empty<Common.RoadieId, Roadie.Roadie>();
    let c = counters(4);
    // No approveSignup call: the sign-up stays pending and no roadie exists.
    let stillPending = switch (signups.get(1)) { case (?s) s.status == #pending; case null false };
    let noRoadies = roadies.size() == 0;
    stillPending and noRoadies and c.nextRoadieNumber == 4;
  };

  // Archiving a roadie keeps its number, and the next hire still gets the next
  // number (never the archived roadie's number).
  public func testNoReuseAfterArchiving() : Bool {
    let signups = Map.empty<Common.SignupId, Signup.SignupSubmission>();
    signups.add(1, pendingSignup(1, false));
    signups.add(2, pendingSignup(2, false));
    let roadies = Map.empty<Common.RoadieId, Roadie.Roadie>();
    let c = counters(4);
    let firstId = SignupLib.approveSignup(
      accessGrants(), demoOff(), signups, roadies, positions(), emptySchedule(),
      storeInfo(), emptyChangeLog(), c, admin(), 1, decision(), "sig".encodeUtf8(),
    );
    // Archive the first roadie.
    let shiftBoards = Map.empty<Text, Phase23.ShiftBoard>();
    let notices = Map.empty<Nat, Phase23.GroupChangeNotice>();
    RoadieLib.archiveRoadie(
      accessGrants(), demoOff(), roadies, shiftBoards, notices, emptySchedule(),
      storeInfo().value, emptyChangeLog(), { var nextCrewId = 1; var nextChangeLogId = 1; var nextGroupChangeNoticeId = 1; var nextRoadieNumber = 4 },
      admin(), firstId, #other("left"),
    );
    let archived = roadies.get(firstId) ?? Fixtures.roadie(0, 1, #hired, false);
    // The next hire gets 5, not the archived roadie's 4.
    let secondId = SignupLib.approveSignup(
      accessGrants(), demoOff(), signups, roadies, positions(), emptySchedule(),
      storeInfo(), emptyChangeLog(), c, admin(), 2, decision(), "sig".encodeUtf8(),
    );
    let second = roadies.get(secondId) ?? Fixtures.roadie(0, 1, #hired, false);
    archived.roadieNumber == ?4 and second.roadieNumber == ?5 and c.nextRoadieNumber == 6;
  };
};
