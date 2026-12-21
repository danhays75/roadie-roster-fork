import AccessControl "mo:caffeineai-authorization/access-control";
import Map "mo:core/Map";
import Principal "mo:core/Principal";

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

  // New: one day's earliest start and latest finish, in minutes after midnight.
  type AvailabilityHours = {
    day : Weekday;
    earliestStart : Nat;
    latestEnd : Nat;
  };

  // Old ContactSet (no availabilityHours).
  type OldContactSet = {
    phone : Phone;
    email : Email;
    emergencyContactName : Text;
    emergencyContactPhone : Phone;
    dateOfBirth : DateOnly;
    availability : [AvailabilitySlot];
    availabilitySignature : ?SignatureRef;
    availabilitySignedAt : ?Timestamp;
    availabilityResignPending : Bool;
    managerSignature : ?SignatureRef;
    managerSignedAt : ?Timestamp;
    managerSignedBy : ?Principal;
  };

  // New ContactSet (adds availabilityHours).
  type ContactSet = {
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

  // Old Roadie (no photoOriginal, old ContactSet).
  type OldRoadie = {
    id : Nat;
    profile : RoadieProfile;
    photo : ?PhotoRef;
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
  };

  // New Roadie (adds photoOriginal, new ContactSet).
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

  // Old SignupSubmission (no photoOriginal, old ContactSet).
  type OldSignupSubmission = {
    id : Nat;
    submittedAt : Timestamp;
    profile : RoadieProfile;
    photo : ?PhotoRef;
    demoPhotoUrl : ?Text;
    signature : ?SignatureRef;
    contactSet : OldContactSet;
    status : SignupStatus;
    ppClassEventId : ?Nat;
    isDemo : Bool;
  };

  // New SignupSubmission (adds photoOriginal, new ContactSet).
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

  // OldActor equals the NewActor of 00000039 (the previously deployed shape).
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

  /// Convert one old contact set to the new shape, defaulting availabilityHours
  /// to empty so existing roadies and pending sign-ups keep all their data.
  func convertContactSet(cs : OldContactSet) : ContactSet {
    {
      phone = cs.phone;
      email = cs.email;
      emergencyContactName = cs.emergencyContactName;
      emergencyContactPhone = cs.emergencyContactPhone;
      dateOfBirth = cs.dateOfBirth;
      availability = cs.availability;
      availabilityHours = [];
      availabilitySignature = cs.availabilitySignature;
      availabilitySignedAt = cs.availabilitySignedAt;
      availabilityResignPending = cs.availabilityResignPending;
      managerSignature = cs.managerSignature;
      managerSignedAt = cs.managerSignedAt;
      managerSignedBy = cs.managerSignedBy;
    };
  };

  /// Convert one old roadie to the new shape, defaulting photoOriginal to null
  /// (the current photo is the original) and converting its contact set.
  func convertRoadie(roadie : OldRoadie) : Roadie {
    {
      id = roadie.id;
      profile = roadie.profile;
      photo = roadie.photo;
      photoOriginal = null;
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
      contactSet = switch (roadie.contactSet) {
        case (?cs) { ?convertContactSet(cs) };
        case null { null };
      };
      isMinor = roadie.isMinor;
      birthdayMonthDay = roadie.birthdayMonthDay;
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
    };
  };

  /// Convert one old sign-up to the new shape, defaulting photoOriginal to null
  /// and converting its contact set.
  func convertSignup(signup : OldSignupSubmission) : SignupSubmission {
    {
      id = signup.id;
      submittedAt = signup.submittedAt;
      profile = signup.profile;
      photo = signup.photo;
      photoOriginal = null;
      demoPhotoUrl = signup.demoPhotoUrl;
      signature = signup.signature;
      contactSet = convertContactSet(signup.contactSet);
      status = signup.status;
      ppClassEventId = signup.ppClassEventId;
      isDemo = signup.isDemo;
    };
  };

  public func migration(old : OldActor) : NewActor {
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
        func(_, roadie) = convertRoadie(roadie)
      );
      crews = old.crews;
      changeLog = old.changeLog;
      signups = old.signups.map(
        func(_, signup) = convertSignup(signup)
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
