import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Common "../types/common";
import Access "../types/access";
import Roadie "../types/roadie";
import Store "../types/store";
import Signup "../types/signup";
import Phase23 "../types/phase23";
import OpeningQuestions "../types/openingquestions";
import CrewEvents "../types/crewevents";
import OqlTypes "../types/oql";
import OqlLib "../lib/oql";
import Fixtures "fixtures";

/// Tests for the read-only OQL row builders and visibility rules in
/// `lib/oql.mo`. The row builders build every row without a role check; the
/// `canSee*` rules decide which rows a caller may read. These tests drive both
/// directly with fixture grants and records, so they cover every role's visible
/// rows, the Trainer station limit, the crew-leader limit, demo partitioning,
/// and that Kiosk, Integration, expired and anonymous callers get nothing.
///
/// The `owner` column of every row type is plain text (the record id as text),
/// and every `canSee*` rule resolves the caller's REAL, non-expired role, so a
/// demo impersonation never widens real data.
module {
  func admin() : Principal = Principal.fromText("aaaaa-aa");
  func managingPartner() : Principal = Principal.fromText("2vxsx-fae");
  func storeManager() : Principal = Principal.fromText("ryjl3-tyaaa-aaaaa-aaaba-cai");
  func trainingManager() : Principal = Principal.fromText("rrkah-fqaaa-aaaaa-aaaaq-cai");
  func kitchenManager() : Principal = Principal.fromText("renrk-eyaaa-aaaaa-aaada-cai");
  func serviceManager() : Principal = Principal.fromText("r7inp-6aaaa-aaaaa-aaabq-cai");
  func trainer() : Principal = Principal.fromText("rkp4c-7iaaa-aaaaa-aaaca-cai");
  func trainerNoStations() : Principal = Principal.fromText("rno2w-sqaaa-aaaaa-aaacq-cai");
  func crewLeader() : Principal = Principal.fromText("rdmx6-jaaaa-aaaaa-aaadq-cai");
  func otherRoadieRole() : Principal = Principal.fromText("renrk-eyaaa-aaaaa-aaada-cai");
  func kiosk() : Principal = Principal.fromText("r7inp-6aaaa-aaaaa-aaabq-cai");
  func integration() : Principal = Principal.fromText("rkp4c-7iaaa-aaaaa-aaaca-cai");
  func expired() : Principal = Principal.fromText("rno2w-sqaaa-aaaaa-aaacq-cai");
  func unregistered() : Principal = Principal.fromText("rdmx6-jaaaa-aaaaa-aaadq-cai");
  func anonymous() : Principal = Principal.fromText("2vxsx-fae");

  // A grant map with one caller per role. The Trainer has station 1 only.
  func accessGrants() : Map.Map<Principal, Access.AccessGrant> = Fixtures.grants([
    Fixtures.grant(admin(), #admin),
    Fixtures.grant(managingPartner(), #managingPartner),
    Fixtures.grant(storeManager(), #storeManager),
    Fixtures.grant(trainingManager(), #trainingManager),
    Fixtures.grant(kitchenManager(), #kitchenManager),
    Fixtures.grant(serviceManager(), #serviceManager),
    Fixtures.trainerGrant(trainer(), [1]),
    Fixtures.trainerGrant(trainerNoStations(), []),
    Fixtures.grant(crewLeader(), #leadership),
    Fixtures.grant(otherRoadieRole(), #leadership),
    Fixtures.grant(kiosk(), #kiosk),
    Fixtures.grant(integration(), #integration),
    Fixtures.expiredGrant(expired(), #admin),
  ]);

  // Demo mode off: the visibility rules fall back to the caller's real role.
  func demoOff() : Common.DemoState = {
    var enabled = false;
    var turnedOnAt = null;
    var autoOffAt = null;
    var pretendDate = null;
    var demoRoles = Map.empty<Principal, Common.DemoRoleEntry>();
    var demoTrainerAs = Map.empty<Principal, Principal>();
    var demoManagerAs = Map.empty<Principal, Principal>();
  };

  // Demo mode on, with `caller` impersonating `role`. The caller needs no real
  // grant: demo mode lets any signed-in caller act as the chosen demo role.
  func demoOn(caller : Principal, role : Common.DemoRole) : Common.DemoState = {
    var enabled = true;
    var turnedOnAt = null;
    var autoOffAt = null;
    var pretendDate = null;
    var demoRoles = Fixtures.demoRoles([(caller, role)]);
    var demoTrainerAs = Map.empty<Principal, Principal>();
    var demoManagerAs = Map.empty<Principal, Principal>();
  };

  // Demo mode on, with `caller` impersonating a Trainer whose demo stations are
  // `stations`.
  func demoOnTrainer(caller : Principal, stations : [Common.PositionId]) : Common.DemoState = {
    var enabled = true;
    var turnedOnAt = null;
    var autoOffAt = null;
    var pretendDate = null;
    var demoRoles = Fixtures.demoRolesWithStations([(caller, #trainer)], stations);
    var demoTrainerAs = Map.empty<Principal, Principal>();
    var demoManagerAs = Map.empty<Principal, Principal>();
  };

  // Roadies: id 1 at station 1 (the Trainer's station), id 2 at station 2.
  func roadie1() : Roadie.Roadie = Fixtures.roadie(1, 1, #active, false);
  func roadie2() : Roadie.Roadie = Fixtures.roadie(2, 2, #active, false);
  func roadieMap() : Map.Map<Common.RoadieId, Roadie.Roadie> = Fixtures.roadies([roadie1(), roadie2()]);

  // Crew 10 led by crewLeader(), holding roadie1; roadie2 is in crew 11.
  func crewMap() : Map.Map<Common.CrewId, Roadie.Crew> = Fixtures.crews([Fixtures.crew(10, crewLeader()), Fixtures.crew(11, otherRoadieRole())]);
  func crewRoadie1() : Roadie.Roadie = Fixtures.roadieInCrew(1, 1, 10, false);
  func crewRoadie2() : Roadie.Roadie = Fixtures.roadieInCrew(2, 2, 11, false);
  func crewRoadieMap() : Map.Map<Common.RoadieId, Roadie.Roadie> = Fixtures.roadies([crewRoadie1(), crewRoadie2()]);

  func finalSignOffs() : Map.Map<Common.RoadieId, Phase23.FinalSignOff> = Map.empty<Common.RoadieId, Phase23.FinalSignOff>();

  // An empty schedule: no P&P class is picked, so ppClassStart is 0.
  func emptySchedule() : Map.Map<Common.EventId, Store.ScheduleEvent> = Map.empty<Common.EventId, Store.ScheduleEvent>();

  // --- Roadies ---

  public func testRoadieManagerSeesAll() : Bool {
    OqlLib.canSeeRoadie(accessGrants(), demoOff(), admin(), roadie1())
      and OqlLib.canSeeRoadie(accessGrants(), demoOff(), admin(), roadie2())
      and OqlLib.canSeeRoadie(accessGrants(), demoOff(), managingPartner(), roadie1())
      and OqlLib.canSeeRoadie(accessGrants(), demoOff(), managingPartner(), roadie2());
  };

  // The owner column is the roadie id as plain text, never a principal.
  public func testRoadieRowBuiltWithoutCaller() : Bool {
    let row = OqlLib.roadieRow(finalSignOffs(), emptySchedule(), roadie1());
    row.id == 1 and row.owner == "1" and row.name == "Roadie 1" and not row.isDemo;
  };

  public func testRoadieTrainerStationLimit() : Bool {
    OqlLib.canSeeRoadie(accessGrants(), demoOff(), trainer(), roadie1())
      and not OqlLib.canSeeRoadie(accessGrants(), demoOff(), trainer(), roadie2());
  };

  public func testRoadieTrainerNoStationsSeesNone() : Bool {
    not OqlLib.canSeeRoadie(accessGrants(), demoOff(), trainerNoStations(), roadie1());
  };

  public func testRoadieRefusedRolesSeeNothing() : Bool {
    not OqlLib.canSeeRoadie(accessGrants(), demoOff(), kiosk(), roadie1())
      and not OqlLib.canSeeRoadie(accessGrants(), demoOff(), integration(), roadie1())
      and not OqlLib.canSeeRoadie(accessGrants(), demoOff(), expired(), roadie1())
      and not OqlLib.canSeeRoadie(accessGrants(), demoOff(), unregistered(), roadie1())
      and not OqlLib.canSeeRoadie(accessGrants(), demoOff(), anonymous(), roadie1());
  };

  // --- Positions ---

  public func testPositionManagerRolesSee() : Bool {
    OqlLib.canSeeManager(accessGrants(), demoOff(), admin())
      and OqlLib.canSeeManager(accessGrants(), demoOff(), managingPartner())
      and OqlLib.canSeeManager(accessGrants(), demoOff(), storeManager())
      and OqlLib.canSeeManager(accessGrants(), demoOff(), trainingManager())
      and OqlLib.canSeeManager(accessGrants(), demoOff(), kitchenManager())
      and OqlLib.canSeeManager(accessGrants(), demoOff(), serviceManager());
  };

  public func testPositionNonManagerRefused() : Bool {
    not OqlLib.canSeeManager(accessGrants(), demoOff(), trainer())
      and not OqlLib.canSeeManager(accessGrants(), demoOff(), kiosk())
      and not OqlLib.canSeeManager(accessGrants(), demoOff(), integration())
      and not OqlLib.canSeeManager(accessGrants(), demoOff(), expired())
      and not OqlLib.canSeeManager(accessGrants(), demoOff(), anonymous());
  };

  public func testPositionOnHandCountsMainPositionOnly() : Bool {
    let p = Fixtures.position(1, "Server");
    let row = OqlLib.positionRow(roadieMap(), false, p);
    row.onHand == 1 and row.owner == "1";
  };

  // --- Pending sign-ups ---

  public func testPendingSignupManagerSees() : Bool {
    OqlLib.canSeeSignups(accessGrants(), demoOff(), admin())
      and OqlLib.canSeeSignups(accessGrants(), demoOff(), storeManager())
      and OqlLib.canSeeSignups(accessGrants(), demoOff(), kitchenManager())
      and OqlLib.canSeeSignups(accessGrants(), demoOff(), serviceManager());
  };

  public func testPendingSignupRefusedRoles() : Bool {
    not OqlLib.canSeeSignups(accessGrants(), demoOff(), trainer())
      and not OqlLib.canSeeSignups(accessGrants(), demoOff(), kiosk())
      and not OqlLib.canSeeSignups(accessGrants(), demoOff(), integration())
      and not OqlLib.canSeeSignups(accessGrants(), demoOff(), expired())
      and not OqlLib.canSeeSignups(accessGrants(), demoOff(), anonymous());
  };

  // --- Orientation sessions and attendance ---

  public func testOrientationSessionManagerSees() : Bool {
    OqlLib.canSeeOrientation(accessGrants(), demoOff(), admin())
      and OqlLib.canSeeOrientation(accessGrants(), demoOff(), trainingManager())
      and not OqlLib.canSeeOrientation(accessGrants(), demoOff(), trainer())
      and not OqlLib.canSeeOrientation(accessGrants(), demoOff(), kiosk())
      and not OqlLib.canSeeOrientation(accessGrants(), demoOff(), anonymous());
  };

  public func testAttendanceManagerSees() : Bool {
    OqlLib.canSeeAttendance(accessGrants(), demoOff(), admin())
      and OqlLib.canSeeAttendance(accessGrants(), demoOff(), storeManager())
      and not OqlLib.canSeeAttendance(accessGrants(), demoOff(), trainer())
      and not OqlLib.canSeeAttendance(accessGrants(), demoOff(), integration())
      and not OqlLib.canSeeAttendance(accessGrants(), demoOff(), expired());
  };

  // --- Opening questions ---

  public func testOpeningQuestionReaders() : Bool {
    OqlLib.canSeeOpeningQuestions(accessGrants(), demoOff(), admin())
      and OqlLib.canSeeOpeningQuestions(accessGrants(), demoOff(), managingPartner())
      and OqlLib.canSeeOpeningQuestions(accessGrants(), demoOff(), storeManager())
      and OqlLib.canSeeOpeningQuestions(accessGrants(), demoOff(), trainingManager())
      and OqlLib.canSeeOpeningQuestions(accessGrants(), demoOff(), kitchenManager())
      and OqlLib.canSeeOpeningQuestions(accessGrants(), demoOff(), serviceManager());
  };

  public func testOpeningQuestionRefusedRoles() : Bool {
    not OqlLib.canSeeOpeningQuestions(accessGrants(), demoOff(), trainer())
      and not OqlLib.canSeeOpeningQuestions(accessGrants(), demoOff(), kiosk())
      and not OqlLib.canSeeOpeningQuestions(accessGrants(), demoOff(), integration())
      and not OqlLib.canSeeOpeningQuestions(accessGrants(), demoOff(), expired())
      and not OqlLib.canSeeOpeningQuestions(accessGrants(), demoOff(), anonymous());
  };

  // A question with no approvals is never ready for final.
  public func testOpeningQuestionReadyForFinalNeedsAllOwners() : Bool {
    let q = Fixtures.openingQuestion(1);
    let row = OqlLib.openingQuestionRow(accessGrants(), q);
    not row.readyForFinal and row.owner == "1";
  };

  // A question whose only live owner (the Kitchen Manager) has approved is
  // ready for final; the same question is not ready once it is Final.
  public func testOpeningQuestionReadyForFinalWhenOwnerApproved() : Bool {
    let q = Fixtures.openingQuestionApprovedBy(1, kitchenManager());
    let ready = OqlLib.openingQuestionRow(accessGrants(), q).readyForFinal;
    let finalQ = { q with finalizedBy = ?managingPartner(); finalizedAt = ?0 };
    ready and not OqlLib.openingQuestionRow(accessGrants(), finalQ).readyForFinal;
  };

  // --- Crew events and answers ---

  public func testCrewEventRosterReaders() : Bool {
    OqlLib.canSeeRoster(accessGrants(), demoOff(), admin())
      and OqlLib.canSeeRoster(accessGrants(), demoOff(), trainer())
      and OqlLib.canSeeRoster(accessGrants(), demoOff(), crewLeader())
      and not OqlLib.canSeeRoster(accessGrants(), demoOff(), kiosk())
      and not OqlLib.canSeeRoster(accessGrants(), demoOff(), integration())
      and not OqlLib.canSeeRoster(accessGrants(), demoOff(), expired())
      and not OqlLib.canSeeRoster(accessGrants(), demoOff(), anonymous());
  };

  // A crew leader sees a crew event only while their own crew has an active
  // roadie; every other roster reader sees every event.
  public func testCrewEventCrewLeaderLimit() : Bool {
    let withCrew = OqlLib.canSeeCrewEvent(accessGrants(), demoOff(), crewMap(), crewRoadieMap(), crewLeader());
    let noCrew = OqlLib.canSeeCrewEvent(accessGrants(), demoOff(), crewMap(), roadieMap(), crewLeader());
    let adminSees = OqlLib.canSeeCrewEvent(accessGrants(), demoOff(), crewMap(), roadieMap(), admin());
    withCrew and not noCrew and adminSees;
  };

  public func testCrewEventRefusedRoles() : Bool {
    not OqlLib.canSeeCrewEvent(accessGrants(), demoOff(), crewMap(), crewRoadieMap(), kiosk())
      and not OqlLib.canSeeCrewEvent(accessGrants(), demoOff(), crewMap(), crewRoadieMap(), integration())
      and not OqlLib.canSeeCrewEvent(accessGrants(), demoOff(), crewMap(), crewRoadieMap(), expired())
      and not OqlLib.canSeeCrewEvent(accessGrants(), demoOff(), crewMap(), crewRoadieMap(), anonymous());
  };

  public func testEventAnswerCrewLeaderLimit() : Bool {
    OqlLib.canSeeEventAnswer(accessGrants(), demoOff(), crewMap(), crewLeader(), crewRoadie1())
      and not OqlLib.canSeeEventAnswer(accessGrants(), demoOff(), crewMap(), crewLeader(), crewRoadie2());
  };

  public func testEventAnswerNonLeaderSeesAll() : Bool {
    OqlLib.canSeeEventAnswer(accessGrants(), demoOff(), crewMap(), admin(), crewRoadie1())
      and OqlLib.canSeeEventAnswer(accessGrants(), demoOff(), crewMap(), admin(), crewRoadie2());
  };

  public func testEventAnswerRefusedRoles() : Bool {
    not OqlLib.canSeeEventAnswer(accessGrants(), demoOff(), crewMap(), kiosk(), crewRoadie1())
      and not OqlLib.canSeeEventAnswer(accessGrants(), demoOff(), crewMap(), integration(), crewRoadie1())
      and not OqlLib.canSeeEventAnswer(accessGrants(), demoOff(), crewMap(), expired(), crewRoadie1())
      and not OqlLib.canSeeEventAnswer(accessGrants(), demoOff(), crewMap(), anonymous(), crewRoadie1());
  };

  // --- Trainer notes ---

  public func testTrainerNoteReaders() : Bool {
    OqlLib.canSeeRoadie(accessGrants(), demoOff(), admin(), roadie1())
      and OqlLib.canSeeRoadie(accessGrants(), demoOff(), trainer(), roadie1());
  };

  public func testTrainerNoteStationLimit() : Bool {
    OqlLib.canSeeRoadie(accessGrants(), demoOff(), trainer(), roadie1())
      and not OqlLib.canSeeRoadie(accessGrants(), demoOff(), trainer(), roadie2());
  };

  public func testTrainerNoteRefusedRoles() : Bool {
    not OqlLib.canSeeRoadie(accessGrants(), demoOff(), kiosk(), roadie1())
      and not OqlLib.canSeeRoadie(accessGrants(), demoOff(), integration(), roadie1())
      and not OqlLib.canSeeRoadie(accessGrants(), demoOff(), expired(), roadie1())
      and not OqlLib.canSeeRoadie(accessGrants(), demoOff(), anonymous(), roadie1());
  };

  // --- Alerts ---

  public func testAlertManagerSees() : Bool {
    OqlLib.canSeeAttendance(accessGrants(), demoOff(), admin())
      and OqlLib.canSeeAttendance(accessGrants(), demoOff(), storeManager())
      and not OqlLib.canSeeAttendance(accessGrants(), demoOff(), trainer())
      and not OqlLib.canSeeAttendance(accessGrants(), demoOff(), kiosk())
      and not OqlLib.canSeeAttendance(accessGrants(), demoOff(), integration())
      and not OqlLib.canSeeAttendance(accessGrants(), demoOff(), expired())
      and not OqlLib.canSeeAttendance(accessGrants(), demoOff(), anonymous());
  };

  // --- Demo partitioning ---

  public func testDemoPartitionOnHand() : Bool {
    let real = Fixtures.roadie(1, 1, #active, false);
    let demo = Fixtures.roadie(2, 1, #active, true);
    let mixed = Fixtures.roadies([real, demo]);
    let p = Fixtures.position(1, "Server");
    let realCount = OqlLib.positionRow(mixed, false, p).onHand;
    let demoCount = OqlLib.positionRow(mixed, true, p).onHand;
    realCount == 1 and demoCount == 1;
  };

  public func testDemoPartitionCarriedOnRows() : Bool {
    let demoRoadie = Fixtures.roadie(9, 1, #active, true);
    let demoSignup = Fixtures.signup(9, true);
    let demoEvent = Fixtures.crewEvent(9, true);
    let demoNote = Fixtures.trainerNote(9, 9, true);
    let demoAttendance = Fixtures.attendance(9, 9, #present, true);
    let demoInvite = Fixtures.invite(9, 9, true);
    let demoRoadieMap = Fixtures.roadies([demoRoadie]);
    OqlLib.roadieRow(finalSignOffs(), emptySchedule(), demoRoadie).isDemo
      and OqlLib.pendingSignupRow(emptySchedule(), demoSignup).isDemo
      and OqlLib.crewEventRow(demoEvent).isDemo
      and (switch (OqlLib.trainerNoteRow(accessGrants(), demoRoadieMap, demoNote)) { case (?n) n.isDemo; case null false })
      and OqlLib.attendanceRow(9, demoAttendance).isDemo
      and (switch (OqlLib.eventAnswerRow(demoRoadieMap, "k9", demoInvite)) { case (?a) a.isDemo; case null false });
  };

  // --- Demo mode: the real role decides visibility, never the demo role ---

  // A caller with no real grant sees nothing even while demo mode impersonates
  // an Admin: the rules use the caller's real, non-expired role.
  public func testDemoRoleDoesNotWidenVisibility() : Bool {
    let demo = demoOn(unregistered(), #admin);
    not OqlLib.canSeeManager(accessGrants(), demo, unregistered())
      and not OqlLib.canSeeRoadie(accessGrants(), demo, unregistered(), roadie1())
      and not OqlLib.canSeeAttendance(accessGrants(), demo, unregistered());
  };

  // A real Admin keeps manager visibility while demo mode impersonates a Kiosk.
  public func testDemoRoleDoesNotNarrowRealRole() : Bool {
    let demo = demoOn(admin(), #kiosk);
    OqlLib.canSeeManager(accessGrants(), demo, admin())
      and OqlLib.canSeeRoadie(accessGrants(), demo, admin(), roadie1());
  };

  // A demo Trainer's chosen stations never widen a real Trainer's station limit.
  public func testDemoTrainerStationLimit() : Bool {
    let demo = demoOnTrainer(trainer(), [1, 2]);
    OqlLib.canSeeRoadie(accessGrants(), demo, trainer(), roadie1())
      and not OqlLib.canSeeRoadie(accessGrants(), demo, trainer(), roadie2());
  };

  // A demo Trainer with no stations still sees only their real stations.
  public func testDemoTrainerNoStationsSeesNone() : Bool {
    let demo = demoOnTrainer(trainerNoStations(), [1]);
    not OqlLib.canSeeRoadie(accessGrants(), demo, trainerNoStations(), roadie1())
      and not OqlLib.canSeeRoadie(accessGrants(), demo, trainerNoStations(), roadie2());
  };

  // Demo mode never widens a refused role: a demo Kiosk still sees nothing.
  public func testDemoKioskSeesNothing() : Bool {
    let demo = demoOn(unregistered(), #kiosk);
    not OqlLib.canSeeManager(accessGrants(), demo, unregistered())
      and not OqlLib.canSeeRoadie(accessGrants(), demo, unregistered(), roadie1())
      and not OqlLib.canSeeRoster(accessGrants(), demo, unregistered());
  };

  // An anonymous caller sees nothing even while demo mode is on.
  public func testDemoAnonymousSeesNothing() : Bool {
    let demo = demoOn(anonymous(), #admin);
    not OqlLib.canSeeManager(accessGrants(), demo, anonymous())
      and not OqlLib.canSeeRoadie(accessGrants(), demo, anonymous(), roadie1());
  };

  // --- P&P class entity ---

  // A P&P class event starting at `start`.
  func ppEvent(id : Common.EventId, start : Common.DateTime) : Store.ScheduleEvent = {
    id;
    kind = #ppClass;
    name = "P&P Class";
    start;
    end = ?(start + 7_200_000_000_000);
  };

  // ppClassRow counts pending sign-ups that picked the class plus non-archived
  // roadies assigned to it; seatsLeft is the class size minus seatsTaken.
  public func testPpClassRowSeatCounts() : Bool {
    let event = ppEvent(7, 5_000);
    let roadies = Fixtures.roadies([
      { Fixtures.roadie(1, 1, #active, false) with ppClassEventId = ?7 },
      { Fixtures.roadie(2, 1, #archived, false) with ppClassEventId = ?7 },
    ]);
    let signups = Map.empty<Common.SignupId, Signup.SignupSubmission>();
    signups.add(10, { Fixtures.signup(10, false) with ppClassEventId = ?7 });
    let row = OqlLib.ppClassRow(roadies, signups, false, 3, event);
    // Roadie 1 (active) + signup 10 (pending) = 2; archived roadie 2 excluded.
    row.id == 7 and row.seatsTaken == 2 and row.seatsLeft == 1 and row.start == 5_000;
  };

  // A full class reports seatsLeft 0.
  public func testPpClassRowFull() : Bool {
    let event = ppEvent(7, 5_000);
    let roadies = Fixtures.roadies([
      { Fixtures.roadie(1, 1, #active, false) with ppClassEventId = ?7 },
      { Fixtures.roadie(2, 1, #active, false) with ppClassEventId = ?7 },
    ]);
    let row = OqlLib.ppClassRow(roadies, Map.empty<Common.SignupId, Signup.SignupSubmission>(), false, 2, event);
    row.seatsTaken == 2 and row.seatsLeft == 0;
  };

  // The roadie and pending sign-up rows resolve the picked class start from the
  // schedule, and report 0 when no class is picked.
  public func testPpClassStartResolvedOnRows() : Bool {
    let sched = Map.empty<Common.EventId, Store.ScheduleEvent>();
    sched.add(7, ppEvent(7, 5_000));
    let picked = { Fixtures.roadie(1, 1, #active, false) with ppClassEventId = ?7 };
    let none = Fixtures.roadie(2, 1, #active, false);
    let pickedSignup = { Fixtures.signup(10, false) with ppClassEventId = ?7 };
    let noneSignup = Fixtures.signup(11, false);
    OqlLib.roadieRow(finalSignOffs(), sched, picked).ppClassStart == 5_000
      and OqlLib.roadieRow(finalSignOffs(), sched, none).ppClassStart == 0
      and OqlLib.pendingSignupRow(sched, pickedSignup).ppClassStart == 5_000
      and OqlLib.pendingSignupRow(sched, noneSignup).ppClassStart == 0;
  };

  // --- myAccess ---

  // A caller with a grant gets exactly one row for their own principal, with
  // their real role, registered, approved and access end date.
  public func testMyAccessRowForGrantedCaller() : Bool {
    let row = OqlLib.myAccessRow(accessGrants(), storeManager());
    row.principal == storeManager()
      and row.owner == storeManager().toText()
      and row.role == "storeManager"
      and row.registered
      and row.approved
      and row.accessEndsAt == null;
  };

  // A caller with no grant is unregistered and unapproved.
  public func testMyAccessRowForUngrantedCaller() : Bool {
    let row = OqlLib.myAccessRow(accessGrants(), unregistered());
    row.principal == unregistered()
      and row.owner == unregistered().toText()
      and row.role == "none"
      and not row.registered
      and not row.approved;
  };

  // An expired grant is registered but not approved, and keeps its end date.
  public func testMyAccessRowForExpiredCaller() : Bool {
    let row = OqlLib.myAccessRow(accessGrants(), expired());
    row.registered and not row.approved and row.role == "none" and row.accessEndsAt != null;
  };

  // A live grant with an end date carries that end date on the caller's row.
  public func testMyAccessRowCarriesAccessEndDate() : Bool {
    let grants = Fixtures.grants([Fixtures.grantEndingAt(storeManager(), #storeManager, 9_999)]);
    let row = OqlLib.myAccessRow(grants, storeManager());
    row.registered and row.approved and row.accessEndsAt == ?9_999;
  };

  // One caller never sees another caller's row: the owner column is that
  // caller's own principal, so the scoped rule matches only their own row.
  public func testMyAccessRowScopedToOwnPrincipal() : Bool {
    let mine = OqlLib.myAccessRow(accessGrants(), admin());
    let theirs = OqlLib.myAccessRow(accessGrants(), storeManager());
    mine.owner == admin().toText() and theirs.owner == storeManager().toText() and mine.owner != theirs.owner;
  };

  // --- Age answers and the Needs contact mark ---

  // The roadie row carries the two age answers from the contact set and the
  // Needs contact flag from the roadie's mark.
  public func testRoadieRowCarriesAgeAnswersAndNeedsContact() : Bool {
    let base = Fixtures.roadie(1, 1, #active, false);
    let contact : Roadie.ContactSet = {
      email = "a@example.com";
      is18OrOlder = true;
      is21OrOlder = false;
      availability = [];
      availabilityHours = [];
      availabilitySignature = null;
      availabilitySignedAt = null;
      availabilityResignPending = false;
      managerSignature = null;
      managerSignedAt = null;
      managerSignedBy = null;
    };
    let marked = {
      base with
      contactSet = ?contact;
      needsContact = { active = true; reason = ?"Call back"; setBy = null; setAt = null };
    };
    let row = OqlLib.roadieRow(finalSignOffs(), emptySchedule(), marked);
    row.is18OrOlder and not row.is21OrOlder and row.needsContact;
  };

  // A roadie with no contact set reports both age answers as false and no mark.
  public func testRoadieRowDefaultsAgeAnswersAndNeedsContact() : Bool {
    let row = OqlLib.roadieRow(finalSignOffs(), emptySchedule(), Fixtures.roadie(2, 1, #active, false));
    not row.is18OrOlder and not row.is21OrOlder and not row.needsContact;
  };

  // The pending sign-up row carries the two age answers from its contact set.
  public func testPendingSignupRowCarriesAgeAnswers() : Bool {
    let base = Fixtures.signup(10, false);
    let contact = { base.contactSet with is18OrOlder = false; is21OrOlder = false };
    let row = OqlLib.pendingSignupRow(emptySchedule(), { base with contactSet = contact });
    not row.is18OrOlder and not row.is21OrOlder;
  };
};
