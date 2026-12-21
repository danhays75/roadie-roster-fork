import AccessControl "mo:caffeineai-authorization/access-control";
import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Time "mo:core/Time";

module {
  // --- Inlined stable types (migrations must be self-contained) ---

  type Timestamp = Int;
  type DateOnly = Int;
  type TimeOfDay = Nat;
  type TimeZone = Text;
  type Phone = Text;
  type Email = Text;
  type PersonName = Text;
  type ShirtSize = Text;
  type HatSize = Text;
  type PhotoRef = Blob;
  type SignatureRef = Blob;

  type Role = {
    #admin;
    #managingPartner;
    #kitchenManager;
    #serviceManager;
    #storeManager;
    #trainingManager;
    #leadership;
    #visitingManager;
    #trainer;
    #kiosk;
    #integration;
  };

  type House = { #foh; #boh };
  type Shift = { #am; #pm };
  type Weekday = { #wed; #thu; #fri; #sat; #sun; #mon; #tue };

  type UniformItemType = { #checkbox; #count };

  type StoreInfo = {
    appName : Text;
    storeNumber : Text;
    locationName : Text;
    address : Text;
    storePhone : Phone;
    openingDate : DateOnly;
    timeZone : TimeZone;
    amShiftStart : TimeOfDay;
    amShiftEnd : TimeOfDay;
    pmShiftStart : TimeOfDay;
    pmShiftEnd : TimeOfDay;
    leaderTalkName : Text;
    trainingGroupSize : Nat;
    leaderTalkSize : Nat;
    ppClassSize : Nat;
    logo : ?PhotoRef;
    secondaryLogo : ?PhotoRef;
  };

  type Position = {
    id : Nat;
    name : Text;
    house : House;
    code : Text;
    openingBuildTo : Nat;
    afterOpeningBuildTo : Nat;
    needsAlcoholCert : Bool;
    minimumAge : Nat;
    defaultShirts : Nat;
    defaultHats : Nat;
    shirtType : Text;
    shirtQty : Nat;
    hatType : Text;
    hatQty : Nat;
    weekdayLunchPar : Nat;
    shiftsToCover : [Nat];
  };

  type BuildToAdjustment = {
    positionId : Nat;
    openingDelta : Int;
    afterOpeningDelta : Int;
    at : Timestamp;
    by : Principal;
  };

  type EventKind = {
    #deadline;
    #orientation;
    #trainingDay;
    #friendsAndFamily;
    #openingDay;
    #signOff;
    #other;
    #ppClass;
  };

  type ScheduleEvent = {
    id : Nat;
    kind : EventKind;
    name : Text;
    start : Timestamp;
    end : ?Timestamp;
  };

  type ChecklistItem = {
    id : Nat;
    text : Text;
    requiresAlcoholCert : Bool;
    minorOnly : Bool;
    itemType : UniformItemType;
    enabled : Bool;
    shortLabel : ?Text;
  };

  type Checklists = {
    orientationUniform : [ChecklistItem];
    paperwork : [ChecklistItem];
  };

  type RetentionSettings = {
    archivedContactSetDays : Nat;
    notesDays : Nat;
    archivedPhotoDays : Nat;
    changeLogDays : Nat;
  };

  type StoreTemplate = {
    name : Text;
    schedule : [ScheduleEvent];
    positions : [Position];
    checklists : Checklists;
    leaderTalkName : Text;
  };

  type RoadieStatus = {
    #hired;
    #paperworkDone;
    #oriented;
    #inTraining;
    #certified;
    #needsMoreTime;
    #active;
    #archived;
  };

  type ArchiveReason = {
    #noShow;
    #quitDuringTraining;
    #tookAnotherJob;
    #letGo;
    #ncnsOrientation;
    #paperworkIncomplete;
    #other : Text;
  };

  type RosterState = { #pending; #active };

  type AvailabilitySlot = { day : Weekday; shift : Shift };

  type AvailabilityHours = {
    day : Weekday;
    earliestStart : Nat;
    latestEnd : Nat;
  };

  // Old ContactSet: carries phone, emergency contact and date of birth.
  type OldContactSet = {
    phone : Phone;
    email : Email;
    emergencyContactName : Text;
    emergencyContactPhone : Phone;
    dateOfBirth : DateOnly;
    availability : [AvailabilitySlot];
    availabilityHours : [AvailabilityHours];
    availabilitySignature : ?SignatureRef;
    availabilitySignedAt : ?Timestamp;
    availabilityResignPending : Bool;
    managerSignature : ?SignatureRef;
    managerSignedAt : ?Timestamp;
    managerSignedBy : ?Principal;
  };

  // New ContactSet: the two age answers replace date of birth, phone and
  // emergency contact. Email and every other field are unchanged.
  type ContactSet = {
    email : Email;
    is18OrOlder : Bool;
    is21OrOlder : Bool;
    availability : [AvailabilitySlot];
    availabilityHours : [AvailabilityHours];
    availabilitySignature : ?SignatureRef;
    availabilitySignedAt : ?Timestamp;
    availabilityResignPending : Bool;
    managerSignature : ?SignatureRef;
    managerSignedAt : ?Timestamp;
    managerSignedBy : ?Principal;
  };

  type RoadieProfile = {
    name : PersonName;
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
    shirtSize : ?ShirtSize;
    hatSize : ?HatSize;
    shiftsWantedPerWeek : ?Nat;
    weekdayLunch : ?Bool;
  };

  type RoadieStage = {
    #hired;
    #paperworkDone;
    #oriented;
    #inTraining;
    #certified;
  };

  type WeeklyCheckIn = { at : Timestamp };

  type NeedsContact = {
    active : Bool;
    reason : ?Text;
    setBy : ?Principal;
    setAt : ?Timestamp;
  };

  // Old Roadie (old ContactSet, no needsContact).
  type OldRoadie = {
    id : Nat;
    profile : RoadieProfile;
    photo : ?PhotoRef;
    photoOriginal : ?PhotoRef;
    demoPhotoUrl : ?Text;
    mainPositionId : Nat;
    secondPositionId : ?Nat;
    crossTrainedPositionId : ?Nat;
    crewId : ?Nat;
    orientationEventId : ?Nat;
    ppClassEventId : ?Nat;
    startDate : ?DateOnly;
    status : RoadieStatus;
    corporateEmployeeId : ?Text;
    contactSet : ?OldContactSet;
    isMinor : Bool;
    birthdayMonthDay : ?Text;
    archivedReason : ?ArchiveReason;
    archivedAt : ?Timestamp;
    hiredAt : Timestamp;
    hireDate : ?Timestamp;
    signedBy : ?Principal;
    rosterState : RosterState;
    isDemo : Bool;
    stage : ?RoadieStage;
    paperworkStep : ?Text;
    checkIns : [WeeklyCheckIn];
    roadieNumber : ?Nat;
    isHourly : Bool;
  };

  // New Roadie (new ContactSet, adds needsContact).
  type Roadie = {
    id : Nat;
    profile : RoadieProfile;
    photo : ?PhotoRef;
    photoOriginal : ?PhotoRef;
    demoPhotoUrl : ?Text;
    mainPositionId : Nat;
    secondPositionId : ?Nat;
    crossTrainedPositionId : ?Nat;
    crewId : ?Nat;
    orientationEventId : ?Nat;
    ppClassEventId : ?Nat;
    startDate : ?DateOnly;
    status : RoadieStatus;
    corporateEmployeeId : ?Text;
    contactSet : ?ContactSet;
    isMinor : Bool;
    birthdayMonthDay : ?Text;
    needsContact : NeedsContact;
    archivedReason : ?ArchiveReason;
    archivedAt : ?Timestamp;
    hiredAt : Timestamp;
    hireDate : ?Timestamp;
    signedBy : ?Principal;
    rosterState : RosterState;
    isDemo : Bool;
    stage : ?RoadieStage;
    paperworkStep : ?Text;
    checkIns : [WeeklyCheckIn];
    roadieNumber : ?Nat;
    isHourly : Bool;
  };

  type Crew = { id : Nat; name : Text; leaderPrincipal : ?Principal; isDemo : Bool };

  type ChangeLogEntry = {
    id : Nat;
    at : Timestamp;
    by : Principal;
    action : Text;
    subjectRoadieId : ?Nat;
    touchesContactSet : Bool;
    detail : Text;
    paperworkDetail : ?Text;
    isDemo : Bool;
  };

  type SignupStatus = { #pending; #approved : Nat; #rejected };

  // Old SignupSubmission (old ContactSet).
  type OldSignupSubmission = {
    id : Nat;
    submittedAt : Timestamp;
    profile : RoadieProfile;
    photo : ?PhotoRef;
    photoOriginal : ?PhotoRef;
    demoPhotoUrl : ?Text;
    signature : ?SignatureRef;
    contactSet : OldContactSet;
    status : SignupStatus;
    ppClassEventId : ?Nat;
    isDemo : Bool;
    isHourly : Bool;
  };

  // New SignupSubmission (new ContactSet).
  type SignupSubmission = {
    id : Nat;
    submittedAt : Timestamp;
    profile : RoadieProfile;
    photo : ?PhotoRef;
    photoOriginal : ?PhotoRef;
    demoPhotoUrl : ?Text;
    signature : ?SignatureRef;
    contactSet : ContactSet;
    status : SignupStatus;
    ppClassEventId : ?Nat;
    isDemo : Bool;
    isHourly : Bool;
  };

  type StaffProfile = {
    fullName : PersonName;
    requestedRole : Role;
    title : Text;
    homeStoreNumber : Text;
    homeStoreCity : Text;
    preferredName : ?Text;
    workPhone : ?Phone;
    workEmail : ?Email;
    photo : ?PhotoRef;
    demoPhotoUrl : ?Text;
    trainerPositionIds : [Nat];
    arrivalDate : ?DateOnly;
    departureDate : ?DateOnly;
    hometown : ?Text;
    hobbies : ?Text;
    favoriteTeam : ?Text;
    favoriteSnack : ?Text;
    favoriteDrink : ?Text;
    favoriteColor : ?Text;
    funFact : ?Text;
    goalHere : ?Text;
    shirtSize : ?ShirtSize;
    hatSize : ?HatSize;
  };

  type AccessGrant = {
    principal : Principal;
    role : Role;
    approvedAt : Timestamp;
    approvedBy : Principal;
    accessEndsAt : ?Timestamp;
    trainerPositionIds : [Nat];
    linkedRoadieId : ?Nat;
    staffProfile : ?StaffProfile;
  };

  type PendingUser = {
    principal : Principal;
    requestedAt : Timestamp;
    staffProfile : ?StaffProfile;
  };

  type PaySetup = { #directDeposit; #payCard; #notSet };
  type PaperworkItemDate = { itemId : Text; date : DateOnly };

  type OrientationCheckoff = {
    roadieId : Nat;
    uniformItems : [Text];
    uniformCounts : [(Nat, Nat)];
    paperworkItems : [Text];
    paperworkDates : [PaperworkItemDate];
    paidDates : [(Text, ?DateOnly)];
    paySetup : PaySetup;
    shirtsCount : Nat;
    hatsCount : Nat;
    updatedAt : Timestamp;
    isDemo : Bool;
  };

  type AttendanceState = { #present; #late; #absent };

  type AttendanceRecord = {
    roadieId : Nat;
    eventId : ?Nat;
    shift : ?Shift;
    state : AttendanceState;
    recordedAt : Timestamp;
    recordedBy : Principal;
    isDemo : Bool;
  };

  type ShiftBoardGroup = {
    trainerPrincipal : Principal;
    capacity : Nat;
    roadieIds : [Nat];
  };

  type ShiftBoard = {
    eventId : Nat;
    shift : Shift;
    groups : [ShiftBoardGroup];
    offRoadieIds : [Nat];
    editedAt : Timestamp;
    isDemo : Bool;
  };

  type GroupChangeNotice = {
    id : Nat;
    trainerPrincipal : Principal;
    eventId : Nat;
    shift : Shift;
    shiftLabel : Text;
    addedNames : [Text];
    removedNames : [Text];
    editorName : Text;
    createdAt : Timestamp;
    dismissed : Bool;
    isDemo : Bool;
  };

  type TrainerNote = {
    id : Nat;
    author : Principal;
    roadieId : Nat;
    shift : Shift;
    day : DateOnly;
    didWell : Text;
    workOn : Text;
    createdAt : Timestamp;
    isDemo : Bool;
  };

  type LeaderTalk = {
    id : Nat;
    name : Text;
    day : DateOnly;
    attendees : [Nat];
    isDemo : Bool;
  };

  type SignOffOutcome = { #certified; #needsMoreTime : Text };

  type FinalSignOff = {
    roadieId : Nat;
    outcome : SignOffOutcome;
    futureTrainer : Bool;
    signedBy : Principal;
    signedAt : Timestamp;
    isDemo : Bool;
  };

  type Alert = {
    id : Nat;
    message : Text;
    createdAt : Timestamp;
    acknowledged : Bool;
  };

  type CheckInState = { #present; #late; #absent };

  type CheckInRecord = {
    eventId : Nat;
    shift : Shift;
    roadieId : Nat;
    state : CheckInState;
    lateAt : ?Timestamp;
    excused : ?Text;
    recordedBy : Principal;
    recordedAt : Timestamp;
    isDemo : Bool;
  };

  type AbsentAlertKind = { #absent };

  type AbsentAlert = {
    id : Nat;
    eventId : Nat;
    shift : Shift;
    roadieId : Nat;
    kind : AbsentAlertKind;
    excused : ?Text;
    archived : Bool;
    createdAt : Timestamp;
    isDemo : Bool;
  };

  type Counters = {
    var nextRoadieId : Nat;
    var nextPositionId : Nat;
    var nextEventId : Nat;
    var nextCrewId : Nat;
    var nextSignupId : Nat;
    var nextChangeLogId : Nat;
    var nextTrainingGroupId : Nat;
    var nextLeaderTalkId : Nat;
    var nextAlertId : Nat;
    var nextAttendanceId : Nat;
    var nextTrainerNoteId : Nat;
    var nextBuildToAdjustmentId : Nat;
    var nextGroupChangeNoticeId : Nat;
    var nextAbsentAlertId : Nat;
    var nextOpeningQuestionId : Nat;
    var nextSuggestionId : Nat;
    var nextCommentId : Nat;
    var nextQuestionHistoryId : Nat;
    var nextNudgeId : Nat;
    var nextCrewEventId : Nat;
    var nextRoadieNumber : Nat;
  };

  type DemoRole = {
    #admin;
    #storeManager;
    #trainingManager;
    #trainer;
    #visitingManager;
    #leadership;
    #kiosk;
  };

  type DemoShift = { #am; #pm };

  type PretendDate = { day : DateOnly; shift : DemoShift };

  type DemoRoleEntry = {
    role : DemoRole;
    stations : [Nat];
  };

  type DemoState = {
    var enabled : Bool;
    var turnedOnAt : ?Timestamp;
    var autoOffAt : ?Timestamp;
    var pretendDate : ?PretendDate;
    var demoRoles : Map.Map<Principal, DemoRoleEntry>;
    var demoTrainerAs : Map.Map<Principal, Principal>;
    var demoManagerAs : Map.Map<Principal, Principal>;
  };

  type SizeCurveEntry = { size : Text; percent : Nat };

  type SizeCurve = {
    shirts : [SizeCurveEntry];
    hats : [SizeCurveEntry];
  };

  type UniformSettings = {
    sizeCurve : SizeCurve;
    bufferPercent : Nat;
  };

  type QuestionArea = { #kitchen; #service; #both; #dan };
  type SuggestionState = { #open; #accepted; #declined };

  type Approval = { principal : Principal; at : Timestamp };

  type SuggestionClosure = { #incorporated; #notAdopted };
  type ReviewChoice = { #support; #dontSupport };
  type SuggestionReview = {
    reviewer : Principal;
    choice : ReviewChoice;
    comment : Text;
    reviewedAt : Timestamp;
  };
  type Suggestion = {
    id : Nat;
    author : Principal;
    proposedAnswer : Text;
    note : Text;
    createdAt : Timestamp;
    discussionEndsAt : Timestamp;
    state : SuggestionState;
    decidedBy : ?Principal;
    decidedAt : ?Timestamp;
    reviews : [SuggestionReview];
    workedInBy : ?Principal;
    workedInAt : ?Timestamp;
    closure : ?SuggestionClosure;
  };

  type Comment = {
    id : Nat;
    author : Principal;
    text : Text;
    createdAt : Timestamp;
    suggestionId : ?Nat;
  };

  type OpeningQuestion = {
    id : Nat;
    sectionTitle : Text;
    sectionOrder : Nat;
    number : Nat;
    order : Nat;
    question : Text;
    area : QuestionArea;
    answer : Text;
    approvals : [Approval];
    finalizedBy : ?Principal;
    finalizedAt : ?Timestamp;
    suggestions : [Suggestion];
    comments : [Comment];
    updatedAt : Timestamp;
    updatedBy : Principal;
    isDemo : Bool;
  };

  type EmailSettings = { enabled : Bool };

  type QuestionChangeKind = {
    #answerEdited;
    #approved;
    #approvalWithdrawn;
    #markedFinal;
    #reopened;
    #suggestionAccepted;
    #suggestionDeclined;
    #suggestionReviewed;
    #suggestionWorkedIn;
  };

  type QuestionHistoryEntry = {
    id : Nat;
    questionId : Nat;
    at : Timestamp;
    by : Principal;
    kind : QuestionChangeKind;
    oldAnswer : ?Text;
    newAnswer : ?Text;
  };

  type FinishBySettings = { finishBy : ?DateOnly };

  type Nudge = {
    manager : Principal;
    sender : Principal;
    day : DateOnly;
    pendingCount : Nat;
    sentAt : Timestamp;
  };

  type DailyEmailState = {
    var lastSentAt : ?Timestamp;
    var lastRecipientCount : Nat;
    lastSentDay : Map.Map<Principal, DateOnly>;
  };

  type CrewEvent = {
    id : Nat;
    name : Text;
    start : Timestamp;
    place : Text;
    note : ?Text;
    cancelled : Bool;
    isDemo : Bool;
  };

  type EventAnswer = { #going; #cantGo; #noAnswer };
  type EventAttendance = { #yes; #no; #notMarked };

  type EventInvite = {
    eventId : Nat;
    roadieId : Nat;
    answer : EventAnswer;
    reason : ?Text;
    followUpNote : ?Text;
    attendance : EventAttendance;
    updatedBy : Principal;
    updatedAt : Timestamp;
    isDemo : Bool;
  };

  type ActivitySession = {
    id : Nat;
    principal : Principal;
    displayName : Text;
    role : Role;
    signedInAt : Timestamp;
    signedOutAt : ?Timestamp;
    lastHeartbeatAt : Timestamp;
    totalDurationNs : Int;
    pageCount : Nat;
  };

  type ActivityPageVisit = {
    id : Nat;
    sessionId : Nat;
    pageName : Text;
    recordLabel : ?Text;
    startedAt : Timestamp;
    lastHeartbeatAt : Timestamp;
    endedAt : ?Timestamp;
    durationNs : Int;
  };

  // OldActor equals the NewActor of 00000042 (the previously deployed shape).
  public type OldActor = {
    accessControlState : AccessControl.AccessControlState;
    storeInfo : { var value : StoreInfo };
    positions : Map.Map<Nat, Position>;
    buildToAdjustments : Map.Map<Nat, BuildToAdjustment>;
    schedule : Map.Map<Nat, ScheduleEvent>;
    checklists : { var value : Checklists };
    retention : { var value : RetentionSettings };
    storeTemplates : Map.Map<Text, StoreTemplate>;
    roadies : Map.Map<Nat, OldRoadie>;
    crews : Map.Map<Nat, Crew>;
    changeLog : Map.Map<Nat, ChangeLogEntry>;
    signups : Map.Map<Nat, OldSignupSubmission>;
    accessGrants : Map.Map<Principal, AccessGrant>;
    pendingUsers : Map.Map<Principal, PendingUser>;
    orientationCheckoffs : Map.Map<Nat, OrientationCheckoff>;
    attendance : Map.Map<Nat, AttendanceRecord>;
    shiftBoards : Map.Map<Text, ShiftBoard>;
    groupChangeNotices : Map.Map<Nat, GroupChangeNotice>;
    trainerNotes : Map.Map<Nat, TrainerNote>;
    leaderTalks : Map.Map<Nat, LeaderTalk>;
    finalSignOffs : Map.Map<Nat, FinalSignOff>;
    alerts : Map.Map<Nat, Alert>;
    checkIns : Map.Map<Text, CheckInRecord>;
    absentAlerts : Map.Map<Nat, AbsentAlert>;
    counters : Counters;
    kioskPin : { var value : ?Text };
    demoState : DemoState;
    uniformSettings : { var value : UniformSettings };
    openingQuestions : Map.Map<Nat, OpeningQuestion>;
    openingQuestionEmailSettings : { var value : EmailSettings };
    openingQuestionHistory : Map.Map<Nat, QuestionHistoryEntry>;
    openingQuestionFinishBy : { var value : FinishBySettings };
    openingQuestionNudges : Map.Map<Principal, Nudge>;
    openingQuestionDailyEmail : DailyEmailState;
    crewEvents : Map.Map<Nat, CrewEvent>;
    eventInvites : Map.Map<Text, EventInvite>;
    weeklyCheckIns : Map.Map<Nat, [WeeklyCheckIn]>;
    activitySessions : Map.Map<Nat, ActivitySession>;
    activityPageVisits : Map.Map<Nat, ActivityPageVisit>;
    activityCounters : { var nextActivitySessionId : Nat; var nextActivityPageVisitId : Nat };
  };

  public type NewActor = {
    accessControlState : AccessControl.AccessControlState;
    storeInfo : { var value : StoreInfo };
    positions : Map.Map<Nat, Position>;
    buildToAdjustments : Map.Map<Nat, BuildToAdjustment>;
    schedule : Map.Map<Nat, ScheduleEvent>;
    checklists : { var value : Checklists };
    retention : { var value : RetentionSettings };
    storeTemplates : Map.Map<Text, StoreTemplate>;
    roadies : Map.Map<Nat, Roadie>;
    crews : Map.Map<Nat, Crew>;
    changeLog : Map.Map<Nat, ChangeLogEntry>;
    signups : Map.Map<Nat, SignupSubmission>;
    accessGrants : Map.Map<Principal, AccessGrant>;
    pendingUsers : Map.Map<Principal, PendingUser>;
    orientationCheckoffs : Map.Map<Nat, OrientationCheckoff>;
    attendance : Map.Map<Nat, AttendanceRecord>;
    shiftBoards : Map.Map<Text, ShiftBoard>;
    groupChangeNotices : Map.Map<Nat, GroupChangeNotice>;
    trainerNotes : Map.Map<Nat, TrainerNote>;
    leaderTalks : Map.Map<Nat, LeaderTalk>;
    finalSignOffs : Map.Map<Nat, FinalSignOff>;
    alerts : Map.Map<Nat, Alert>;
    checkIns : Map.Map<Text, CheckInRecord>;
    absentAlerts : Map.Map<Nat, AbsentAlert>;
    counters : Counters;
    kioskPin : { var value : ?Text };
    demoState : DemoState;
    uniformSettings : { var value : UniformSettings };
    openingQuestions : Map.Map<Nat, OpeningQuestion>;
    openingQuestionEmailSettings : { var value : EmailSettings };
    openingQuestionHistory : Map.Map<Nat, QuestionHistoryEntry>;
    openingQuestionFinishBy : { var value : FinishBySettings };
    openingQuestionNudges : Map.Map<Principal, Nudge>;
    openingQuestionDailyEmail : DailyEmailState;
    crewEvents : Map.Map<Nat, CrewEvent>;
    eventInvites : Map.Map<Text, EventInvite>;
    weeklyCheckIns : Map.Map<Nat, [WeeklyCheckIn]>;
    activitySessions : Map.Map<Nat, ActivitySession>;
    activityPageVisits : Map.Map<Nat, ActivityPageVisit>;
    activityCounters : { var nextActivitySessionId : Nat; var nextActivityPageVisitId : Nat };
  };

  // --- Store-time age math (inlined; migrations may not import project code) ---

  let dayNs : Int = 86_400_000_000_000;

  func floorDiv(a : Int, b : Int) : Int {
    let q = a / b;
    if (a % b != 0 and (a < 0) != (b < 0)) { q - 1 } else { q };
  };

  func civilFromDays(days : Int) : (Int, Int, Int) {
    let z = days + 719_468;
    let era = floorDiv(z, 146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if (mp < 10) { mp + 3 } else { mp - 9 };
    let year = if (m <= 2) { y + 1 } else { y };
    (year, m, d);
  };

  func daysFromCivil(year : Int, month : Int, day : Int) : Int {
    let y = if (month <= 2) { year - 1 } else { year };
    let era = floorDiv(y, 400);
    let yoe = y - era * 400;
    let mp = if (month > 2) { month - 3 } else { month + 9 };
    let doy = (153 * mp + 2) / 5 + day - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468;
  };

  func weekdayOf(year : Int, month : Int, day : Int) : Int {
    let z = daysFromCivil(year, month, day);
    let w = (z + 4) % 7;
    if (w < 0) { w + 7 } else { w };
  };

  func nthSundayOfMonth(year : Int, month : Int, n : Int) : Int {
    let firstWeekday = weekdayOf(year, month, 1);
    let toFirstSunday = (7 - firstWeekday) % 7;
    1 + toFirstSunday + (n - 1) * 7;
  };

  func utcOffsetSeconds(now : Timestamp, timeZone : TimeZone) : Int {
    let zone = if (timeZone == "") { "America/Chicago" } else { timeZone };
    if (zone != "America/Chicago") {
      return -6 * 3600;
    };
    let (y, m, d) = civilFromDays(floorDiv(now, dayNs));
    let dstStart = daysFromCivil(y, 3, nthSundayOfMonth(y, 3, 2));
    let dstEnd = daysFromCivil(y, 11, nthSundayOfMonth(y, 11, 1));
    let today = daysFromCivil(y, m, d);
    if (today >= dstStart and today < dstEnd) {
      -5 * 3600;
    } else {
      -6 * 3600;
    };
  };

  func localDays(now : Timestamp, timeZone : TimeZone) : Int {
    floorDiv(now + utcOffsetSeconds(now, timeZone) * 1_000_000_000, dayNs);
  };

  /// The real age in whole years of someone born on `dateOfBirth`, as of `now`,
  /// in `timeZone`. Null for an unset (zero) or future date of birth.
  func ageInYears(dateOfBirth : DateOnly, now : Timestamp, timeZone : TimeZone) : ?Nat {
    if (dateOfBirth == 0) {
      return null;
    };
    let (by, bm, bd) = civilFromDays(floorDiv(dateOfBirth, dayNs));
    let (ny, nm, nd) = civilFromDays(localDays(now, timeZone));
    if (by > ny or (by == ny and (bm > nm or (bm == nm and bd > nd)))) {
      return null;
    };
    var age = ny - by;
    if (nm < bm or (nm == bm and nd < bd)) {
      age -= 1;
    };
    if (age < 0) { null } else { ?age.toNat() };
  };

  /// The two age answers derived from a saved date of birth. An unset or future
  /// date of birth yields No for both.
  func ageAnswers(dateOfBirth : DateOnly, now : Timestamp, timeZone : TimeZone) : (Bool, Bool) {
    switch (ageInYears(dateOfBirth, now, timeZone)) {
      case (?age) { (age >= 18, age >= 21) };
      case null { (false, false) };
    };
  };

  /// Convert one old contact set to the new shape: derive the two age answers
  /// from the saved date of birth in store time, then drop date of birth, phone
  /// and emergency contact. Email and every other field are copied unchanged.
  func convertContactSet(old : OldContactSet, now : Timestamp, timeZone : TimeZone) : ContactSet {
    let (is18OrOlder, is21OrOlder) = ageAnswers(old.dateOfBirth, now, timeZone);
    {
      email = old.email;
      is18OrOlder;
      is21OrOlder;
      availability = old.availability;
      availabilityHours = old.availabilityHours;
      availabilitySignature = old.availabilitySignature;
      availabilitySignedAt = old.availabilitySignedAt;
      availabilityResignPending = old.availabilityResignPending;
      managerSignature = old.managerSignature;
      managerSignedAt = old.managerSignedAt;
      managerSignedBy = old.managerSignedBy;
    };
  };

  /// Convert one old roadie to the new shape. `isMinor` is recomputed from the
  /// "18 or older" answer; `birthdayMonthDay` and every other field are kept.
  func convertRoadie(roadie : OldRoadie, now : Timestamp, timeZone : TimeZone) : Roadie {
    let contactSet = switch (roadie.contactSet) {
      case (?cs) { ?convertContactSet(cs, now, timeZone) };
      case null { null };
    };
    let isMinor = switch (contactSet) {
      case (?cs) { not cs.is18OrOlder };
      case null { roadie.isMinor };
    };
    {
      id = roadie.id;
      profile = roadie.profile;
      photo = roadie.photo;
      photoOriginal = roadie.photoOriginal;
      demoPhotoUrl = roadie.demoPhotoUrl;
      mainPositionId = roadie.mainPositionId;
      secondPositionId = roadie.secondPositionId;
      crossTrainedPositionId = roadie.crossTrainedPositionId;
      crewId = roadie.crewId;
      orientationEventId = roadie.orientationEventId;
      ppClassEventId = roadie.ppClassEventId;
      startDate = roadie.startDate;
      status = roadie.status;
      corporateEmployeeId = roadie.corporateEmployeeId;
      contactSet;
      isMinor;
      birthdayMonthDay = roadie.birthdayMonthDay;
      needsContact = { active = false; reason = null; setBy = null; setAt = null };
      archivedReason = roadie.archivedReason;
      archivedAt = roadie.archivedAt;
      hiredAt = roadie.hiredAt;
      hireDate = roadie.hireDate;
      signedBy = roadie.signedBy;
      rosterState = roadie.rosterState;
      isDemo = roadie.isDemo;
      stage = roadie.stage;
      paperworkStep = roadie.paperworkStep;
      checkIns = roadie.checkIns;
      roadieNumber = roadie.roadieNumber;
      isHourly = roadie.isHourly;
    };
  };

  /// Convert one old sign-up to the new shape.
  func convertSignup(signup : OldSignupSubmission, now : Timestamp, timeZone : TimeZone) : SignupSubmission {
    {
      id = signup.id;
      submittedAt = signup.submittedAt;
      profile = signup.profile;
      photo = signup.photo;
      photoOriginal = signup.photoOriginal;
      demoPhotoUrl = signup.demoPhotoUrl;
      signature = signup.signature;
      contactSet = convertContactSet(signup.contactSet, now, timeZone);
      status = signup.status;
      ppClassEventId = signup.ppClassEventId;
      isDemo = signup.isDemo;
      isHourly = signup.isHourly;
    };
  };

  public func migration(old : OldActor) : NewActor {
    let now = Time.now();
    let timeZone = old.storeInfo.value.timeZone;
    {
      accessControlState = old.accessControlState;
      storeInfo = old.storeInfo;
      positions = old.positions;
      buildToAdjustments = old.buildToAdjustments;
      schedule = old.schedule;
      checklists = old.checklists;
      retention = old.retention;
      storeTemplates = old.storeTemplates;
      roadies = old.roadies.map(
        func(_, roadie) = convertRoadie(roadie, now, timeZone)
      );
      crews = old.crews;
      changeLog = old.changeLog;
      signups = old.signups.map(
        func(_, signup) = convertSignup(signup, now, timeZone)
      );
      accessGrants = old.accessGrants;
      pendingUsers = old.pendingUsers;
      orientationCheckoffs = old.orientationCheckoffs;
      attendance = old.attendance;
      shiftBoards = old.shiftBoards;
      groupChangeNotices = old.groupChangeNotices;
      trainerNotes = old.trainerNotes;
      leaderTalks = old.leaderTalks;
      finalSignOffs = old.finalSignOffs;
      alerts = old.alerts;
      checkIns = old.checkIns;
      absentAlerts = old.absentAlerts;
      counters = old.counters;
      kioskPin = old.kioskPin;
      demoState = old.demoState;
      uniformSettings = old.uniformSettings;
      openingQuestions = old.openingQuestions;
      openingQuestionEmailSettings = old.openingQuestionEmailSettings;
      openingQuestionHistory = old.openingQuestionHistory;
      openingQuestionFinishBy = old.openingQuestionFinishBy;
      openingQuestionNudges = old.openingQuestionNudges;
      openingQuestionDailyEmail = old.openingQuestionDailyEmail;
      crewEvents = old.crewEvents;
      eventInvites = old.eventInvites;
      weeklyCheckIns = old.weeklyCheckIns;
      activitySessions = old.activitySessions;
      activityPageVisits = old.activityPageVisits;
      activityCounters = old.activityCounters;
    };
  };
};
