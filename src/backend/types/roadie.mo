import Common "common";

module {
  /// One weekly check-in entry for a roadie: the store-local date and time of
  /// the check-in. One entry per week; a later check-in in the same week
  /// replaces that week's entry.
  public type WeeklyCheckIn = {
    at : Common.Timestamp;
  };

  /// The lifecycle status of a roadie card.
  public type RoadieStatus = {
    #hired;
    #paperworkDone;
    #oriented;
    #inTraining;
    #certified;
    #needsMoreTime;
    #active;
    #archived;
  };

  /// The derived hiring stage of a roadie, in order Hired → Paperwork Done →
  /// Oriented → In Training → Certified. Computed on every read from the
  /// roadie's status, roster state, paperwork and training check-ins; never
  /// stored and never set by hand. An archived roadie has no stage and is shown
  /// as Former.
  public type RoadieStage = {
    #hired;
    #paperworkDone;
    #oriented;
    #inTraining;
    #certified;
  };

  /// Why a roadie was archived.
  public type ArchiveReason = {
    #noShow;
    #quitDuringTraining;
    #tookAnotherJob;
    #letGo;
    #ncnsOrientation;
    #paperworkIncomplete;
    #other : Text;
  };

  /// Whether a roadie is still pending (hired, not yet shown up at an
  /// orientation session) or active (marked Present at an orientation
  /// session). Archived roadies are excluded from both counts.
  public type RosterState = {
    #pending;
    #active;
  };

  /// The contact set — visible only to Admin and Store Manager. Every signature
  /// lives here so non-managers never receive one: the roadie's drawn
  /// availability signature and the manager's separate approval signature.
  /// Date of birth, phone and emergency contact are no longer collected; the
  /// two age answers replace the date-of-birth age check.
  public type ContactSet = {
    email : Common.Email;
    /// "Are you 18 or older?" — true means yes.
    is18OrOlder : Bool;
    /// "Are you 21 or older?" — true means yes; false when the 18 answer is No.
    is21OrOlder : Bool;
    availability : [AvailabilitySlot];
    /// Optional per-day earliest start and latest finish times, stored as
    /// minutes after midnight of that day. Times after midnight are stored as
    /// 1440 or more (1:00 AM = 1500). Empty when no times were given. The
    /// existing AM/PM `availability` list is unchanged and still drives
    /// coverage, the People Matrix and every export.
    availabilityHours : [AvailabilityHours];
    availabilitySignature : ?Common.SignatureRef;
    availabilitySignedAt : ?Common.Timestamp;
    availabilityResignPending : Bool;
    managerSignature : ?Common.SignatureRef;
    managerSignedAt : ?Common.Timestamp;
    managerSignedBy : ?Principal;
  };

  /// One availability cell: a weekday and shift the roadie can work.
  public type AvailabilitySlot = {
    day : Common.Weekday;
    shift : Common.Shift;
  };

  /// One day's earliest start and latest finish, in minutes after midnight of
  /// that day. `latestEnd` is later than `earliestStart`; times after midnight
  /// count as later and are stored as 1440 or more (1:00 AM = 1500).
  public type AvailabilityHours = {
    day : Common.Weekday;
    earliestStart : Nat;
    latestEnd : Nat;
  };

  /// The non-contact profile fields shown on the card back.
  public type RoadieProfile = {
    name : Common.PersonName;
    preferredName : ?Text;
    hometown : ?Text;
    hobbies : ?Text;
    favoriteMovie : ?Text;
    favoriteSnack : ?Text;
    favoriteTeam : ?Text;
    favoriteDrink : ?Text;
    favoriteColor : ?Text;
    funFact : ?Text;
    goalHere : ?Text;
    positionAppliedFor : ?Text;
    shirtSize : ?Common.ShirtSize;
    hatSize : ?Common.HatSize;
    shiftsWantedPerWeek : ?Nat;
    weekdayLunch : ?Bool;
  };

  /// The "Needs contact" mark on a roadie: an on/off flag, an optional short
  /// reason (at most 200 characters), who set it and when. Set by any manager
  /// role that can approve sign-ups.
  public type NeedsContact = {
    active : Bool;
    reason : ?Text;
    setBy : ?Principal;
    setAt : ?Common.Timestamp;
  };

  /// A roadie card. `isMinor`, `birthdayMonthDay` and `stage` are non-sensitive
  /// derived values so the card back can show the birthday, a Minor badge and
  /// the hiring stage without exposing the date of birth. `isMinor` now means
  /// the "18 or older" answer is No. `stage` is recomputed on every read and
  /// never set by hand; it is null for an archived roadie, which is shown as
  /// Former.
  public type Roadie = {
    id : Common.RoadieId;
    profile : RoadieProfile;
    photo : ?Common.PhotoRef;
    /// The uncropped original photo, kept so the current photo can be
    /// re-cropped later without losing detail. Null for records that never had
    /// a crop; their original is simply the current photo.
    photoOriginal : ?Common.PhotoRef;
    /// A small square JPEG thumbnail (320 x 320 px, quality 0.75) made from the
    /// cropped photo, so list tiles can show a photo without loading the full
    /// bytes. Null until a thumbnail is made; the tile then falls back to the
    /// full photo. Never returned by the list queries.
    thumbnail : ?Common.PhotoRef;
    /// Demo-only photo URL. Set only by Load demo data; null for every real
    /// record. Used as the image when `photo` is absent.
    demoPhotoUrl : ?Text;
    mainPositionId : Common.PositionId;
    secondPositionId : ?Common.PositionId;
    crossTrainedPositionId : ?Common.PositionId;
    crewId : ?Common.CrewId;
    orientationEventId : ?Common.EventId;
    /// The roadie's picked P&P class event, or null when none is picked.
    ppClassEventId : ?Common.EventId;
    startDate : ?Common.DateOnly;
    status : RoadieStatus;
    corporateEmployeeId : ?Text;
    contactSet : ?ContactSet;
    isMinor : Bool;
    birthdayMonthDay : ?Text;
    /// The "Needs contact" mark. Always present; `active` is false when unset.
    needsContact : NeedsContact;
    archivedReason : ?ArchiveReason;
    archivedAt : ?Common.Timestamp;
    hiredAt : Common.Timestamp;
    hireDate : ?Common.Timestamp;
    signedBy : ?Principal;
    /// Pending until the roadie is marked Present at an orientation session,
    /// then active. Archived roadies keep their last state but are excluded
    /// from every pending/active count.
    rosterState : RosterState;
    /// True when this card is a demo record. Demo records are invisible while
    /// demo mode is off and never count toward on-hand, build-to, exports,
    /// gift bags or the store template.
    isDemo : Bool;
    /// The derived hiring stage. Null for an archived roadie (shown as Former).
    stage : ?RoadieStage;
    /// The label of the latest completed paperwork step, derived on every
    /// read. Non-null only while `stage` is `#hired` and at least one
    /// applicable, enabled paperwork item is checked: the `shortLabel` (or the
    /// item `text` when no short label is set) of the highest-ordered checked
    /// item in checklist order. Null when nothing is checked, for every other
    /// stage and for an archived roadie. Drives the in-between stage tag; the
    /// frontend appends the check mark.
    paperworkStep : ?Text;
    /// The roadie's weekly check-in list, newest week first. One entry per
    /// week; a later check-in in the same week replaces that week's entry.
    checkIns : [WeeklyCheckIn];
    /// The permanent roadie number, assigned in hire order when the roadie is
    /// hired and never reused or changed. Null for demo roadies, for any roadie
    /// that has not been hired, and for every non-hourly person (managers,
    /// trainers, admins and any other non-hourly role), who never receive a
    /// number and never consume one in the sequence.
    roadieNumber : ?Nat;
    /// Whether this roadie is an hourly employee. Only hourly roadies are
    /// issued a roadie number; a non-hourly person is never issued one and never
    /// advances the sequence. Defaults to true for existing records so the
    /// already-numbered hourly roadies keep their numbers.
    isHourly : Bool;
  };

  /// A crew. `leaderPrincipal` is the approved manager who owns the crew, or
  /// null when the crew has no owner yet. `isDemo` marks a demo crew.
  public type Crew = {
    id : Common.CrewId;
    name : Text;
    leaderPrincipal : ?Principal;
    isDemo : Bool;
  };

  /// A crew with its member counts, for the kiosk approval Crew dropdown. The
  /// count is pending + active roadies assigned to the crew; archived roadies
  /// are excluded. `isDemo` marks a demo crew.
  public type CrewSummary = {
    id : Common.CrewId;
    name : Text;
    leaderPrincipal : ?Principal;
    roadieCount : Nat;
    isDemo : Bool;
  };

  /// Per-position roster counts: on-hand roadies and open spots. `onHand`
  /// counts pending + active roadies (archived excluded); `pending` and
  /// `active` break that total down.
  public type RosterSummary = {
    positionId : Common.PositionId;
    positionName : Text;
    onHand : Nat;
    pending : Nat;
    active : Nat;
    buildTo : Nat;
    openSpots : Nat;
  };

  /// A single change-log entry. `isDemo` marks entries written while demo mode
  /// was on, so the change log can separate demo activity from real activity.
  /// `paperworkDetail` carries the item-by-item paperwork change for a
  /// `setPaperworkItems` entry — which items were checked or unchecked, by name
  /// — and is null for every other action.
  public type ChangeLogEntry = {
    id : Common.ChangeLogId;
    at : Common.Timestamp;
    by : Principal;
    action : Text;
    subjectRoadieId : ?Common.RoadieId;
    touchesContactSet : Bool;
    detail : Text;
    paperworkDetail : ?Text;
    isDemo : Bool;
  };
};
