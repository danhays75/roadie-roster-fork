import Common "common";

/// Row shapes for the read-only OQL entities the AI assistant queries through
/// the Internet Computer MCP connector. Each type is a flat projection of a
/// stored record: only the columns the assistant may read, never email,
/// address, photos, signatures, date of birth, phone or emergency contact. The
/// `owner` column carries the subject principal the entity's `canSee` rule is
/// evaluated against; it is derived from the caller's real role, never stored
/// on the record.
///
/// Columns that may be absent on a stored record are projected to a plain
/// `Text`/`Nat` with an empty default (0 or ""), so the schema reports a real
/// type instead of `Null` and a value can always be shown.
module {
  /// One roadie row: identity, position, status, crew, orientation session,
  /// paperwork flags, uniform sizes, the two age answers, the Needs contact
  /// flag, final sign-off outcome and archived state.
  public type RoadieRow = {
    id : Common.RoadieId;
    owner : Text;
    name : Text;
    mainPositionId : Common.PositionId;
    secondPositionId : Common.PositionId;
    status : Text;
    crewId : Common.CrewId;
    orientationEventId : Common.EventId;
    /// The roadie's picked P&P class event id (0 when none) and its start time
    /// in nanoseconds (0 when none).
    ppClassEventId : Common.EventId;
    ppClassStart : Int;
    paperworkDone : Bool;
    paperworkStep : Text;
    shirtSize : Text;
    hatSize : Text;
    /// The roadie's per-day earliest start and latest finish times as one
    /// compact text, or "" when none were given.
    availabilityHours : Text;
    /// "Are you 18 or older?" — false when the contact set is absent.
    is18OrOlder : Bool;
    /// "Are you 21 or older?" — false when the contact set is absent.
    is21OrOlder : Bool;
    /// True when the roadie carries the "Needs contact" mark.
    needsContact : Bool;
    finalOutcome : Text;
    archived : Bool;
    isDemo : Bool;
    /// The permanent roadie number (0 when the roadie has none).
    roadieNumber : Nat;
    /// Whether the roadie is an hourly employee. Only hourly roadies carry a
    /// roadie number; a non-hourly person shows no number.
    isHourly : Bool;
  };

  /// One position row: name, build-to opening, build-to after opening, the
  /// on-hand count, the weekday lunch par and the 14 shifts-to-cover values
  /// (Wed AM … Tue PM) rendered as a compact comma-separated text.
  public type PositionRow = {
    id : Common.PositionId;
    owner : Text;
    name : Text;
    openingBuildTo : Nat;
    afterOpeningBuildTo : Nat;
    onHand : Nat;
    weekdayLunchPar : Nat;
    shiftsToCover : Text;
  };

  /// One pending sign-up row: id, name, position applied for, submitted time
  /// and the two age answers. No contact info or photos.
  public type PendingSignupRow = {
    id : Common.SignupId;
    owner : Text;
    name : Text;
    positionAppliedFor : Text;
    submittedAt : Common.Timestamp;
    /// The picked P&P class event id (0 when none) and its start time in
    /// nanoseconds (0 when none).
    ppClassEventId : Common.EventId;
    ppClassStart : Int;
    /// The applicant's per-day earliest start and latest finish times as one
    /// compact text, or "" when none were given.
    availabilityHours : Text;
    /// "Are you 18 or older?"
    is18OrOlder : Bool;
    /// "Are you 21 or older?"
    is21OrOlder : Bool;
    isDemo : Bool;
  };

  /// One P&P class row: the class event and its seat counts. Read-only; the
  /// same roles that can read orientation sessions can read it.
  public type PpClassRow = {
    id : Common.EventId;
    owner : Text;
    name : Text;
    start : Common.DateTime;
    end : Common.DateTime;
    seatsTaken : Nat;
    seatsLeft : Nat;
  };

  /// One orientation session row: the session and its date.
  public type OrientationSessionRow = {
    id : Common.EventId;
    owner : Text;
    name : Text;
    start : Common.DateTime;
  };

  /// One attendance row: roadie, session and present or not.
  public type AttendanceRow = {
    id : Nat;
    owner : Text;
    roadieId : Common.RoadieId;
    eventId : Common.EventId;
    present : Bool;
    isDemo : Bool;
  };

  /// One opening question row: id, section, area, question, answer, Final,
  /// ready for final, approvals, and the suggestion review/closure/reminder
  /// data: how many suggestions are open, how many are closed as incorporated
  /// (Accept or Worked in) or not adopted (Decline), how many open suggestions
  /// still have an assigned manager who has not reviewed them (so the question
  /// cannot be marked Final), and how many suggestions are still unreviewed by
  /// an assigned manager 48 hours after they were posted.
  public type OpeningQuestionRow = {
    id : Nat;
    owner : Text;
    sectionTitle : Text;
    area : Text;
    question : Text;
    answer : Text;
    final : Bool;
    readyForFinal : Bool;
    approvalCount : Nat;
    openSuggestionCount : Nat;
    incorporatedCount : Nat;
    notAdoptedCount : Nat;
    pendingReviewCount : Nat;
    unreviewedReminderCount : Nat;
  };

  /// One crew event row: event, start, place and cancelled.
  public type CrewEventRow = {
    id : Common.CrewEventId;
    owner : Text;
    name : Text;
    start : Common.DateTime;
    place : Text;
    cancelled : Bool;
    isDemo : Bool;
  };

  /// One event answer row: roadie, answer and attendance.
  public type EventAnswerRow = {
    key : Text;
    owner : Text;
    eventId : Common.CrewEventId;
    roadieId : Common.RoadieId;
    answer : Text;
    attendance : Text;
    isDemo : Bool;
  };

  /// One trainer note row: roadie, author name, did well, work on and created
  /// time.
  public type TrainerNoteRow = {
    id : Nat;
    owner : Text;
    roadieId : Common.RoadieId;
    authorName : Text;
    didWell : Text;
    workOn : Text;
    createdAt : Common.Timestamp;
    isDemo : Bool;
  };

  /// One alert row: type, roadie, created time and acknowledged.
  public type AlertRow = {
    id : Common.AlertId;
    owner : Text;
    kind : Text;
    roadieId : Common.RoadieId;
    createdAt : Common.Timestamp;
    acknowledged : Bool;
  };

  /// The caller's own access row: their principal, real role, whether they are
  /// registered and approved, and when their access ends. One row per caller.
  public type MyAccessRow = {
    principal : Principal;
    owner : Text;
    role : Text;
    registered : Bool;
    approved : Bool;
    accessEndsAt : ?Common.Timestamp;
  };

  /// One activity-session row: the person, their role at sign-in, sign-in and
  /// sign-out times, total time and number of pages viewed. Readable only by the
  /// Managing Partner.
  public type ActivitySessionRow = {
    id : Nat;
    owner : Text;
    displayName : Text;
    role : Text;
    signedInAt : Common.Timestamp;
    signedOutAt : ?Common.Timestamp;
    totalDurationNs : Int;
    pageCount : Nat;
  };

  /// One shift-coverage row per position: the position, its house, whether a
  /// shifts-to-cover grid is set, and the weekly totals (shifts needed, shift
  /// capacity, short shifts and still to hire). Read-only; never changes pars
  /// or build-to numbers.
  public type CoverageRow = {
    positionId : Common.PositionId;
    owner : Text;
    positionName : Text;
    house : Text;
    hasGrid : Bool;
    shiftsNeeded : Nat;
    shiftCapacity : Nat;
    shortShifts : Nat;
    stillToHire : Nat;
  };
};
