import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Common "../types/common";
import Access "../types/access";
import Roadie "../types/roadie";
import Store "../types/store";
import Signup "../types/signup";
import RoadieLib "../lib/roadie";
import SignupLib "../lib/signup";
import Fixtures "fixtures";

/// Tests for the Managing-Partner answer edits and photo crop: the
/// Managing-Partner-only rule, the merge behaviour, the availability re-sign
/// flag, the under-age refusal, the pending-sign-up edit, the photo original
/// handling, and the migration's empty availabilityHours.
module {
  func managingPartner() : Principal = Principal.fromText("aaaaa-aa");
  func admin() : Principal = Principal.fromText("ryjl3-tyaaa-aaaaa-aaaba-cai");
  func storeManager() : Principal = Principal.fromText("r7inp-6aaaa-aaaaa-aaabq-cai");

  func accessGrants() : Map.Map<Principal, Access.AccessGrant> = Fixtures.grants([
    Fixtures.grant(managingPartner(), #managingPartner),
    Fixtures.grant(admin(), #admin),
    Fixtures.grant(storeManager(), #storeManager),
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

  func roadieCounters() : RoadieLib.Counters = {
    var nextCrewId = 0;
    var nextChangeLogId = 0;
    var nextGroupChangeNoticeId = 0;
    var nextRoadieNumber = 1;
  };

  func signupCounters() : SignupLib.Counters = {
    var nextSignupId = 100;
    var nextRoadieId = 500;
    var nextChangeLogId = 0;
    var nextRoadieNumber = 1;
  };

  func changeLog() : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry> = Map.empty();

  func positions(minAge : Nat) : Map.Map<Common.PositionId, Store.Position> {
    let m = Map.empty<Common.PositionId, Store.Position>();
    let p = Fixtures.position(1, "Server");
    m.add(1, { p with minimumAge = minAge });
    m;
  };

  // An adult who answered yes to both age questions.
  let adultAnswers : (Bool, Bool) = (true, true);
  // A minor who answered no to "18 or older".
  let minorAnswers : (Bool, Bool) = (false, false);

  func contactSet(answers : (Bool, Bool), availability : [Roadie.AvailabilitySlot]) : Roadie.ContactSet {
    let (is18OrOlder, is21OrOlder) = answers;
    {
      email = "a@example.com";
      is18OrOlder;
      is21OrOlder;
      availability;
      availabilityHours = [];
      availabilitySignature = null;
      availabilitySignedAt = null;
      availabilityResignPending = false;
      managerSignature = null;
      managerSignedAt = null;
      managerSignedBy = null;
    };
  };

  func roadieWithContact(id : Common.RoadieId, cs : Roadie.ContactSet) : Roadie.Roadie {
    let r = Fixtures.roadie(id, 1, #active, false);
    { r with contactSet = ?cs };
  };

  func profile(name : Text, position : ?Text) : Roadie.RoadieProfile {
    let base = (Fixtures.signup(1, false)).profile;
    { base with name; positionAppliedFor = position };
  };

  // --- Managing-Partner-only rule ---

  // An Admin and a Store Manager are refused; the Managing Partner succeeds.
  public func onlyManagingPartnerMayEdit() : async Bool {
    let roadies = Fixtures.roadies([roadieWithContact(1, contactSet(adultAnswers, []))]);
    let log = changeLog();
    let c = roadieCounters();
    let refusedAdmin = try {
      RoadieLib.editRoadieAnswers(accessGrants(), demoOff(), roadies, positions(16), storeInfo(), log, c, admin(), 1, profile("A B", ?"Server"), contactSet(adultAnswers, []));
      false;
    } catch (_) { true };
    let refusedSm = try {
      RoadieLib.editRoadieAnswers(accessGrants(), demoOff(), roadies, positions(16), storeInfo(), log, c, storeManager(), 1, profile("A B", ?"Server"), contactSet(adultAnswers, []));
      false;
    } catch (_) { true };
    RoadieLib.editRoadieAnswers(accessGrants(), demoOff(), roadies, positions(16), storeInfo(), log, c, managingPartner(), 1, profile("A B", ?"Server"), contactSet(adultAnswers, []));
    refusedAdmin and refusedSm and log.size() == 1;
  };

  // --- Merge behaviour ---

  // Only the changed fields are merged; untouched fields and signatures stay.
  public func mergeKeepsUntouchedFields() : Bool {
    let stored = {
      contactSet(adultAnswers, []) with
      availabilitySignature = ?"sig".encodeUtf8();
      availabilitySignedAt = ?123;
    };
    let roadies = Fixtures.roadies([roadieWithContact(1, stored)]);
    let log = changeLog();
    let c = roadieCounters();
    let incoming = { contactSet(adultAnswers, []) with email = "b@example.com" };
    RoadieLib.editRoadieAnswers(accessGrants(), demoOff(), roadies, positions(16), storeInfo(), log, c, managingPartner(), 1, profile("A B", ?"Server"), incoming);
    switch (roadies.get(1)) {
      case (?r) {
        switch (r.contactSet) {
          case (?cs) {
            cs.email == "b@example.com"
              and cs.availabilitySignature == ?"sig".encodeUtf8()
              and cs.availabilitySignedAt == ?123;
          };
          case null { false };
        };
      };
      case null { false };
    };
  };

  // --- Re-sign flag ---

  // Changing availability sets availabilityResignPending; leaving it alone does not.
  public func availabilityChangeSetsResignFlag() : Bool {
    let roadies = Fixtures.roadies([roadieWithContact(1, contactSet(adultAnswers, []))]);
    let log = changeLog();
    let c = roadieCounters();
    // No availability change: flag stays false.
    RoadieLib.editRoadieAnswers(accessGrants(), demoOff(), roadies, positions(16), storeInfo(), log, c, managingPartner(), 1, profile("A B", ?"Server"), contactSet(adultAnswers, []));
    let unchanged = switch (roadies.get(1)) {
      case (?r) { switch (r.contactSet) { case (?cs) { not cs.availabilityResignPending }; case null { false } } };
      case null { false };
    };
    // Availability change: flag becomes true.
    let changed = contactSet(adultAnswers, [{ day = #wed; shift = #am }]);
    RoadieLib.editRoadieAnswers(accessGrants(), demoOff(), roadies, positions(16), storeInfo(), log, c, managingPartner(), 1, profile("A B", ?"Server"), changed);
    let flagged = switch (roadies.get(1)) {
      case (?r) { switch (r.contactSet) { case (?cs) { cs.availabilityResignPending }; case null { false } } };
      case null { false };
    };
    unchanged and flagged;
  };

  // --- Under-age refusal ---

  // Age answers below the position's minimum age are refused.
  public func underAgeRefused() : async Bool {
    let roadies = Fixtures.roadies([roadieWithContact(1, contactSet(adultAnswers, []))]);
    let log = changeLog();
    let c = roadieCounters();
    try {
      RoadieLib.editRoadieAnswers(accessGrants(), demoOff(), roadies, positions(18), storeInfo(), log, c, managingPartner(), 1, profile("A B", ?"Server"), contactSet(minorAnswers, []));
      false;
    } catch (_) { true };
  };

  // --- Blank required fields ---

  // A blank first/last name or missing position is refused.
  public func blankRequiredRefused() : async Bool {
    let roadies = Fixtures.roadies([roadieWithContact(1, contactSet(adultAnswers, []))]);
    let log = changeLog();
    let c = roadieCounters();
    let blankName = try {
      RoadieLib.editRoadieAnswers(accessGrants(), demoOff(), roadies, positions(16), storeInfo(), log, c, managingPartner(), 1, profile("OnlyFirst", ?"Server"), contactSet(adultAnswers, []));
      false;
    } catch (_) { true };
    let noPosition = try {
      RoadieLib.editRoadieAnswers(accessGrants(), demoOff(), roadies, positions(16), storeInfo(), log, c, managingPartner(), 1, profile("A B", null), contactSet(adultAnswers, []));
      false;
    } catch (_) { true };
    blankName and noPosition;
  };

  // --- Pending sign-up edit ---

  // A pending sign-up can be edited by the Managing Partner; a decided one cannot.
  public func pendingSignupEdit() : async Bool {
    let su = Map.empty<Common.SignupId, Signup.SignupSubmission>();
    su.add(10, Fixtures.signup(10, false));
    let log = changeLog();
    let c = signupCounters();
    let incoming = { (Fixtures.signup(10, false)).contactSet with email = "b@example.com" };
    SignupLib.updatePendingSignup(accessGrants(), demoOff(), su, log, c, managingPartner(), 10, profile("A B", ?"Server"), incoming, null);
    let edited = switch (su.get(10)) {
      case (?s) { s.contactSet.email == "b@example.com" };
      case null { false };
    };
    // A decided sign-up is refused.
    su.add(11, { Fixtures.signup(11, false) with status = #rejected });
    let refused = try {
      SignupLib.updatePendingSignup(accessGrants(), demoOff(), su, log, c, managingPartner(), 11, profile("A B", ?"Server"), incoming, null);
      false;
    } catch (_) { true };
    edited and refused and log.size() == 1;
  };

  // A non-Managing-Partner is refused on the pending sign-up edit.
  public func pendingSignupOnlyManagingPartner() : async Bool {
    let su = Map.empty<Common.SignupId, Signup.SignupSubmission>();
    su.add(10, Fixtures.signup(10, false));
    let log = changeLog();
    let c = signupCounters();
    try {
      SignupLib.updatePendingSignup(accessGrants(), demoOff(), su, log, c, admin(), 10, profile("A B", ?"Server"), (Fixtures.signup(10, false)).contactSet, null);
      false;
    } catch (_) { true };
  };

  // --- Photo original ---

  // setRoadiePhoto stores the cropped photo and keeps the previous photo as the
  // original when none was stored yet.
  public func setPhotoKeepsOriginal() : Bool {
    let r = Fixtures.roadie(1, 1, #active, false);
    let roadies = Fixtures.roadies([{ r with photo = ?"old".encodeUtf8() }]);
    let log = changeLog();
    let c = roadieCounters();
    RoadieLib.setRoadiePhoto(accessGrants(), demoOff(), roadies, log, c, managingPartner(), 1, "cropped".encodeUtf8());
    switch (roadies.get(1)) {
      case (?updated) { updated.photo == ?"cropped".encodeUtf8() and updated.photoOriginal == ?"old".encodeUtf8() };
      case null { false };
    };
  };

  // A non-Managing-Partner is refused on setRoadiePhoto.
  public func setPhotoOnlyManagingPartner() : async Bool {
    let roadies = Fixtures.roadies([Fixtures.roadie(1, 1, #active, false)]);
    let log = changeLog();
    let c = roadieCounters();
    try {
      RoadieLib.setRoadiePhoto(accessGrants(), demoOff(), roadies, log, c, storeManager(), 1, "cropped".encodeUtf8());
      false;
    } catch (_) { true };
  };
};
