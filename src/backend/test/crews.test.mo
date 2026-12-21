import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Common "../types/common";
import Access "../types/access";
import Roadie "../types/roadie";
import RoadieLib "../lib/roadie";
import Fixtures "fixtures";

/// Tests for crew ownership: which roles may own a crew (Admin, Managing
/// Partner, Store Manager, Training Manager, Kitchen Manager, Service Manager),
/// the one-crew-per-manager rule, and the delete-blocked-while-members rule.
module {
  func admin() : Principal = Principal.fromText("aaaaa-aa");
  func kitchenManager() : Principal = Principal.fromText("ryjl3-tyaaa-aaaaa-aaaba-cai");
  func serviceManager() : Principal = Principal.fromText("rkp4c-7iaaa-aaaaa-aaaca-cai");
  func trainer() : Principal = Principal.fromText("2vxsx-fae");
  func otherManager() : Principal = Principal.fromText("rrkah-fqaaa-aaaaa-aaaaq-cai");

  // The caller is an Admin; the candidate owners carry their own roles.
  func accessGrants() : Map.Map<Principal, Access.AccessGrant> = Fixtures.grants([
    Fixtures.grant(admin(), #admin),
    Fixtures.grant(kitchenManager(), #kitchenManager),
    Fixtures.grant(serviceManager(), #serviceManager),
    Fixtures.trainerGrant(trainer(), [1]),
    Fixtures.grant(otherManager(), #storeManager),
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

  func counters() : RoadieLib.Counters = {
    var nextCrewId = 0;
    var nextChangeLogId = 0;
    var nextGroupChangeNoticeId = 0;
    var nextRoadieNumber = 1;
  };

  func emptyCrews() : Map.Map<Common.CrewId, Roadie.Crew> =
    Map.empty<Common.CrewId, Roadie.Crew>();

  func changeLog() : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry> =
    Map.empty<Common.ChangeLogId, Roadie.ChangeLogEntry>();

  // A Kitchen Manager can be set as a crew owner.
  public func testKitchenManagerCanOwnCrew() : Bool {
    let crews = emptyCrews();
    let log = changeLog();
    let c = counters();
    let id = RoadieLib.createCrew(accessGrants(), demoOff(), crews, log, c, admin(), "Kitchen Crew", kitchenManager());
    switch (crews.get(id)) {
      case (?crew) { crew.leaderPrincipal == ?kitchenManager() };
      case null { false };
    };
  };

  // A Service Manager can be set as a crew owner.
  public func testServiceManagerCanOwnCrew() : Bool {
    let crews = emptyCrews();
    let log = changeLog();
    let c = counters();
    let id = RoadieLib.createCrew(accessGrants(), demoOff(), crews, log, c, admin(), "Service Crew", serviceManager());
    switch (crews.get(id)) {
      case (?crew) { crew.leaderPrincipal == ?serviceManager() };
      case null { false };
    };
  };

  // A role outside the six eligible roles (a Trainer) is refused.
  public func testIneligibleRoleRefused() : async Bool {
    let crews = emptyCrews();
    let log = changeLog();
    let c = counters();
    let refused = try {
      let _ = RoadieLib.createCrew(accessGrants(), demoOff(), crews, log, c, admin(), "Trainer Crew", trainer());
      false;
    } catch (_) { true };
    refused and crews.size() == 0;
  };

  // A manager who already owns a crew cannot own a second one.
  public func testManagerCannotOwnTwoCrews() : async Bool {
    let crews = emptyCrews();
    let log = changeLog();
    let c = counters();
    ignore RoadieLib.createCrew(accessGrants(), demoOff(), crews, log, c, admin(), "First Crew", kitchenManager());
    let refused = try {
      let _ = RoadieLib.createCrew(accessGrants(), demoOff(), crews, log, c, admin(), "Second Crew", kitchenManager());
      false;
    } catch (_) { true };
    refused and crews.size() == 1;
  };

  // Deleting a crew that still has members is refused.
  public func testDeleteBlockedWhileMembers() : async Bool {
    let crews = Fixtures.crews([Fixtures.crew(10, kitchenManager())]);
    let roadies = Fixtures.roadies([Fixtures.roadieInCrew(1, 1, 10, false)]);
    let log = changeLog();
    let c = counters();
    let refused = try {
      RoadieLib.deleteCrew(accessGrants(), demoOff(), crews, roadies, log, c, admin(), 10);
      false;
    } catch (_) { true };
    refused and crews.get(10) != null;
  };
};
