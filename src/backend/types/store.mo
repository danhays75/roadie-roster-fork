import Common "common";

module {
  /// Store-level configuration edited on the Admin page.
  public type StoreInfo = {
    appName : Text;
    storeNumber : Text;
    locationName : Text;
    address : Text;
    storePhone : Common.Phone;
    openingDate : Common.DateOnly;
    timeZone : Common.TimeZone;
    amShiftStart : Common.TimeOfDay;
    amShiftEnd : Common.TimeOfDay;
    pmShiftStart : Common.TimeOfDay;
    pmShiftEnd : Common.TimeOfDay;
    leaderTalkName : Text;
    trainingGroupSize : Nat;
    leaderTalkSize : Nat;
    /// Whole-number P&P class size (default 25). The seat capacity of a P&P
    /// class event; a class with seatsTaken >= ppClassSize is full.
    ppClassSize : Nat;
    logo : ?Common.PhotoRef;
    secondaryLogo : ?Common.PhotoRef;
  };

  /// The two store logos returned by the public logo query. Both are optional;
  /// an absent logo is `null`.
  public type StoreLogos = {
    logo : ?Common.PhotoRef;
    secondaryLogo : ?Common.PhotoRef;
  };

  /// The non-sensitive store details a demo viewer may read while demo mode is
  /// on: the store name, opening date and positions. Every other store setting
  /// stays on the real role.
  public type StoreDemoView = {
    appName : Text;
    storeNumber : Text;
    locationName : Text;
    openingDate : Common.DateOnly;
    timeZone : Common.TimeZone;
    positions : [Position];
  };

  /// A position (station) with its build-to targets and requirements.
  ///
  /// `weekdayLunchPar` is the whole-number weekday lunch par for this position
  /// (default 0). `shiftsToCover` is exactly 14 whole numbers, one per shift in
  /// Wed AM, Wed PM, Thu AM, Thu PM, Fri AM, Fri PM, Sat AM, Sat PM, Sun AM,
  /// Sun PM, Mon AM, Mon PM, Tue AM, Tue PM order, meaning how many people of
  /// this position must work that shift (default all 0). Both are edited on
  /// Admin > Positions and drive the read-only Coverage view; they never change
  /// the build-to numbers.
  public type Position = {
    id : Common.PositionId;
    name : Text;
    house : Common.House;
    code : Text;
    openingBuildTo : Nat;
    afterOpeningBuildTo : Nat;
    needsAlcoholCert : Bool;
    minimumAge : Nat;
    /// Legacy default shirt and hat counts for this position, kept on the
    /// public API for the orientation and roster screens. Part of the store
    /// template.
    defaultShirts : Nat;
    defaultHats : Nat;
    /// Uniform defaults for this position: the shirt type (free text) and how
    /// many shirts, and the hat type (free text) and how many hats. Quantities
    /// accept 0. Part of the store template.
    shirtType : Text;
    shirtQty : Nat;
    hatType : Text;
    hatQty : Nat;
    /// Whole-number weekday lunch par (default 0).
    weekdayLunchPar : Nat;
    /// Exactly 14 whole numbers, one per shift in Wed AM … Tue PM order
    /// (default all 0).
    shiftsToCover : [Nat];
  };

  /// The minimal position shape the kiosk "Position Hired For" dropdown reads:
  /// only the id and name, never build-to numbers, shift grids or any other
  /// position data. Readable by the Kiosk role as well as Store Manager and
  /// Managing Partner.
  public type PositionOption = {
    id : Common.PositionId;
    name : Text;
  };

  /// A single build-to adjustment recorded as a +1/−1 delta.
  public type BuildToAdjustment = {
    positionId : Common.PositionId;
    openingDelta : Int;
    afterOpeningDelta : Int;
    at : Common.Timestamp;
    by : Principal;
  };

  /// The kind of an opening-schedule event. `#ppClass` is a Policies &
  /// Procedures class, separate from an orientation session.
  public type EventKind = {
    #deadline;
    #orientation;
    #trainingDay;
    #friendsAndFamily;
    #openingDay;
    #signOff;
    #other;
    #ppClass;
  };

  /// One upcoming P&P class option for the kiosk picker and the manager class
  /// dropdown: the event id, name, start and end, and the seat counts. No
  /// people data. `seatsTaken` counts pending sign-ups that picked the class
  /// plus non-archived roadies assigned to it in the current demo partition;
  /// `seatsLeft` is the store's P&P class size minus `seatsTaken` (0 when full).
  public type PpClassOption = {
    id : Common.EventId;
    name : Text;
    start : Common.DateTime;
    end : ?Common.DateTime;
    seatsTaken : Nat;
    seatsLeft : Nat;
  };

  /// One P&P class for the manager-readable list: every #ppClass event, past
  /// and upcoming, with its id, name, start, end and seat counts. No people
  /// data. `seatsTaken` and `seatsLeft` use the same counting rule as
  /// `PpClassOption`; `seatsLeft` is the store's P&P class size minus
  /// `seatsTaken`, never below zero.
  public type PpClassListItem = {
    id : Common.EventId;
    name : Text;
    start : Common.DateTime;
    end : ?Common.DateTime;
    seatsTaken : Nat;
    seatsLeft : Nat;
  };

  /// An opening-schedule event with a fixed identifier.
  public type ScheduleEvent = {
    id : Common.EventId;
    kind : EventKind;
    name : Text;
    start : Common.DateTime;
    end : ?Common.DateTime;
  };

  /// A checklist item (orientation uniform or paperwork). `itemType` is
  /// `#checkbox` for a simple tick or `#count` for a counted item (for example
  /// shirts or hats given); paperwork items are always `#checkbox`.
  ///
  /// `enabled` is meaningful only for paperwork items: a disabled paperwork
  /// item is hidden everywhere as if it did not exist (the roadie card
  /// checklist, the stage tags, paperwork counts and totals, the Paperwork Done
  /// stage, the orientation gate and the Practice run) and never blocks
  /// in-order completion. Orientation uniform items are always enabled.
  /// `shortLabel` is an optional short name for the paperwork step tag
  /// (for example "Alcohol Cert"); when null the tag uses `text`. Blank labels
  /// are stored as null.
  public type ChecklistItem = {
    id : Nat;
    text : Text;
    requiresAlcoholCert : Bool;
    minorOnly : Bool;
    itemType : Common.UniformItemType;
    enabled : Bool;
    shortLabel : ?Text;
  };

  /// The two editable checklists. Array order is the display and enforcement
  /// order. `paperwork` is ordered: Digital Paperwork, I-9 / W-4, Alcohol
  /// Certificate, Food Handler Card, Policies & Procedures, then any minor-only
  /// items. An item may only be checked when every applicable, enabled item
  /// above it is checked, and unchecking an item also unchecks every item below
  /// it. Disabled items are skipped entirely.
  public type Checklists = {
    orientationUniform : [ChecklistItem];
    paperwork : [ChecklistItem];
  };

  /// Retention settings in days.
  public type RetentionSettings = {
    archivedContactSetDays : Nat;
    notesDays : Nat;
    archivedPhotoDays : Nat;
    changeLogDays : Nat;
  };

  /// A saved store template (no people data).
  public type StoreTemplate = {
    name : Text;
    schedule : [ScheduleEvent];
    positions : [Position];
    checklists : Checklists;
    leaderTalkName : Text;
  };

  /// A position inside an exported/imported store template file. Carries only
  /// the fields the template needs; no people data.
  public type TemplatePosition = {
    name : Text;
    house : Common.House;
    code : Text;
    openingBuildTo : Nat;
    afterOpeningBuildTo : Nat;
    minimumAge : Nat;
    needsAlcoholCert : Bool;
    defaultShirts : Nat;
    defaultHats : Nat;
    shirtType : Text;
    shirtQty : Nat;
    hatType : Text;
    hatQty : Nat;
  };

  /// A schedule event inside a template file, expressed as whole days relative
  /// to the store's opening date (negative = before opening). `endOffsetDays`
  /// is null when the event has no end.
  public type TemplateScheduleEvent = {
    kind : EventKind;
    name : Text;
    startOffsetDays : Int;
    endOffsetDays : ?Int;
  };

  /// The downloadable/loadable store template file. Carries a version number,
  /// the schedule as days relative to opening, positions, checklists and the
  /// leader talk name and sizes. It deliberately carries no people data, logos,
  /// store number, city or opening date.
  public type StoreTemplateFile = {
    version : Nat;
    schedule : [TemplateScheduleEvent];
    positions : [TemplatePosition];
    checklists : Checklists;
    leaderTalkName : Text;
    leaderTalkSize : Nat;
    trainingGroupSize : Nat;
  };

  /// A preview of what a template load would replace, shown before confirming.
  public type TemplatePreview = {
    positionCount : Nat;
    scheduleCount : Nat;
    orientationUniformCount : Nat;
    paperworkCount : Nat;
    leaderTalkName : Text;
  };

  /// The outcome of loading a template. `#ok` carries the preview that was
  /// applied; `#err` explains why the load was refused.
  public type TemplateLoadResult = {
    #ok : TemplatePreview;
    #err : Text;
  };

  // --- Uniforms ---

  /// One size's share of the size curve, as a whole percentage. `size` is the
  /// size label (a shirt size or a hat size).
  public type SizeCurveEntry = {
    size : Text;
    percent : Nat;
  };

  /// The size curve used to project sizes for positions not yet filled: a
  /// percentage per shirt size and per hat size. Each set is intended to total
  /// 100%; a set that does not total 100% is saved with a warning, never
  /// blocked.
  public type SizeCurve = {
    shirts : [SizeCurveEntry];
    hats : [SizeCurveEntry];
  };

  /// The uniform settings edited on Admin > Uniforms: the size curve and the
  /// order buffer percentage (default 10).
  public type UniformSettings = {
    sizeCurve : SizeCurve;
    bufferPercent : Nat;
  };

  /// Which house the uniform order is filtered to.
  public type UniformHouseFilter = {
    #all;
    #foh;
    #boh;
  };

  /// One item-and-size row of the uniform order: the Hired count, the
  /// Projected count for unfilled build-to slots, and the Order total (with the
  /// buffer applied, rounded up).
  public type UniformOrderRow = {
    item : Text;
    size : Text;
    hired : Nat;
    projected : Nat;
    orderTotal : Nat;
  };

  /// A roadie missing a size, listed by name and id so the order page can link
  /// to their card.
  public type UniformSizeUnknownRow = {
    roadieId : Common.RoadieId;
    name : Text;
    missingShirt : Bool;
    missingHat : Bool;
  };

  /// The per-item totals row of the uniform order: the Hired, Projected and
  /// Order total summed across every size of one item.
  public type UniformOrderTotalsRow = {
    item : Text;
    hired : Nat;
    projected : Nat;
    orderTotal : Nat;
  };

  /// The uniform order for one house filter: the per-item-and-size rows, the
  /// per-item totals rows, plus the roadies missing a size.
  public type UniformOrderView = {
    filter : UniformHouseFilter;
    bufferPercent : Nat;
    rows : [UniformOrderRow];
    totals : [UniformOrderTotalsRow];
    sizeUnknown : [UniformSizeUnknownRow];
  };
};
