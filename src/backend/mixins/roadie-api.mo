import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Common "../types/common";
import Roadie "../types/roadie";
import Store "../types/store";
import Access "../types/access";
import Phase23 "../types/phase23";
import RoadieLib "../lib/roadie";

mixin (
  accessGrants : Map.Map<Principal, Access.AccessGrant>,
  roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
  crews : Map.Map<Common.CrewId, Roadie.Crew>,
  positions : Map.Map<Common.PositionId, Store.Position>,
  schedule : Map.Map<Common.EventId, Store.ScheduleEvent>,
  checklists : { var value : Store.Checklists },
  orientationCheckoffs : Map.Map<Common.RoadieId, Phase23.OrientationCheckoff>,
  checkIns : Map.Map<Text, Phase23.CheckInRecord>,
  changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
  counters : RoadieLib.Counters,
  demoState : Common.DemoState,
  shiftBoards : Map.Map<Text, Phase23.ShiftBoard>,
  groupChangeNotices : Map.Map<Nat, Phase23.GroupChangeNotice>,
  storeInfo : { var value : Store.StoreInfo },
  finalSignOffs : Map.Map<Common.RoadieId, Phase23.FinalSignOff>,
  weeklyCheckIns : Map.Map<Common.RoadieId, [Phase23.WeeklyCheckIn]>,
) {
  /// List roadie cards visible to the caller.
  public query ({ caller }) func listRoadies() : async [Roadie.Roadie] {
    RoadieLib.listRoadies(accessGrants, demoState, roadies, storeInfo.value, checklists, positions, orientationCheckoffs, checkIns, schedule, weeklyCheckIns, caller);
  };

  /// Read one roadie card.
  public query ({ caller }) func getRoadie(id : Common.RoadieId) : async ?Roadie.Roadie {
    RoadieLib.getRoadie(accessGrants, demoState, roadies, storeInfo.value, checklists, positions, orientationCheckoffs, checkIns, schedule, weeklyCheckIns, caller, id);
  };

  /// Read a roadie's photo bytes by id, for a caller allowed to see the roadie.
  /// Returns null when the roadie has no photo or is not visible to the caller.
  public query ({ caller }) func getPhoto(id : Common.RoadieId) : async ?Common.PhotoRef {
    RoadieLib.getPhoto(accessGrants, demoState, roadies, caller, id);
  };

  /// Read a roadie's thumbnail bytes by id, for a caller allowed to see the
  /// roadie. Same access rule as `getPhoto`. Returns null when the roadie has no
  /// thumbnail or is not visible to the caller.
  public query ({ caller }) func getThumbnail(id : Common.RoadieId) : async ?Common.PhotoRef {
    RoadieLib.getThumbnail(accessGrants, demoState, roadies, caller, id);
  };

  /// Read up to 30 roadies' thumbnails in one call, pairing each requested id
  /// with its thumbnail (null when absent or not visible to the caller).
  public query ({ caller }) func getThumbnails(ids : [Common.RoadieId]) : async [(Common.RoadieId, ?Common.PhotoRef)] {
    RoadieLib.getThumbnails(accessGrants, demoState, roadies, caller, ids);
  };

  /// List the roster for one position.
  public query ({ caller }) func listRosterForPosition(positionId : Common.PositionId) : async [Roadie.Roadie] {
    RoadieLib.listRosterForPosition(accessGrants, demoState, roadies, storeInfo.value, checklists, positions, orientationCheckoffs, checkIns, schedule, weeklyCheckIns, caller, positionId);
  };

  /// Check a roadie in for this week, saving the current store-local date and
  /// time to their weekly check-in list (one entry per week). Managers may
  /// check in any roadie; a crew leader only roadies in their own crew.
  public shared ({ caller }) func checkInRoadie(id : Common.RoadieId) : async () {
    RoadieLib.checkInRoadie(accessGrants, demoState, roadies, crews, weeklyCheckIns, storeInfo.value, changeLog, counters, caller, id);
  };

  /// Edit a roadie's non-contact details (Admin/Store Manager only).
  public shared ({ caller }) func updateRoadieDetails(id : Common.RoadieId, profile : Roadie.RoadieProfile) : async () {
    RoadieLib.updateRoadieDetails(accessGrants, demoState, roadies, changeLog, counters, caller, id, profile);
  };

  /// Change a roadie's position or crew (Admin/Store Manager only).
  public shared ({ caller }) func changePosition(
    id : Common.RoadieId,
    mainPositionId : Common.PositionId,
    secondPositionId : ?Common.PositionId,
    crewId : ?Common.CrewId,
  ) : async () {
    RoadieLib.changePosition(accessGrants, demoState, roadies, positions, storeInfo.value, changeLog, counters, caller, id, mainPositionId, secondPositionId, crewId);
  };

  /// Archive a roadie (Admin/Store Manager only).
  public shared ({ caller }) func archiveRoadie(id : Common.RoadieId, reason : Roadie.ArchiveReason) : async () {
    RoadieLib.archiveRoadie(accessGrants, demoState, roadies, shiftBoards, groupChangeNotices, schedule, storeInfo.value, changeLog, counters, caller, id, reason);
  };

  /// Rehire an archived roadie (Admin/Store Manager only). Returns the roadie
  /// to pending, assigns the next upcoming orientation session and clears any
  /// final sign-off they had.
  public shared ({ caller }) func rehireRoadie(id : Common.RoadieId, reason : ?Text) : async () {
    RoadieLib.rehireRoadie(accessGrants, demoState, roadies, finalSignOffs, schedule, storeInfo.value, changeLog, counters, caller, id, reason);
  };

  /// Set or clear a roadie's P&P class (Admin, Managing Partner, Store Manager,
  /// Training Manager, Kitchen Manager or Service Manager). Managers may
  /// overbook a full class. Logged.
  public shared ({ caller }) func setRoadiePpClass(id : Common.RoadieId, eventId : ?Common.EventId) : async () {
    RoadieLib.setRoadiePpClass(accessGrants, demoState, roadies, schedule, changeLog, counters, caller, id, eventId);
  };

  /// Set whether a roadie is an hourly employee (Admin/Store Manager only).
  /// Only hourly roadies are issued a roadie number; a non-hourly person never
  /// receives one and never consumes a number in the sequence. Logged.
  public shared ({ caller }) func setRoadieHourly(id : Common.RoadieId, isHourly : Bool) : async () {
    RoadieLib.setRoadieHourly(accessGrants, demoState, roadies, changeLog, counters, caller, id, isHourly);
  };

  /// Set the "Needs contact" mark on a roadie (any role that can approve
  /// sign-ups). `reason` is an optional short note of at most 200 characters.
  /// Logged.
  public shared ({ caller }) func setNeedsContact(id : Common.RoadieId, active : Bool, reason : ?Text) : async () {
    RoadieLib.setNeedsContact(accessGrants, demoState, roadies, changeLog, counters, caller, id, active, reason);
  };

  /// Read a roadie's contact set. Admin and Store Manager receive the contact
  /// set; every other read-capable role receives an empty array.
  public query ({ caller }) func getContactSet(id : Common.RoadieId) : async [Roadie.ContactSet] {
    RoadieLib.getContactSet(accessGrants, demoState, roadies, caller, id);
  };

  /// Per-position roster counts: on-hand roadies and open spots.
  public query ({ caller }) func getRosterSummary() : async [Roadie.RosterSummary] {
    RoadieLib.getRosterSummary(accessGrants, demoState, roadies, positions, caller);
  };

  /// Update a roadie's contact set (Admin/Store Manager only).
  public shared ({ caller }) func updateContactSet(id : Common.RoadieId, contactSet : Roadie.ContactSet) : async () {
    RoadieLib.updateContactSet(accessGrants, demoState, roadies, changeLog, counters, caller, id, contactSet);
  };

  /// Edit a roadie's kiosk sign-up answers (Managing Partner only). Merges only
  /// the fields the caller changed, keeping the photo and both signatures.
  public shared ({ caller }) func editRoadieAnswers(
    id : Common.RoadieId,
    profile : Roadie.RoadieProfile,
    contactSet : Roadie.ContactSet,
  ) : async () {
    RoadieLib.editRoadieAnswers(accessGrants, demoState, roadies, positions, storeInfo.value, changeLog, counters, caller, id, profile, contactSet);
  };

  /// Set a roadie's cropped photo (Managing Partner only), keeping the
  /// uncropped original in `photoOriginal` and saving a new thumbnail made from
  /// the new crop.
  public shared ({ caller }) func setRoadiePhoto(id : Common.RoadieId, photo : Common.PhotoRef, thumbnail : Common.PhotoRef) : async () {
    RoadieLib.setRoadiePhoto(accessGrants, demoState, roadies, changeLog, counters, caller, id, photo, thumbnail);
  };

  /// Set a roadie's thumbnail (Managing Partner or Admin only), made from the
  /// roadie's current cropped photo. Logged.
  public shared ({ caller }) func setRoadieThumbnail(id : Common.RoadieId, thumbnail : Common.PhotoRef) : async () {
    RoadieLib.setRoadieThumbnail(accessGrants, demoState, roadies, changeLog, counters, caller, id, thumbnail);
  };

  /// Re-sign a roadie's availability (Admin/Store Manager only).
  public shared ({ caller }) func resignAvailability(id : Common.RoadieId, signature : Common.SignatureRef) : async () {
    RoadieLib.resignAvailability(accessGrants, demoState, roadies, storeInfo.value, changeLog, counters, caller, id, signature);
  };

  /// List crews.
  public query ({ caller }) func listCrews() : async [Roadie.Crew] {
    RoadieLib.listCrews(accessGrants, demoState, crews, caller);
  };

  /// List crews with their member counts (pending + active, archived excluded),
  /// for the kiosk approval Crew dropdown.
  public query ({ caller }) func listCrewSummaries() : async [Roadie.CrewSummary] {
    RoadieLib.listCrewSummaries(accessGrants, demoState, crews, roadies, caller);
  };

  /// Create a crew owned by `leaderPrincipal` (Admin/Store Manager only). The
  /// owner is required and must be an approved Admin, Store Manager or Training
  /// Manager leader; a manager may own only one crew.
  public shared ({ caller }) func createCrew(name : Text, leaderPrincipal : Principal) : async Common.CrewId {
    RoadieLib.createCrew(accessGrants, demoState, crews, changeLog, counters, caller, name, leaderPrincipal);
  };

  /// Rename a crew and/or change its owner (Admin/Store Manager only).
  public shared ({ caller }) func updateCrew(id : Common.CrewId, name : Text, leaderPrincipal : ?Principal) : async () {
    RoadieLib.updateCrew(accessGrants, demoState, crews, changeLog, counters, caller, id, name, leaderPrincipal);
  };

  /// Delete a crew (Admin/Store Manager only). Refuses while any roadie is
  /// assigned to the crew.
  public shared ({ caller }) func deleteCrew(id : Common.CrewId) : async () {
    RoadieLib.deleteCrew(accessGrants, demoState, crews, roadies, changeLog, counters, caller, id);
  };

  /// List change-log entries visible to the caller.
  public query ({ caller }) func listChangeLog() : async [Roadie.ChangeLogEntry] {
    RoadieLib.listChangeLog(accessGrants, demoState, roadies, changeLog, caller);
  };

  /// Compute whether a roadie is a minor as of now.
  public query ({ caller }) func isMinor(id : Common.RoadieId) : async Bool {
    RoadieLib.isMinor(accessGrants, demoState, roadies, storeInfo.value, caller, id);
  };
};
