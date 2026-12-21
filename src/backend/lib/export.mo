import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Nat "mo:core/Nat";
import Common "../types/common";
import Store "../types/store";
import Roadie "../types/roadie";
import Phase23 "../types/phase23";
import Export "../types/export";
import Access "../types/access";
import Auth "auth";
import ChangeLog "changelog";
import Phase23Lib "phase23";
import Runtime "mo:core/Runtime";

module {
  public type Counters = {
    var nextChangeLogId : Nat;
  };

  /// Build the Shareable export (no contact set). This is the only read the
  /// Integration role may perform; every other read role may also build it.
  public func buildShareableExport(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    positions : Map.Map<Common.PositionId, Store.Position>,
    checklists : Store.Checklists,
    checkoffs : Map.Map<Common.RoadieId, Phase23.OrientationCheckoff>,
    schedule : Map.Map<Common.EventId, Store.ScheduleEvent>,
    caller : Principal,
  ) : Export.ExportData {
    let role = Auth.requireRegistered(accessGrants, demoState, caller);
    if (role == #kiosk) {
      Runtime.trap("Access denied: Kiosk logins may only submit a sign-up");
    };
    build(roadies, positions, checklists, checkoffs, schedule, false, Auth.demoActive(demoState));
  };

  /// Build the Full export including contact set (Admin/Store Manager only).
  public func buildFullExport(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    positions : Map.Map<Common.PositionId, Store.Position>,
    checklists : Store.Checklists,
    checkoffs : Map.Map<Common.RoadieId, Phase23.OrientationCheckoff>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    schedule : Map.Map<Common.EventId, Store.ScheduleEvent>,
    caller : Principal,
  ) : Export.ExportData {
    Auth.requireManagerReader(accessGrants, demoState, caller);
    if (Auth.demoActive(demoState)) {
      ignore ChangeLog.recordDemo(changeLog, counters, caller, "buildFullExport", null, true, "Built the Full export");
    } else {
      ignore ChangeLog.record(changeLog, counters, caller, "buildFullExport", null, true, "Built the Full export");
    };
    build(roadies, positions, checklists, checkoffs, schedule, true, Auth.demoActive(demoState));
  };

  /// Internal: assemble the export payload. Availability (by shift and by day)
  /// is filled only when `includeContactSet` is true; the Shareable export
  /// returns empty availability arrays so it never leaks availability.
  func build(
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    positions : Map.Map<Common.PositionId, Store.Position>,
    checklists : Store.Checklists,
    checkoffs : Map.Map<Common.RoadieId, Phase23.OrientationCheckoff>,
    schedule : Map.Map<Common.EventId, Store.ScheduleEvent>,
    includeContactSet : Bool,
    demoActive : Bool,
  ) : Export.ExportData {
    let allPositions = positions.values().toArray();
    let active = roadies.values().filter(func r = r.isDemo == demoActive and r.status != #archived).toArray();

    // Overview rows: one per position, in position-id order.
    let sortedPositions = allPositions.sort(func(a, b) = Nat.compare(a.id, b.id));
    var fohTotal = 0;
    var bohTotal = 0;
    var fohTotalPar = 0;
    var bohTotalPar = 0;
    let overview = sortedPositions.map(func(p) {
      let hired = active.filter(func(r) = r.mainPositionId == p.id).size();
      let par = p.openingBuildTo;
      switch (p.house) {
        case (#foh) { fohTotal += hired; fohTotalPar += par };
        case (#boh) { bohTotal += hired; bohTotalPar += par };
      };
      {
        positionName = p.name;
        totalPar = par;
        hired;
        need = saturatingSub(par, hired);
      };
    });

    // Group rows by position name, in position-id order.
    let groups = sortedPositions.map(func(p) {
      let rows = active.filter(func(r) = r.mainPositionId == p.id).map(func(r) {
        toRow(r, positions, checklists, checkoffs.get(r.id), schedule, includeContactSet);
      });
      (p.name, rows);
    });

    {
      overview;
      fohTotal;
      bohTotal;
      grandTotal = fohTotal + bohTotal;
      fohTotalPar;
      fohNeed = saturatingSub(fohTotalPar, fohTotal);
      bohTotalPar;
      bohNeed = saturatingSub(bohTotalPar, bohTotal);
      grandTotalPar = fohTotalPar + bohTotalPar;
      grandNeed = saturatingSub(fohTotalPar + bohTotalPar, fohTotal + bohTotal);
      groups;
    };
  };

  /// Internal: one export row. Contact fields and availability are filled only
  /// when `includeContactSet` is true.
  func toRow(
    roadie : Roadie.Roadie,
    positions : Map.Map<Common.PositionId, Store.Position>,
    checklists : Store.Checklists,
    checkoff : ?Phase23.OrientationCheckoff,
    schedule : Map.Map<Common.EventId, Store.ScheduleEvent>,
    includeContactSet : Bool,
  ) : Export.ExportRow {
    let contact = roadie.contactSet;
    let availability : [Common.Shift] = if (includeContactSet) {
      switch (contact) {
        case (?cs) { cs.availability.map(func(s) = s.shift) };
        case null { [] };
      };
    } else {
      [];
    };
    let availabilityByDay : [(Common.Weekday, [Common.Shift])] = if (includeContactSet) {
      switch (contact) {
        case (?cs) { groupByDay(cs.availability) };
        case null { [] };
      };
    } else {
      [];
    };
    let availabilityHours : ?Text = if (includeContactSet) {
      switch (contact) {
        case (?cs) { hoursText(cs.availabilityHours) };
        case null { null };
      };
    } else {
      null;
    };
    let checked : [Text] = switch (checkoff) {
      case (?c) { c.paperworkItems };
      case null { [] };
    };
    let isChecked = func(item : Store.ChecklistItem) : Bool {
      checked.any(func(t) = t == item.id.toText());
    };
    // Onboarding is complete only when every enabled, applicable paperwork item
    // is ticked (not merely any one of them).
    let onboardingComplete = Phase23Lib.paperworkStatusWith(checklists, positions, roadie, checkoff) == #complete;
    // Policies & Procedures reflects that roadie's own item, not onboarding.
    let policiesComplete = checklists.paperwork.any(func(item) =
      item.enabled and item.text.toLower().contains(#text "policies") and isChecked(item)
    );
    // Alcohol Certificate reflects that roadie's own item, not the position flag.
    let alcoholCert = checklists.paperwork.any(func(item) =
      item.enabled and item.text.toLower().contains(#text "alcohol") and isChecked(item)
    );
    // The picked P&P class start (date and time), or null when none is picked.
    let ppClassStart : ?Common.DateTime = switch (roadie.ppClassEventId) {
      case (?eventId) {
        switch (schedule.get(eventId)) {
          case (?event) { ?event.start };
          case null { null };
        };
      };
      case null { null };
    };
    {
      dateHired = roadie.startDate;
      shirtSize = roadie.profile.shirtSize;
      weekdayLunch = roadie.profile.weekdayLunch;
      name = roadie.profile.name;
      favoriteTeam = roadie.profile.favoriteTeam;
      favoriteSnack = roadie.profile.favoriteSnack;
      favoriteDrink = roadie.profile.favoriteDrink;
      favoriteColor = roadie.profile.favoriteColor;
      email = if (includeContactSet) { switch (contact) { case (?cs) { ?cs.email }; case null { null } } } else { null };
      is18OrOlder = if (includeContactSet) { switch (contact) { case (?cs) { ?cs.is18OrOlder }; case null { null } } } else { null };
      is21OrOlder = if (includeContactSet) { switch (contact) { case (?cs) { ?cs.is21OrOlder }; case null { null } } } else { null };
      needsContact = roadie.needsContact.active;
      needsContactReason = roadie.needsContact.reason;
      availabilityByDay;
      onboardingComplete;
      policiesComplete;
      alcoholCert;
      foodHandlers = false;
      ppClassStart;
      availabilityHours;
      availability;
    };
  };

  /// Internal: `a - b`, clamped at zero, without a trapping Nat subtraction.
  func saturatingSub(a : Nat, b : Nat) : Nat {
    if (a <= b) { 0 } else { a - b };
  };

  /// Internal: group availability slots by weekday, in the fixed Wed–Tue order.
  func groupByDay(slots : [Roadie.AvailabilitySlot]) : [(Common.Weekday, [Common.Shift])] {
    let order : [Common.Weekday] = [#wed, #thu, #fri, #sat, #sun, #mon, #tue];
    order.map(func(day) {
      let shifts = slots.filter(func(s) = s.day == day).map(func(s) = s.shift);
      (day, shifts);
    });
  };

  /// Internal: render the per-day earliest start and latest finish times as one
  /// compact text, in the fixed Wed–Tue order, or null when no times were given.
  func hoursText(hours : [Roadie.AvailabilityHours]) : ?Text {
    if (hours.size() == 0) {
      return null;
    };
    let order : [Common.Weekday] = [#wed, #thu, #fri, #sat, #sun, #mon, #tue];
    let parts = order.filterMap(func(day) {
      switch (hours.find(func(h) = h.day == day)) {
        case (?h) { ?(weekdayLabel(day) # ": " # timeLabel(h.earliestStart) # " to " # timeLabel(h.latestEnd)) };
        case null { null };
      };
    });
    if (parts.size() == 0) { null } else { ?parts.values().join("; ") };
  };

  /// Internal: the short weekday label for the export.
  func weekdayLabel(day : Common.Weekday) : Text {
    switch (day) {
      case (#wed) "Wed";
      case (#thu) "Thu";
      case (#fri) "Fri";
      case (#sat) "Sat";
      case (#sun) "Sun";
      case (#mon) "Mon";
      case (#tue) "Tue";
    };
  };

  /// Internal: a minutes-after-midnight time as "h:mm AM/PM", where 1440 or more
  /// is after midnight of the same day (1:00 AM = 1500).
  func timeLabel(minutes : Nat) : Text {
    let m = minutes % 1440;
    let hour24 = m / 60;
    let minute = m % 60;
    let suffix = if (hour24 < 12) { "AM" } else { "PM" };
    let hour12 = if (hour24 % 12 == 0) { 12 } else { hour24 % 12 };
    let mm = if (minute < 10) { "0" # minute.toText() } else { minute.toText() };
    hour12.toText() # ":" # mm # " " # suffix;
  };
};
