import Common "common";

module {
  /// One row of a position-group export tab. The Full export fills the whole
  /// contact set (email, the two age answers, availability by day and shift);
  /// the Shareable export leaves those fields null/empty. Date of birth, phone
  /// and emergency contact are no longer exported.
  public type ExportRow = {
    dateHired : ?Common.DateOnly;
    shirtSize : ?Text;
    weekdayLunch : ?Bool;
    name : Text;
    favoriteTeam : ?Text;
    favoriteSnack : ?Text;
    favoriteDrink : ?Text;
    favoriteColor : ?Text;
    email : ?Common.Email;
    /// "Are you 18 or older?" — null when the contact set is not included.
    is18OrOlder : ?Bool;
    /// "Are you 21 or older?" — null when the contact set is not included.
    is21OrOlder : ?Bool;
    /// The "Needs contact" mark, always present (false when unset).
    needsContact : Bool;
    /// The optional "Needs contact" reason, or null when none.
    needsContactReason : ?Text;
    availabilityByDay : [(Common.Weekday, [Common.Shift])];
    onboardingComplete : Bool;
    policiesComplete : Bool;
    alcoholCert : Bool;
    foodHandlers : Bool;
    /// The roadie's picked P&P class start (date and time), or null when none
    /// is picked. Shown as the "P&P class" column in both exports.
    ppClassStart : ?Common.DateTime;
    /// The roadie's per-day earliest start and latest finish times, rendered as
    /// one compact text (for example "Wed: 10:00 AM to 1:00 AM; ..."), or null
    /// when no times were given. Shown as one extra column at the end of the
    /// Full export; every existing column is unchanged.
    availabilityHours : ?Text;
    availability : [Common.Shift];
  };

  /// One row of the Staff Pars and Overview tab.
  public type OverviewRow = {
    positionName : Text;
    totalPar : Nat;
    hired : Nat;
    need : Nat;
  };

  /// The full export payload. `fohTotal`/`bohTotal`/`grandTotal` are hired
  /// counts; the matching `*TotalPar` and `*Need` fields fill the Total Par and
  /// Need cells of the FOH, BOH and Grand total rows on the overview sheet.
  public type ExportData = {
    overview : [OverviewRow];
    fohTotal : Nat;
    bohTotal : Nat;
    grandTotal : Nat;
    fohTotalPar : Nat;
    fohNeed : Nat;
    bohTotalPar : Nat;
    bohNeed : Nat;
    grandTotalPar : Nat;
    grandNeed : Nat;
    groups : [(Text, [ExportRow])];
  };

  // --- People Matrix download ---

  /// One position block row of the People Matrix download: the roadie's
  /// per-column values. `firstName`/`lastName` are split at the last space for
  /// the Servers sheet; every other sheet uses `name`. Dates are real Excel
  /// dates; `Y` flags are true/false and render as "Y" or blank. `foodHandlers`
  /// is always false (not used at #975) so the column stays blank. Date of
  /// birth and phone are no longer exported; the two age answers replace the
  /// date-of-birth column.
  public type PeopleMatrixRow = {
    number : Nat;
    dateHired : ?Common.DateOnly;
    weekdayLunch : Bool;
    shirtSize : ?Text;
    name : Text;
    firstName : Text;
    lastName : Text;
    /// "Are you 18 or older?" — null when the contact set is not included.
    is18OrOlder : ?Bool;
    /// "Are you 21 or older?" — null when the contact set is not included.
    is21OrOlder : ?Bool;
    onboardingDateComplete : ?Common.DateOnly;
    onboardingPay : ?Common.DateOnly;
    directDeposit : Bool;
    payCard : Bool;
    policiesDate : ?Common.DateOnly;
    policiesPay : ?Common.DateOnly;
    alcoholCertComplete : Bool;
    alcoholCertPaid : ?Common.DateOnly;
    foodHandlers : Bool;
    /// The check-in date in each of the 7 weeks ending this week (Wednesdays),
    /// oldest first; null when no check-in that week.
    weeklyCheckIns : [?Common.DateOnly];
    /// 14 availability flags in Wed AM … Tue PM order.
    availability : [Bool];
    /// Shifts wanted per week (Servers only); null when unset.
    shiftsWantedPerWeek : ?Nat;
  };

  /// One position block of the People Matrix download: the position name, the
  /// combined-sheet block label, and its rows.
  public type PeopleMatrixBlock = {
    positionName : Text;
    blockLabel : Text;
    rows : [PeopleMatrixRow];
  };

  /// One Staff Pars and Overview row of the People Matrix download.
  public type StaffParsRow = {
    positionName : Text;
    totalPar : Nat;
    hired : Nat;
    weekdayPar : Nat;
    weekdayLunch : Nat;
    need : Int;
  };

  /// One shift-coverage cell of the Shift Coverage sheet: the 14 shifts as
  /// columns, with Needed, Available, Covered and Short per shift.
  public type ShiftCoverageBlock = {
    positionName : Text;
    needed : [Nat];
    available : [Nat];
    covered : [Nat];
    short : [Nat];
    shiftsNeededPerWeek : Nat;
    shiftCapacity : Nat;
    shortShifts : Nat;
    stillToHire : Nat;
  };

  /// The People Matrix download payload: the sheet order, the Staff Pars rows,
  /// the position blocks and the Shift Coverage blocks.
  public type PeopleMatrixData = {
    staffPars : [StaffParsRow];
    blocks : [PeopleMatrixBlock];
    coverage : [ShiftCoverageBlock];
  };
};
