import Array "mo:core/Array";
import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Common "../types/common";
import Access "../types/access";
import Roadie "../types/roadie";
import Store "../types/store";
import Signup "../types/signup";
import Phase23 "../types/phase23";
import RoadieLib "../lib/roadie";
import SignupLib "../lib/signup";
import Fixtures "fixtures";

/// Tests for the light list queries and the 320 px thumbnails: the list
/// queries return no photo bytes or signatures, the batched thumbnail read
/// stays small, the single-card read keeps the original and signatures, and
/// the payload-size budget holds at 213 roadies.
module {
  func admin() : Principal = Principal.fromText("aaaaa-aa");
  func storeManager() : Principal = Principal.fromText("r7inp-6aaaa-aaaaa-aaabq-cai");

  func accessGrants() : Map.Map<Principal, Access.AccessGrant> = Fixtures.grants([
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
    ppClassSize = 25;
    logo = null;
    secondaryLogo = null;
  };

  func item(id : Nat, text : Text) : Store.ChecklistItem = {
    id;
    text;
    requiresAlcoholCert = false;
    minorOnly = false;
    itemType = #checkbox;
    enabled = true;
    shortLabel = null;
  };

  func checklists() : { var value : Store.Checklists } = {
    var value = {
      orientationUniform = [];
      paperwork = [item(1, "Digital Paperwork (onboarding)")];
    };
  };

  func positions() : Map.Map<Common.PositionId, Store.Position> {
    let m = Map.empty<Common.PositionId, Store.Position>();
    m.add(1, Fixtures.position(1, "Server"));
    m;
  };

  func checkoffs() : Map.Map<Common.RoadieId, Phase23.OrientationCheckoff> =
    Map.empty<Common.RoadieId, Phase23.OrientationCheckoff>();

  func checkIns() : Map.Map<Text, Phase23.CheckInRecord> =
    Map.empty<Text, Phase23.CheckInRecord>();

  func schedule() : Map.Map<Common.EventId, Store.ScheduleEvent> =
    Map.empty<Common.EventId, Store.ScheduleEvent>();

  func weeklyCheckIns() : Map.Map<Common.RoadieId, [Roadie.WeeklyCheckIn]> =
    Map.empty<Common.RoadieId, [Roadie.WeeklyCheckIn]>();

  func changeLog() : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry> =
    Map.empty<Common.ChangeLogId, Roadie.ChangeLogEntry>();

  func roadieCounters() : RoadieLib.Counters = {
    var nextCrewId = 0;
    var nextChangeLogId = 0;
    var nextGroupChangeNoticeId = 0;
    var nextRoadieNumber = 1;
  };

  func contactSet() : Roadie.ContactSet = {
    email = "a@example.com";
    is18OrOlder = true;
    is21OrOlder = true;
    availability = [];
    availabilityHours = [];
    availabilitySignature = null;
    availabilitySignedAt = null;
    availabilityResignPending = false;
    managerSignature = null;
    managerSignedAt = null;
    managerSignedBy = null;
  };

  // The four heavy blobs, built once and shared by reference across every
  // roadie: a 1.3 MB original, a 300 KB photo, a 25 KB thumbnail and a 30 KB
  // signature. Blobs are immutable, so sharing them keeps the test's memory
  // flat while every roadie still carries the full-size bytes.
  func heavyBlobs() : (Blob, Blob, Blob, Blob) {
    (
      Array.tabulate<Nat8>(300_000, func(i) = (i % 256).toNat8()).toBlob(),
      Array.tabulate<Nat8>(1_300_000, func(i) = (i % 256).toNat8()).toBlob(),
      Array.tabulate<Nat8>(25_000, func(i) = (i % 256).toNat8()).toBlob(),
      Array.tabulate<Nat8>(30_000, func(i) = (i % 256).toNat8()).toBlob(),
    );
  };

  // A roadie with a 1.3 MB original, a 300 KB photo, a 25 KB thumbnail and two
  // 30 KB signatures.
  func heavyRoadie(id : Common.RoadieId, photo : Blob, original : Blob, thumb : Blob, sig : Blob) : Roadie.Roadie {
    let r = Fixtures.roadie(id, 1, #active, false);
    {
      r with
      photo = ?photo;
      photoOriginal = ?original;
      thumbnail = ?thumb;
      contactSet = ?{
        contactSet() with
        availabilitySignature = ?sig;
        managerSignature = ?sig;
      };
    };
  };

  func heavyRoadies(n : Nat, photo : Blob, original : Blob, thumb : Blob, sig : Blob) : Map.Map<Common.RoadieId, Roadie.Roadie> {
    let m = Map.empty<Common.RoadieId, Roadie.Roadie>();
    var i = 0;
    while (i < n) {
      m.add(i, heavyRoadie(i, photo, original, thumb, sig));
      i += 1;
    };
    m;
  };

  // The heavy bytes a roadie record would carry: photo, original, thumbnail and
  // both contact-set signatures.
  func heavyBytes(r : Roadie.Roadie) : Nat {
    let media = (switch (r.photo) { case (?b) b.size(); case null 0 }) +
      (switch (r.photoOriginal) { case (?b) b.size(); case null 0 }) +
      (switch (r.thumbnail) { case (?b) b.size(); case null 0 });
    let sigs = switch (r.contactSet) {
      case (?cs) {
        (switch (cs.availabilitySignature) { case (?b) b.size(); case null 0 }) +
        (switch (cs.managerSignature) { case (?b) b.size(); case null 0 });
      };
      case null { 0 };
    };
    media + sigs;
  };

  // The list query answers and its reply carries no heavy bytes at 213 roadies,
  // so the reply stays far under 1 MB.
  public func listRoadiesStaysSmall() : Bool {
    let (photo, original, thumb, sig) = heavyBlobs();
    let rd = heavyRoadies(213, photo, original, thumb, sig);
    let list = RoadieLib.listRoadies(
      accessGrants(), demoOff(), rd, storeInfo(), checklists(), positions(),
      checkoffs(), checkIns(), schedule(), weeklyCheckIns(), admin(),
    );
    list.size() == 213 and list.all(func(r) = r.photo == null and r.photoOriginal == null and r.thumbnail == null) and
      list.foldLeft(0, func(acc, r) = acc + heavyBytes(r)) == 0;
  };

  // The list query strips both contact-set signatures but keeps every other
  // field.
  public func listRoadiesStripsSignatures() : Bool {
    let (photo, original, thumb, sig) = heavyBlobs();
    let rd = heavyRoadies(3, photo, original, thumb, sig);
    let list = RoadieLib.listRoadies(
      accessGrants(), demoOff(), rd, storeInfo(), checklists(), positions(),
      checkoffs(), checkIns(), schedule(), weeklyCheckIns(), admin(),
    );
    list.all(func(r) {
      switch (r.contactSet) {
        case (?cs) { cs.availabilitySignature == null and cs.managerSignature == null and cs.email == "a@example.com" };
        case null { false };
      };
    });
  };

  // getThumbnails with 30 ids returns 30 thumbnails and stays under 1.5 MB.
  public func getThumbnailsBatched() : Bool {
    let (photo, original, thumb, sig) = heavyBlobs();
    let rd = heavyRoadies(40, photo, original, thumb, sig);
    let ids = Array.tabulate<Common.RoadieId>(30, func(i) = i);
    let thumbs = RoadieLib.getThumbnails(accessGrants(), demoOff(), rd, admin(), ids);
    var bytes = 0;
    var allPresent = true;
    for ((_, t) in thumbs.values()) {
      switch (t) {
        case (?b) { bytes += b.size() };
        case null { allPresent := false };
      };
    };
    thumbs.size() == 30 and allPresent and bytes < 1_500_000;
  };

  // getThumbnails caps at 30 ids.
  public func getThumbnailsCapsAt30() : Bool {
    let (photo, original, thumb, sig) = heavyBlobs();
    let rd = heavyRoadies(40, photo, original, thumb, sig);
    let ids = Array.tabulate<Common.RoadieId>(40, func(i) = i);
    RoadieLib.getThumbnails(accessGrants(), demoOff(), rd, admin(), ids).size() == 30;
  };

  // getRoadie still returns the original photo and both signatures.
  public func getRoadieKeepsFullRecord() : Bool {
    let (photo, original, thumb, sig) = heavyBlobs();
    let rd = heavyRoadies(1, photo, original, thumb, sig);
    switch (RoadieLib.getRoadie(
      accessGrants(), demoOff(), rd, storeInfo(), checklists(), positions(),
      checkoffs(), checkIns(), schedule(), weeklyCheckIns(), admin(), 0,
    )) {
      case (?r) {
        r.photoOriginal != null and r.thumbnail != null and (
          switch (r.contactSet) {
            case (?cs) { cs.availabilitySignature != null and cs.managerSignature != null };
            case null { false };
          }
        );
      };
      case null { false };
    };
  };

  // getThumbnail returns the thumbnail for a visible roadie.
  public func getThumbnailReturnsBytes() : Bool {
    let (photo, original, thumb, sig) = heavyBlobs();
    let rd = heavyRoadies(1, photo, original, thumb, sig);
    RoadieLib.getThumbnail(accessGrants(), demoOff(), rd, admin(), 0) != null;
  };

  // setRoadieThumbnail is refused for a non-admin and succeeds for an Admin.
  public func setRoadieThumbnailAdminOnly() : async Bool {
    let (photo, original, thumb, sig) = heavyBlobs();
    let rd = heavyRoadies(1, photo, original, thumb, sig);
    let log = changeLog();
    let c = roadieCounters();
    let refused = try {
      RoadieLib.setRoadieThumbnail(accessGrants(), demoOff(), rd, log, c, storeManager(), 0, thumb);
      false;
    } catch (_) { true };
    RoadieLib.setRoadieThumbnail(accessGrants(), demoOff(), rd, log, c, admin(), 0, thumb);
    refused and log.size() == 1;
  };

  // The pending sign-up list strips photo, original, thumbnail and signatures;
  // getSignup keeps the full record.
  public func signupListIsLight() : Bool {
    let signups = Map.empty<Common.SignupId, Signup.SignupSubmission>();
    let s = Fixtures.signup(1, false);
    signups.add(1, {
      s with
      photo = ?"p".encodeUtf8();
      photoOriginal = ?"o".encodeUtf8();
      thumbnail = ?"t".encodeUtf8();
      contactSet = { s.contactSet with availabilitySignature = ?"a".encodeUtf8(); managerSignature = ?"m".encodeUtf8() };
    });
    let list = SignupLib.listPendingSignups(accessGrants(), demoOff(), signups, admin());
    let light = list.size() == 1 and list.all(func(x) =
      x.photo == null and x.photoOriginal == null and x.thumbnail == null and
      x.contactSet.availabilitySignature == null and x.contactSet.managerSignature == null
    );
    let full = switch (SignupLib.getSignup(accessGrants(), demoOff(), signups, admin(), 1)) {
      case (?x) { x.photoOriginal != null and x.thumbnail != null };
      case null { false };
    };
    light and full;
  };
};
