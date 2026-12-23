import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface AbsentAlertView {
    id: AlertId;
    eventId: EventId;
    demoPhotoUrl?: string;
    roadieId: RoadieId;
    name: string;
    createdAt: Timestamp;
    shift: Shift;
    shiftLabel: string;
    excused?: string;
    photo?: PhotoRef;
    archived: boolean;
}
export interface AccessGrant {
    principal: Principal;
    linkedRoadieId?: RoadieId;
    approvedAt: Timestamp;
    approvedBy: Principal;
    role: Role;
    staffProfile?: StaffProfile;
    trainerPositionIds: Array<PositionId>;
    accessEndsAt?: Timestamp;
}
export interface Alert {
    id: AlertId;
    createdAt: Timestamp;
    acknowledged: boolean;
    message: string;
}
export type AlertId = bigint;
export interface AlertSummary {
    decisionsDue: bigint;
    newSuggestionsOrReplies: bigint;
    readyForFinal: bigint;
    unreviewedSuggestions: bigint;
    needsMyApproval: bigint;
}
export interface Approval {
    at: Timestamp;
    principal: Principal;
}
export interface ApprovalDecision {
    orientationEventId?: EventId;
    mainPositionId: PositionId;
    isHourly?: boolean;
    ppClassEventId?: EventId;
    crewId?: CrewId;
    secondPositionId?: PositionId;
    startDate?: DateOnly;
}
export interface ApprovalRequest {
    principal: Principal;
    linkedRoadieId?: RoadieId;
    role: Role;
    staffProfile?: StaffProfile;
    trainerPositionIds: Array<PositionId>;
    accessEndsAt?: Timestamp;
}
export type ArchiveReason = {
    __kind__: "noShow";
    noShow: null;
} | {
    __kind__: "quitDuringTraining";
    quitDuringTraining: null;
} | {
    __kind__: "other";
    other: string;
} | {
    __kind__: "paperworkIncomplete";
    paperworkIncomplete: null;
} | {
    __kind__: "letGo";
    letGo: null;
} | {
    __kind__: "ncnsOrientation";
    ncnsOrientation: null;
} | {
    __kind__: "tookAnotherJob";
    tookAnotherJob: null;
};
export interface AtRiskRoadie {
    demoPhotoUrl?: string;
    roadieId: RoadieId;
    name: string;
    atRiskEvents: bigint;
    photo?: PhotoRef;
}
export interface AttendanceRecord {
    eventId?: EventId;
    roadieId: RoadieId;
    isDemo: boolean;
    recordedAt: Timestamp;
    recordedBy: Principal;
    shift?: Shift;
    state: AttendanceState;
}
export interface AvailabilityHours {
    day: Weekday;
    earliestStart: bigint;
    latestEnd: bigint;
}
export interface AvailabilitySlot {
    day: Weekday;
    shift: Shift;
}
export interface BatchFinalResult {
    markedCount: bigint;
    skippedCount: bigint;
}
export interface Cell {
    value: Value;
    name: string;
}
export interface ChangeLogEntry {
    at: Timestamp;
    by: Principal;
    id: ChangeLogId;
    action: string;
    paperworkDetail?: string;
    isDemo: boolean;
    detail: string;
    touchesContactSet: boolean;
    subjectRoadieId?: RoadieId;
}
export type ChangeLogId = bigint;
export interface CheckInBoardView {
    roadies: Array<CheckInRow>;
    eventId: EventId;
    checkedInCount: bigint;
    totalCount: bigint;
    locked: boolean;
    shift: Shift;
    shiftLabel: string;
}
export interface CheckInRow {
    demoPhotoUrl?: string;
    roadieId: RoadieId;
    name: string;
    lateAt?: Timestamp;
    state?: CheckInState;
    excused?: string;
    photo?: PhotoRef;
}
export interface ChecklistItem {
    id: bigint;
    requiresAlcoholCert: boolean;
    text: string;
    minorOnly: boolean;
    enabled: boolean;
    itemType: UniformItemType;
    shortLabel?: string;
}
export interface Checklists {
    paperwork: Array<ChecklistItem>;
    orientationUniform: Array<ChecklistItem>;
}
export interface Comment {
    id: CommentId;
    suggestionId?: SuggestionId;
    createdAt: Timestamp;
    text: string;
    author: Principal;
}
export type CommentId = bigint;
export interface ContactSet {
    managerSignedAt?: Timestamp;
    managerSignedBy?: Principal;
    availabilitySignedAt?: Timestamp;
    is18OrOlder: boolean;
    email: Email;
    availabilitySignature?: SignatureRef;
    availability: Array<AvailabilitySlot>;
    availabilityResignPending: boolean;
    is21OrOlder: boolean;
    availabilityHours: Array<AvailabilityHours>;
    managerSignature?: SignatureRef;
}
export interface CoverageCell {
    day: Weekday;
    needed: bigint;
    available: bigint;
    shift: Shift;
    short: boolean;
    covered: bigint;
}
export interface CoverageTotals {
    shiftsNeeded: bigint;
    shortShifts: bigint;
    shiftCapacity: bigint;
    stillToHire: bigint;
}
export interface CoverageView {
    boh: CoverageTotals;
    foh: CoverageTotals;
    positions: Array<PositionCoverage>;
}
export interface Crew {
    id: CrewId;
    name: string;
    isDemo: boolean;
    leaderPrincipal?: Principal;
}
export type CrewEventId = bigint;
export interface CrewEventSummary {
    id: CrewEventId;
    noAnswerCount: bigint;
    cantGoCount: bigint;
    cancelled: boolean;
    goingCount: bigint;
    name: string;
    note?: string;
    isDemo: boolean;
    start: DateTime;
    place: string;
}
export type CrewId = bigint;
export interface CrewSummary {
    id: CrewId;
    name: string;
    roadieCount: bigint;
    isDemo: boolean;
    leaderPrincipal?: Principal;
}
export interface CsvRow {
    displayName: string;
    role: string;
    signedOutAt?: Timestamp;
    totalDurationNs: bigint;
    signedInAt: Timestamp;
    pageCount: bigint;
}
export interface DailyEmailStatus {
    lastSentAt?: Timestamp;
    lastRecipientCount: bigint;
}
export interface DashboardView {
    boh: Array<Position>;
    foh: Array<Position>;
    active: bigint;
    hired: bigint;
    pending: bigint;
    showedAtOrientation?: bigint;
    certified?: bigint;
    stillNeeded: bigint;
    buildToTotal: bigint;
}
export type DateOnly = bigint;
export type DateTime = bigint;
export type DemoActionResult = {
    __kind__: "ok";
    ok: DemoStateView;
} | {
    __kind__: "err";
    err: string;
};
export interface DemoDataSummary {
    roadies: bigint;
    leaders: bigint;
    signups: bigint;
    crews: bigint;
    attendance: bigint;
    notes: bigint;
}
export interface DemoStateView {
    autoOffAt?: Timestamp;
    turnedOnAt?: Timestamp;
    pretendDate?: PretendDate;
    demoRole?: DemoRole;
    demoTrainerAs?: Principal;
    enabled: boolean;
    demoTrainerStations: Array<PositionId>;
    demoManagerAs?: Principal;
}
export interface DuplicateMatch {
    matchedOn: string;
    demoPhotoUrl?: string;
    roadieId: RoadieId;
    name: string;
    mainPositionName: string;
    archived: boolean;
}
export type Email = string;
export interface EmailSettings {
    enabled: boolean;
}
export type Error_ = {
    __kind__: "FrontendOriginsNotConfigured";
    FrontendOriginsNotConfigured: null;
} | {
    __kind__: "MixedSsoSources";
    MixedSsoSources: {
        otherKeys: Array<string>;
        ssoKeys: Array<string>;
    };
} | {
    __kind__: "Stale";
    Stale: {
        ageNs: bigint;
    };
} | {
    __kind__: "MalformedCandid";
    MalformedCandid: null;
} | {
    __kind__: "AmbiguousAttribute";
    AmbiguousAttribute: {
        field: string;
        sources: Array<string>;
    };
} | {
    __kind__: "NoAttributes";
    NoAttributes: null;
} | {
    __kind__: "UnknownNonce";
    UnknownNonce: null;
} | {
    __kind__: "UntrustedSsoSource";
    UntrustedSsoSource: {
        domain: string;
    };
} | {
    __kind__: "MissingField";
    MissingField: string;
} | {
    __kind__: "FrontendOriginMismatch";
    FrontendOriginMismatch: {
        got: string;
        expected: Array<string>;
    };
};
export interface EventCrewRow {
    demoPhotoUrl?: string;
    roadieId: RoadieId;
    name: string;
    answer: EventAnswer;
    updatedAt?: Timestamp;
    updatedBy?: Principal;
    attendance: EventAttendance;
    followUpDue: boolean;
    photo?: PhotoRef;
    reason?: string;
    followUpNote?: string;
}
export interface EventCrewView {
    roadies: Array<EventCrewRow>;
    eventId: CrewEventId;
    cancelled: boolean;
    name: string;
    note?: string;
    crewId: CrewId;
    start: DateTime;
    crewName: string;
    place: string;
}
export type EventId = bigint;
export interface ExportData {
    fohNeed: bigint;
    fohTotal: bigint;
    groups: Array<[string, Array<ExportRow>]>;
    bohTotal: bigint;
    overview: Array<OverviewRow>;
    bohNeed: bigint;
    grandTotal: bigint;
    grandTotalPar: bigint;
    bohTotalPar: bigint;
    fohTotalPar: bigint;
    grandNeed: bigint;
}
export interface ExportRow {
    dateHired?: DateOnly;
    needsContactReason?: string;
    favoriteSnack?: string;
    availabilityByDay: Array<[Weekday, Array<Shift>]>;
    name: string;
    onboardingComplete: boolean;
    is18OrOlder?: boolean;
    favoriteTeam?: string;
    email?: Email;
    availability: Array<Shift>;
    foodHandlers: boolean;
    favoriteDrink?: string;
    is21OrOlder?: boolean;
    shirtSize?: string;
    availabilityHours?: string;
    policiesComplete: boolean;
    ppClassStart?: DateTime;
    needsContact: boolean;
    alcoholCert: boolean;
    favoriteColor?: string;
    weekdayLunch?: boolean;
}
export interface FinalSignOff {
    roadieId: RoadieId;
    isDemo: boolean;
    signedAt: Timestamp;
    signedBy: Principal;
    outcome: SignOffOutcome;
    futureTrainer: boolean;
}
export interface FinalSignOffView {
    roadieId: RoadieId;
    isDemo: boolean;
    signedByName: string;
    signedAt: Timestamp;
    signedBy: Principal;
    outcome: SignOffOutcome;
    futureTrainer: boolean;
}
export interface FinishByView {
    daysOverdue: bigint;
    finishBy?: DateOnly;
    daysLeft: bigint;
}
export interface GiftBagAnswerCount {
    count: bigint;
    answer: string;
}
export type GiftBagFilter = {
    __kind__: "all";
    all: null;
} | {
    __kind__: "boh";
    boh: null;
} | {
    __kind__: "foh";
    foh: null;
} | {
    __kind__: "roadies";
    roadies: null;
} | {
    __kind__: "leaders";
    leaders: null;
} | {
    __kind__: "position";
    position: PositionId;
};
export interface GiftBagGroup {
    noAnswer: bigint;
    answers: Array<GiftBagAnswerCount>;
    category: GiftBagCategory;
}
export interface GiftBagLabel {
    roadieId: RoadieId;
    house: House;
    name: string;
    color?: string;
    positionName: string;
    candySnack?: string;
    shirtSize?: string;
    hatSize?: string;
    sportsTeam?: string;
    drink?: string;
}
export interface GiftBagsData {
    groups: Array<GiftBagGroup>;
    labels: Array<GiftBagLabel>;
}
export interface GroupChangeNotice {
    id: bigint;
    eventId: EventId;
    addedNames: Array<string>;
    createdAt: Timestamp;
    isDemo: boolean;
    removedNames: Array<string>;
    trainerPrincipal: Principal;
    shift: Shift;
    shiftLabel: string;
    editorName: string;
    dismissed: boolean;
}
export type HatSize = string;
export interface ImportError {
    sectionTitle: string;
    message: string;
    number?: bigint;
}
export interface ImportFile {
    title: string;
    kind: string;
    version: bigint;
    sections: Array<ImportSection>;
}
export interface ImportPreview {
    serviceCount: bigint;
    title: string;
    kitchenCount: bigint;
    sectionTitles: Array<string>;
    bothCount: bigint;
    danCount: bigint;
    questionCount: bigint;
}
export interface ImportQuestion {
    who?: string;
    status?: string;
    question: string;
    answer: string;
    number: bigint;
    category: string;
}
export interface ImportSection {
    title: string;
    questions: Array<ImportQuestion>;
}
export type ImportValidation = {
    __kind__: "ok";
    ok: ImportPreview;
} | {
    __kind__: "err";
    err: ImportError;
};
export interface LeaderSummary {
    title: string;
    principal: Principal;
    demoPhotoUrl?: string;
    arrivalDate?: DateOnly;
    departureDate?: DateOnly;
    role: Role;
    staffProfile?: StaffProfile;
    trainerPositionIds: Array<PositionId>;
}
export interface LeaderTalk {
    id: LeaderTalkId;
    day: DateOnly;
    name: string;
    isDemo: boolean;
    attendees: Array<RoadieId>;
}
export interface LeaderTalkAttendeeView {
    roadieId: RoadieId;
    displayName: string;
}
export type LeaderTalkId = bigint;
export interface LeaderTalkView {
    id: LeaderTalkId;
    day: DateOnly;
    name: string;
    isDemo: boolean;
    attendees: Array<LeaderTalkAttendeeView>;
}
export interface ManagerScoreRow {
    pendingCount: bigint;
    principal: Principal;
    displayName: string;
    ownedCount: bigint;
    approvedCount: bigint;
    role: Role;
    nudgedToday: boolean;
}
export interface MyAccessView {
    demoRole?: DemoRole;
    grant?: AccessGrant;
}
export interface MyCrewRoadieRow {
    demoPhotoUrl?: string;
    roadieId: RoadieId;
    paperworkOverdue: boolean;
    name: string;
    atRiskEvents: bigint;
    positionName: string;
    positionId: PositionId;
    stage?: RoadieStage;
    rosterState: RosterState;
    paperworkDone: bigint;
    paperworkStep?: string;
    paperworkTotal: bigint;
    absentToday: boolean;
    checkIns: Array<WeeklyCheckIn>;
    photo?: PhotoRef;
    needsContact: boolean;
}
export interface MyCrewView {
    roadies: Array<MyCrewRoadieRow>;
    crewId: CrewId;
    crewName: string;
}
export interface MyGroupView {
    roadies: Array<ShiftBoardRoadie>;
    eventId: EventId;
    shift: Shift;
    shiftLabel: string;
    capacity: bigint;
}
export interface NeedsContact {
    active: boolean;
    setAt?: Timestamp;
    setBy?: Principal;
    reason?: string;
}
export interface NextEventView {
    eventId: EventId;
    name: string;
    start: Timestamp;
    startsInMs: bigint;
}
export interface NudgeAlert {
    pendingCount: bigint;
    sentAt: Timestamp;
    senderName: string;
}
export interface OnlineUserView {
    principal: Principal;
    displayName: string;
    role: Role;
    lastHeartbeatAt: Timestamp;
    signedInAt: Timestamp;
}
export interface OpeningQuestion {
    id: QuestionId;
    suggestions: Array<Suggestion>;
    question: string;
    order: bigint;
    area: QuestionArea;
    isDemo: boolean;
    answer: string;
    sectionTitle: string;
    updatedAt: Timestamp;
    updatedBy: Principal;
    finalizedAt?: Timestamp;
    finalizedBy?: Principal;
    sectionOrder: bigint;
    number: bigint;
    comments: Array<Comment>;
    approvals: Array<Approval>;
}
export interface OrientationCheckoff {
    hatsCount: bigint;
    roadieId: RoadieId;
    paySetup: PaySetup;
    uniformCounts: Array<[bigint, bigint]>;
    paperworkItems: Array<string>;
    isDemo: boolean;
    paperworkDates: Array<PaperworkItemDate>;
    paidDates: Array<[string, DateOnly | null]>;
    updatedAt: Timestamp;
    uniformItems: Array<string>;
    shirtsCount: bigint;
}
export interface OrientationRoadieRow {
    demoPhotoUrl?: string;
    noShow: boolean;
    roadieId: RoadieId;
    present: boolean;
    name: string;
    positionName: string;
    positionId: PositionId;
    crewId?: CrewId;
    stage?: RoadieStage;
    rosterState: RosterState;
    paperworkStep?: string;
    paperworkStatus: PaperworkStatus;
    crewName?: string;
    photo?: PhotoRef;
}
export interface OrientationSessionOption {
    end?: DateTime;
    eventId: EventId;
    name: string;
    start: DateTime;
}
export interface OrientationSessionView {
    end?: DateTime;
    roadies: Array<OrientationRoadieRow>;
    eventId: EventId;
    name: string;
    assignedCount: bigint;
    presentCount: bigint;
    start: DateTime;
}
export interface OverviewRow {
    hired: bigint;
    need: bigint;
    positionName: string;
    totalPar: bigint;
}
export interface OwnerView {
    principal: Principal;
    displayName: string;
}
export type PageVisitId = bigint;
export interface PageVisitView {
    id: PageVisitId;
    startedAt: Timestamp;
    recordLabel?: string;
    pageName: string;
    durationNs: bigint;
}
export interface PaperworkItemDate {
    itemId: string;
    date: DateOnly;
}
export interface PendingRequestSummary {
    hasProfile: boolean;
    requestedAt: Timestamp;
}
export interface PendingUser {
    principal: Principal;
    staffProfile?: StaffProfile;
    requestedAt: Timestamp;
}
export type PersonName = string;
export type Phone = string;
export type PhotoRef = Uint8Array;
export interface Position {
    id: PositionId;
    openingBuildTo: bigint;
    defaultHats: bigint;
    defaultShirts: bigint;
    house: House;
    afterOpeningBuildTo: bigint;
    weekdayLunchPar: bigint;
    minimumAge: bigint;
    code: string;
    name: string;
    shirtQty: bigint;
    shirtType: string;
    shiftsToCover: Array<bigint>;
    hatType: string;
    hatQty: bigint;
    needsAlcoholCert: boolean;
}
export interface PositionCoverage {
    shiftsNeeded: bigint;
    hasGrid: boolean;
    shortShifts: bigint;
    house: House;
    cells: Array<CoverageCell>;
    shortShiftList: Array<ShortShift>;
    positionName: string;
    positionId: PositionId;
    shiftCapacity: bigint;
    stillToHire: bigint;
}
export type PositionId = bigint;
export interface PositionOption {
    id: PositionId;
    name: string;
}
export interface PpClassListItem {
    id: EventId;
    end?: DateTime;
    name: string;
    start: DateTime;
    seatsTaken: bigint;
    seatsLeft: bigint;
}
export interface PpClassOption {
    id: EventId;
    end?: DateTime;
    name: string;
    start: DateTime;
    seatsTaken: bigint;
    seatsLeft: bigint;
}
export interface PretendDate {
    day: DateOnly;
    shift: DemoShift;
}
export interface ProgressSummary {
    final: bigint;
    total: bigint;
    answered: bigint;
    readyForFinal: bigint;
    openSuggestions: bigint;
    sections: Array<SectionProgress>;
}
export interface QuestionDiscussion {
    suggestions: Array<Suggestion>;
    questionId: QuestionId;
    comments: Array<Comment>;
}
export interface QuestionFilter {
    area?: QuestionArea;
    search?: string;
    sectionTitle?: string;
}
export interface QuestionHistoryEntry {
    at: Timestamp;
    by: Principal;
    id: bigint;
    newAnswer?: string;
    kind: QuestionChangeKind;
    oldAnswer?: string;
    questionId: QuestionId;
}
export type QuestionId = bigint;
export interface QuestionView {
    myApproved: boolean;
    decisionDue: boolean;
    ownerApprovals: Array<OwnerView>;
    finalizedByAdmin: boolean;
    myApprovedAt?: Timestamp;
    question: OpeningQuestion;
    owners: Array<OwnerView>;
    inputApprovals: Array<OwnerView>;
    suggestionReviews: Array<SuggestionReviewSummary>;
    openSuggestionCount: bigint;
    readyForFinal: boolean;
    isFinal: boolean;
    replyCount: bigint;
    commentCount: bigint;
    finalizedByName?: string;
    blocksFinal: boolean;
}
export interface Result {
    hasMore: boolean;
    rows: Array<Array<Cell>>;
}
export type Result__1 = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: Error_;
};
export interface RetentionSettings {
    notesDays: bigint;
    archivedContactSetDays: bigint;
    archivedPhotoDays: bigint;
    changeLogDays: bigint;
}
export interface Roadie {
    id: RoadieId;
    status: RoadieStatus;
    orientationEventId?: EventId;
    mainPositionId: PositionId;
    demoPhotoUrl?: string;
    crossTrainedPositionId?: PositionId;
    roadieNumber?: bigint;
    thumbnail?: PhotoRef;
    isHourly: boolean;
    hireDate?: Timestamp;
    corporateEmployeeId?: string;
    contactSet?: ContactSet;
    isDemo: boolean;
    ppClassEventId?: EventId;
    photoOriginal?: PhotoRef;
    crewId?: CrewId;
    stage?: RoadieStage;
    rosterState: RosterState;
    signedBy?: Principal;
    birthdayMonthDay?: string;
    paperworkStep?: string;
    isMinor: boolean;
    checkIns: Array<WeeklyCheckIn>;
    archivedReason?: ArchiveReason;
    photo?: PhotoRef;
    hiredAt: Timestamp;
    secondPositionId?: PositionId;
    profile: RoadieProfile;
    needsContact: NeedsContact;
    startDate?: DateOnly;
    archivedAt?: Timestamp;
}
export type RoadieId = bigint;
export interface RoadieProfile {
    favoriteSnack?: string;
    positionAppliedFor?: string;
    goalHere?: string;
    name: PersonName;
    hometown?: string;
    favoriteTeam?: string;
    favoriteDrink?: string;
    preferredName?: string;
    shirtSize?: ShirtSize;
    hatSize?: HatSize;
    shiftsWantedPerWeek?: bigint;
    favoriteMovie?: string;
    funFact?: string;
    hobbies?: string;
    favoriteColor?: string;
    weekdayLunch?: boolean;
}
export interface RosterSummary {
    active: bigint;
    pending: bigint;
    positionName: string;
    buildTo: bigint;
    positionId: PositionId;
    onHand: bigint;
    openSpots: bigint;
}
export interface ScheduleEvent {
    id: EventId;
    end?: DateTime;
    kind: EventKind;
    name: string;
    start: DateTime;
}
export interface SectionProgress {
    final: bigint;
    total: bigint;
    answered: bigint;
    sectionTitle: string;
    sectionOrder: bigint;
}
export interface SessionFilter {
    principal?: Principal;
    toDay?: DateOnly;
    role?: Role;
    fromDay?: DateOnly;
}
export type SessionId = bigint;
export interface SessionPage {
    total: bigint;
    sessions: Array<SessionView>;
}
export interface SessionView {
    id: SessionId;
    principal: Principal;
    displayName: string;
    role: Role;
    signedOutAt?: Timestamp;
    totalDurationNs: bigint;
    signedInAt: Timestamp;
    pageCount: bigint;
}
export interface ShiftBoard {
    eventId: EventId;
    groups: Array<ShiftBoardGroup>;
    offRoadieIds: Array<RoadieId>;
    isDemo: boolean;
    shift: Shift;
    editedAt: Timestamp;
}
export interface ShiftBoardGroup {
    roadieIds: Array<RoadieId>;
    trainerPrincipal: Principal;
    capacity: bigint;
}
export interface ShiftBoardGroupView {
    roadies: Array<ShiftBoardRoadie>;
    trainerPrincipal: Principal;
    capacity: bigint;
}
export interface ShiftBoardRoadie {
    markedUnavailable: boolean;
    demoPhotoUrl?: string;
    roadieId: RoadieId;
    name: string;
    positionCode: string;
    positionId: PositionId;
    stage?: RoadieStage;
    paperworkStep?: string;
    photo?: PhotoRef;
}
export interface ShiftBoardView {
    offThisShift: Array<ShiftBoardRoadie>;
    eventId: EventId;
    groups: Array<ShiftBoardGroupView>;
    isDemo: boolean;
    shift: Shift;
    unassigned: Array<ShiftBoardRoadie>;
    editedAt: Timestamp;
}
export interface ShiftCheckInSummary {
    eventId: EventId;
    total: bigint;
    present: bigint;
    late: bigint;
    shift: Shift;
    shiftLabel: string;
    absent: bigint;
}
export type ShirtSize = string;
export interface ShortShift {
    day: Weekday;
    count: bigint;
    shift: Shift;
}
export type SignOffOutcome = {
    __kind__: "certified";
    certified: null;
} | {
    __kind__: "needsMoreTime";
    needsMoreTime: string;
};
export type SignatureRef = Uint8Array;
export type SignupId = bigint;
export type SignupStatus = {
    __kind__: "pending";
    pending: null;
} | {
    __kind__: "approved";
    approved: RoadieId;
} | {
    __kind__: "rejected";
    rejected: null;
};
export interface SignupSubmission {
    id: SignupId;
    status: SignupStatus;
    signature?: SignatureRef;
    demoPhotoUrl?: string;
    thumbnail?: PhotoRef;
    isHourly: boolean;
    contactSet: ContactSet;
    submittedAt: Timestamp;
    isDemo: boolean;
    ppClassEventId?: EventId;
    photoOriginal?: PhotoRef;
    photo?: PhotoRef;
    photoMissing: boolean;
    profile: RoadieProfile;
}
export interface SizeCurve {
    shirts: Array<SizeCurveEntry>;
    hats: Array<SizeCurveEntry>;
}
export interface SizeCurveEntry {
    size: string;
    percent: bigint;
}
export interface StaffProfile {
    title: string;
    demoPhotoUrl?: string;
    thumbnail?: PhotoRef;
    arrivalDate?: DateOnly;
    workEmail?: Email;
    favoriteSnack?: string;
    departureDate?: DateOnly;
    goalHere?: string;
    hometown?: string;
    fullName: PersonName;
    favoriteTeam?: string;
    workPhone?: Phone;
    favoriteDrink?: string;
    trainerPositionIds: Array<PositionId>;
    preferredName?: string;
    shirtSize?: ShirtSize;
    homeStoreNumber: string;
    hatSize?: HatSize;
    requestedRole: Role;
    photo?: PhotoRef;
    homeStoreCity: string;
    funFact?: string;
    hobbies?: string;
    favoriteColor?: string;
}
export interface StoreDemoView {
    storeNumber: string;
    appName: string;
    openingDate: DateOnly;
    locationName: string;
    positions: Array<Position>;
    timeZone: TimeZone;
}
export interface StoreInfo {
    ppClassSize: bigint;
    amShiftEnd: TimeOfDay;
    pmShiftStart: TimeOfDay;
    storeNumber: string;
    leaderTalkName: string;
    appName: string;
    leaderTalkSize: bigint;
    logo?: PhotoRef;
    amShiftStart: TimeOfDay;
    openingDate: DateOnly;
    pmShiftEnd: TimeOfDay;
    trainingGroupSize: bigint;
    address: string;
    secondaryLogo?: PhotoRef;
    locationName: string;
    timeZone: TimeZone;
    storePhone: Phone;
}
export interface StoreLogos {
    logo?: PhotoRef;
    secondaryLogo?: PhotoRef;
}
export interface StoreTemplateFile {
    leaderTalkName: string;
    leaderTalkSize: bigint;
    version: bigint;
    trainingGroupSize: bigint;
    schedule: Array<TemplateScheduleEvent>;
    positions: Array<TemplatePosition>;
    checklists: Checklists;
}
export interface Suggestion {
    id: SuggestionId;
    discussionEndsAt: Timestamp;
    reviews: Array<SuggestionReview>;
    note: string;
    createdAt: Timestamp;
    author: Principal;
    closure?: SuggestionClosure;
    state: SuggestionState;
    proposedAnswer: string;
    workedInAt?: Timestamp;
    workedInBy?: Principal;
    decidedAt?: Timestamp;
    decidedBy?: Principal;
}
export type SuggestionId = bigint;
export interface SuggestionReview {
    reviewedAt: Timestamp;
    comment: string;
    choice: ReviewChoice;
    reviewer: Principal;
}
export interface SuggestionReviewStatus {
    workedIn: boolean;
    manager: Principal;
    pending: boolean;
    displayName: string;
    reviewedAt?: Timestamp;
    comment?: string;
    choice?: ReviewChoice;
    reviewed: boolean;
}
export interface SuggestionReviewSummary {
    pendingCount: bigint;
    suggestionId: SuggestionId;
    reviewers: Array<SuggestionReviewStatus>;
    blocksFinal: boolean;
}
export type TemplateLoadResult = {
    __kind__: "ok";
    ok: TemplatePreview;
} | {
    __kind__: "err";
    err: string;
};
export interface TemplatePosition {
    openingBuildTo: bigint;
    defaultHats: bigint;
    defaultShirts: bigint;
    house: House;
    afterOpeningBuildTo: bigint;
    minimumAge: bigint;
    code: string;
    name: string;
    shirtQty: bigint;
    shirtType: string;
    hatType: string;
    hatQty: bigint;
    needsAlcoholCert: boolean;
}
export interface TemplatePreview {
    leaderTalkName: string;
    scheduleCount: bigint;
    orientationUniformCount: bigint;
    positionCount: bigint;
    paperworkCount: bigint;
}
export interface TemplateScheduleEvent {
    kind: EventKind;
    name: string;
    endOffsetDays?: bigint;
    startOffsetDays: bigint;
}
export type TimeOfDay = bigint;
export type TimeZone = string;
export type Timestamp = bigint;
export interface TodayView {
    checkIn?: CheckInBoardView;
    nextEvent?: NextEventView;
    shiftSummaries: Array<ShiftCheckInSummary>;
    myGroup?: MyGroupView;
    role: Role;
    myCrew?: MyCrewView;
    openingQuestionsReadyForFinal: bigint;
    absentAlerts: Array<AbsentAlertView>;
    openingQuestionNudges: Array<NudgeAlert>;
}
export interface TrainerNote {
    id: bigint;
    day: DateOnly;
    didWell: string;
    roadieId: RoadieId;
    createdAt: Timestamp;
    isDemo: boolean;
    author: Principal;
    shift: Shift;
    workOn: string;
}
export interface TrainerNoteView {
    id: bigint;
    day: DateOnly;
    didWell: string;
    roadieId: RoadieId;
    createdAt: Timestamp;
    authorName: string;
    isDemo: boolean;
    author: Principal;
    shift: Shift;
    workOn: string;
}
export interface UnassignedRoadieRow {
    demoPhotoUrl?: string;
    roadieId: RoadieId;
    name: string;
    positionName: string;
    positionId: PositionId;
    crewId?: CrewId;
    stage?: RoadieStage;
    paperworkStep?: string;
    crewName?: string;
    photo?: PhotoRef;
}
export interface UniformCheckoffItem {
    itemId: bigint;
    checked: boolean;
    count: bigint;
    text: string;
    itemType: UniformItemType;
}
export interface UniformCheckoffView {
    roadieId: RoadieId;
    missing: Array<string>;
    locked: boolean;
    complete: boolean;
    items: Array<UniformCheckoffItem>;
}
export interface UniformOrderRow {
    hired: bigint;
    item: string;
    orderTotal: bigint;
    size: string;
    projected: bigint;
}
export interface UniformOrderTotalsRow {
    hired: bigint;
    item: string;
    orderTotal: bigint;
    projected: bigint;
}
export interface UniformOrderView {
    rows: Array<UniformOrderRow>;
    filter: UniformHouseFilter;
    sizeUnknown: Array<UniformSizeUnknownRow>;
    totals: Array<UniformOrderTotalsRow>;
    bufferPercent: bigint;
}
export interface UniformSettings {
    sizeCurve: SizeCurve;
    bufferPercent: bigint;
}
export interface UniformSizeUnknownRow {
    roadieId: RoadieId;
    name: string;
    missingHat: boolean;
    missingShirt: boolean;
}
export interface UpcomingEventView {
    id: CrewEventId;
    noAnswerCount: bigint;
    cantGoCount: bigint;
    goingCount: bigint;
    name: string;
    start: DateTime;
    place: string;
}
export type Value = {
    __kind__: "int";
    int: bigint;
} | {
    __kind__: "nat";
    nat: bigint;
} | {
    __kind__: "float";
    float: number;
} | {
    __kind__: "bool";
    bool: boolean;
} | {
    __kind__: "null";
    null: null;
} | {
    __kind__: "text";
    text: string;
};
export interface WeeklyCheckIn {
    at: Timestamp;
}
export enum AttendanceState {
    present = "present",
    late = "late",
    absent = "absent"
}
export enum CheckInState {
    present = "present",
    late = "late",
    absent = "absent"
}
export enum DemoRole {
    admin = "admin",
    trainingManager = "trainingManager",
    trainer = "trainer",
    leadership = "leadership",
    visitingManager = "visitingManager",
    storeManager = "storeManager",
    kiosk = "kiosk"
}
export enum DemoShift {
    am = "am",
    pm = "pm"
}
export enum EventAnswer {
    noAnswer = "noAnswer",
    going = "going",
    cantGo = "cantGo"
}
export enum EventAttendance {
    no = "no",
    yes = "yes",
    notMarked = "notMarked"
}
export enum EventKind {
    other = "other",
    signOff = "signOff",
    deadline = "deadline",
    friendsAndFamily = "friendsAndFamily",
    openingDay = "openingDay",
    ppClass = "ppClass",
    trainingDay = "trainingDay",
    orientation = "orientation"
}
export enum GiftBagCategory {
    color = "color",
    candySnack = "candySnack",
    shirtSize = "shirtSize",
    hatSize = "hatSize",
    sportsTeam = "sportsTeam",
    drink = "drink"
}
export enum House {
    boh = "boh",
    foh = "foh"
}
export enum PaperworkStatus {
    incomplete = "incomplete",
    complete = "complete"
}
export enum PaySetup {
    directDeposit = "directDeposit",
    notSet = "notSet",
    payCard = "payCard"
}
export enum QuestionArea {
    dan = "dan",
    service = "service",
    both = "both",
    kitchen = "kitchen"
}
export enum QuestionChangeKind {
    reopened = "reopened",
    answerEdited = "answerEdited",
    markedFinal = "markedFinal",
    approved = "approved",
    approvalWithdrawn = "approvalWithdrawn",
    suggestionReviewed = "suggestionReviewed",
    suggestionAccepted = "suggestionAccepted",
    suggestionDeclined = "suggestionDeclined",
    suggestionWorkedIn = "suggestionWorkedIn"
}
export enum QuestionTab {
    all = "all",
    final = "final",
    myQuestions = "myQuestions",
    decisionDue = "decisionDue",
    readyForFinal = "readyForFinal",
    needsMyApproval = "needsMyApproval"
}
export enum ReviewChoice {
    support = "support",
    dontSupport = "dontSupport"
}
export enum RoadieStage {
    hired = "hired",
    inTraining = "inTraining",
    paperworkDone = "paperworkDone",
    oriented = "oriented",
    certified = "certified"
}
export enum RoadieStatus {
    active = "active",
    hired = "hired",
    inTraining = "inTraining",
    paperworkDone = "paperworkDone",
    oriented = "oriented",
    certified = "certified",
    needsMoreTime = "needsMoreTime",
    archived = "archived"
}
export enum Role {
    integration = "integration",
    admin = "admin",
    managingPartner = "managingPartner",
    trainingManager = "trainingManager",
    kitchenManager = "kitchenManager",
    serviceManager = "serviceManager",
    trainer = "trainer",
    leadership = "leadership",
    visitingManager = "visitingManager",
    storeManager = "storeManager",
    kiosk = "kiosk"
}
export enum RosterState {
    active = "active",
    pending = "pending"
}
export enum Shift {
    am = "am",
    pm = "pm"
}
export enum SuggestionClosure {
    incorporated = "incorporated",
    notAdopted = "notAdopted"
}
export enum SuggestionState {
    open = "open",
    accepted = "accepted",
    declined = "declined"
}
export enum UniformHouseFilter {
    all = "all",
    boh = "boh",
    foh = "foh"
}
export enum UniformItemType {
    count = "count",
    checkbox = "checkbox"
}
export enum UserRole {
    admin = "admin",
    user = "user",
    guest = "guest"
}
export enum Weekday {
    fri = "fri",
    mon = "mon",
    sat = "sat",
    sun = "sun",
    thu = "thu",
    tue = "tue",
    wed = "wed"
}
export interface backendInterface {
    /**
     * / Build the access end timestamp for a chosen calendar day: 11:59:59 PM
     * / America/Chicago on that day. `day` is a UTC-midnight date-only timestamp.
     * / Any signed-in caller may call this so the approval and access panels can
     * / set an end date without reimplementing the store-time-zone rule.
     */
    accessEndForDay(day: DateOnly): Promise<Timestamp>;
    /**
     * / Acknowledge an alert (Admin/Store Manager only).
     */
    acknowledgeAlert(id: AlertId): Promise<void>;
    /**
     * / Record a heartbeat for the caller's open session and page visit.
     */
    activityHeartbeat(sessionId: SessionId, pageVisitId: PageVisitId): Promise<void>;
    /**
     * / Add a trainer note (Trainer, Training Manager, Kitchen Manager, Service
     * / Manager, Store Manager, Managing Partner or Admin). A Trainer may add only
     * / for a roadie in their own stations. Refuses a blank note, a field over
     * / 1,000 characters, an archived roadie and a roadie from the other demo
     * / partition.
     */
    addTrainerNote(note: TrainerNote): Promise<bigint>;
    /**
     * / Apply a +1/−1 build-to adjustment (Store Manager/Admin only).
     */
    adjustBuildTo(positionId: PositionId, openingDelta: bigint, afterOpeningDelta: bigint): Promise<void>;
    /**
     * / Count the current admins.
     */
    adminCount(): Promise<bigint>;
    /**
     * / Tick the caller's own Approved box. Refused while the question is Final.
     */
    approveOpeningQuestion(id: QuestionId): Promise<void>;
    /**
     * / Approve a submission (Admin/Store Manager only).
     */
    approveSignup(id: SignupId, decision: ApprovalDecision, signature: SignatureRef): Promise<RoadieId>;
    /**
     * / Approve a pending user (Admin only).
     */
    approveUser(request: ApprovalRequest): Promise<void>;
    /**
     * / Archive an absent alert (Admin, Store Manager or Training Manager).
     */
    archiveAbsentAlert(id: AlertId): Promise<void>;
    /**
     * / Archive every no-show at a session as NCNS Orientation (Admin/Store
     * / Manager only). Returns the archived roadie ids.
     */
    archiveNoShows(eventId: EventId): Promise<Array<RoadieId>>;
    /**
     * / Archive a roadie (Admin/Store Manager only).
     */
    archiveRoadie(id: RoadieId, reason: ArchiveReason): Promise<void>;
    assignCallerUserRole(user: Principal, role: UserRole): Promise<void>;
    /**
     * / Attach the full-size original photo to an already-submitted sign-up
     * / (Kiosk, Store Manager or Admin only). Accepts only the original bytes.
     * / Logged.
     */
    attachSignupOriginal(id: SignupId, photoOriginal: PhotoRef): Promise<void>;
    /**
     * / Attach the cropped photo to an already-submitted sign-up (Kiosk, Store
     * / Manager or Admin only). Accepts only the photo bytes. Logged.
     */
    attachSignupPhoto(id: SignupId, photo: PhotoRef): Promise<void>;
    /**
     * / Attach the thumbnail to an already-submitted sign-up (Kiosk, Store Manager
     * / or Admin only). Accepts only the thumbnail bytes. Logged.
     */
    attachSignupThumbnail(id: SignupId, thumbnail: PhotoRef): Promise<void>;
    /**
     * / Fill empty capacity from the Unassigned tray (Admin, Store Manager or
     * / Training Manager).
     */
    autoFillShiftBoard(eventId: EventId, shift: Shift): Promise<void>;
    /**
     * / Bootstrap the first app Admin from the platform's shared authorization
     * / grant. The first principal to sign in is made an admin by the platform
     * / mixin; this bridges that grant into the app's access model so the first
     * / caller can approve users. Returns true when the caller holds an app Admin
     * / grant after the call.
     */
    bootstrapAdmin(): Promise<boolean>;
    /**
     * / Build the Full export including contact set (Admin/Store Manager only).
     */
    buildFullExport(): Promise<ExportData>;
    /**
     * / Build the Shareable export (no contact set).
     */
    buildShareableExport(): Promise<ExportData>;
    /**
     * / Change a roadie's position or crew (Admin/Store Manager only).
     */
    changePosition(id: RoadieId, mainPositionId: PositionId, secondPositionId: PositionId | null, crewId: CrewId | null): Promise<void>;
    /**
     * / Check a roadie in for this week, saving the current store-local date and
     * / time to their weekly check-in list (one entry per week). Managers may
     * / check in any roadie; a crew leader only roadies in their own crew.
     */
    checkInRoadie(id: RoadieId): Promise<void>;
    /**
     * / Check a candidate kiosk PIN. Returns true when it matches the stored hash.
     */
    checkKioskPin(pin: string): Promise<boolean>;
    /**
     * / Remove every demo record (Admin, demo mode only). Real records are never
     * / touched.
     */
    clearDemoData(): Promise<DemoDataSummary>;
    /**
     * / Clear a roadie's final sign-off and put their status back to #active
     * / (Admin, Managing Partner or Store Manager only). Refused while the
     * / sign-off belongs to the other demo partition.
     */
    clearFinalSignOff(roadieId: RoadieId): Promise<void>;
    /**
     * / Clear all questions (Admin only, `confirm` must be "CLEAR").
     */
    clearOpeningQuestions(confirm: string): Promise<void>;
    /**
     * / Clear one shift board's groups and Off list (Admin, Store Manager or
     * / Training Manager).
     */
    clearShiftBoard(eventId: EventId, shift: Shift): Promise<void>;
    /**
     * / Copy another shift's groups, capacities and Off list onto this shift,
     * / replacing the current board (Admin, Store Manager or Training Manager).
     */
    copyShiftBoard(eventId: EventId, shift: Shift, fromEventId: EventId, fromShift: Shift): Promise<void>;
    /**
     * / Create a crew owned by `leaderPrincipal` (Admin/Store Manager only). The
     * / owner is required and must be an approved Admin, Store Manager or Training
     * / Manager leader; a manager may own only one crew.
     */
    createCrew(name: string, leaderPrincipal: Principal): Promise<CrewId>;
    /**
     * / Create a crew event (Managing Partner or Admin).
     */
    createCrewEvent(name: string, start: DateTime, place: string, note: string | null): Promise<CrewEventId>;
    /**
     * / Create a leader talk. Allowed for Admin, Managing Partner, Store Manager
     * / and Training Manager. A blank name defaults to the store's leaderTalkName
     * / plus " · Group N". The group is refused when larger than leaderTalkSize,
     * / when it holds an archived roadie, a roadie from the other demo partition,
     * / or the same roadie twice.
     */
    createLeaderTalk(talk: LeaderTalk): Promise<LeaderTalkId>;
    /**
     * / Create a position (Admin only).
     */
    createPosition(position: Position): Promise<PositionId>;
    /**
     * / Create a schedule event (Admin only).
     */
    createScheduleEvent(event: ScheduleEvent): Promise<EventId>;
    /**
     * / Accept or decline a suggestion (Admin only).
     */
    decideOpeningQuestionSuggestion(id: QuestionId, suggestionId: SuggestionId, accept: boolean): Promise<void>;
    /**
     * / Delete a crew (Admin/Store Manager only). Refuses while any roadie is
     * / assigned to the crew.
     */
    deleteCrew(id: CrewId): Promise<void>;
    /**
     * / Delete one leader talk from the current demo partition and record the
     * / deletion in the change log. Allowed for Admin, Managing Partner, Store
     * / Manager and Training Manager.
     */
    deleteLeaderTalk(id: LeaderTalkId): Promise<void>;
    /**
     * / Delete a position (Admin only).
     */
    deletePosition(id: PositionId): Promise<void>;
    /**
     * / Delete a schedule event (Admin only).
     */
    deleteScheduleEvent(id: EventId): Promise<void>;
    /**
     * / Dismiss one of the caller's own group-change notices.
     */
    dismissGroupChangeNotice(id: bigint): Promise<void>;
    /**
     * / Build the downloadable store template file (Admin only).
     */
    downloadStoreTemplate(): Promise<StoreTemplateFile>;
    /**
     * / Edit a roadie's kiosk sign-up answers (Managing Partner only). Merges only
     * / the fields the caller changed, keeping the photo and both signatures.
     */
    editRoadieAnswers(id: RoadieId, profile: RoadieProfile, contactSet: ContactSet): Promise<void>;
    /**
     * / End a page visit, storing its duration.
     */
    endActivityPageView(sessionId: SessionId, pageVisitId: PageVisitId): Promise<void>;
    /**
     * / Sign the caller out: end the open page visit and close the session.
     */
    endActivitySession(sessionId: SessionId): Promise<void>;
    /**
     * / Re-seed the store when it has no positions yet. Idempotent; returns true
     * / when a seed was applied, false when the store already had positions.
     */
    ensureSeeded(): Promise<boolean>;
    /**
     * / Excuse an absent roadie with a short reason (Admin, Store Manager or
     * / Training Manager).
     */
    excuseAbsentAlert(id: AlertId, reason: string): Promise<void>;
    execute(qJson: string): Promise<Result>;
    /**
     * / The CSV rows for the filtered sessions, newest first. Managing Partner only.
     */
    exportActivitySessionsCsv(filter: SessionFilter): Promise<Array<CsvRow>>;
    /**
     * / Find duplicate cards matching a submission (Admin/Store Manager only).
     * / Each match names the matched roadie and their main position.
     */
    findDuplicates(id: SignupId): Promise<Array<DuplicateMatch>>;
    /**
     * / Return the backend API documentation as Markdown.
     */
    getApiDoc(): Promise<string>;
    getCallerUserRole(): Promise<UserRole>;
    /**
     * / The trainer check-in screen for the caller's own group on one shift.
     */
    getCheckInBoard(eventId: EventId, shift: Shift): Promise<CheckInBoardView | null>;
    /**
     * / Read the editable checklists.
     */
    getChecklists(): Promise<Checklists>;
    /**
     * / Read a roadie's contact set. Admin and Store Manager receive the contact
     * / set; every other read-capable role receives an empty array.
     */
    getContactSet(id: RoadieId): Promise<Array<ContactSet>>;
    /**
     * / Read the read-only shift coverage view: per position, the 14 shifts in
     * / Wed AM … Tue PM order with Needed, Available and Covered counts, plus the
     * / weekly totals, short shifts, still-to-hire and named short shifts, and the
     * / FOH and BOH totals. Manager roles only (Admin, Managing Partner, Store
     * / Manager, Training Manager, Kitchen Manager, Service Manager).
     */
    getCoverage(): Promise<CoverageView>;
    /**
     * / Dashboard summary tiles and per-position progress, including the
     * / pending/active breakdown and the Hired → Active funnel.
     */
    getDashboard(): Promise<DashboardView>;
    /**
     * / Count the demo records currently loaded.
     */
    getDemoDataSummary(): Promise<DemoDataSummary>;
    /**
     * / Read the current demo state for the calling principal. Any caller,
     * / including unregistered users, so the banner can render on the sign-in and
     * / waiting screens. `demoRole` and `demoTrainerStations` describe the
     * / caller's own demo role.
     */
    getDemoState(): Promise<DemoStateView>;
    /**
     * / Read one event's crew list with each roadie's answer, reason, follow-up
     * / note, attendance and Follow up due state.
     */
    getEventCrew(eventId: CrewEventId, crewId: CrewId | null): Promise<EventCrewView | null>;
    /**
     * / Read a roadie's final sign-off with the signer's display name, or null.
     * / Readable by every role that can read that roadie (not Kiosk or Integration;
     * / a Trainer only for their stations).
     */
    getFinalSignOff(roadieId: RoadieId): Promise<FinalSignOffView | null>;
    /**
     * / Build the Gift Bags shopping list and printable labels for the selected
     * / filter, across active (non-archived) roadies only. Visible to Admin, Store
     * / Manager and Training Manager. Never includes phone, email or date of birth.
     */
    getGiftBags(filter: GiftBagFilter): Promise<GiftBagsData>;
    /**
     * / Read a leader's thumbnail bytes by principal, for a caller allowed to see
     * / the leader. Same access rule as `listLeaders`. Returns null when the leader
     * / has no thumbnail or is not visible to the caller.
     */
    getLeaderThumbnail(principal: Principal): Promise<PhotoRef | null>;
    /**
     * / Read the caller's own access view: their real grant (or null) plus a
     * / separate `demoRole` carrying the caller's own demo role while demo mode is
     * / on, or null when demo mode is off. Returns null grant until an Admin has
     * / approved the caller, so the frontend keeps showing the waiting screen.
     */
    getMyAccess(): Promise<MyAccessView>;
    /**
     * / The caller's own crew for the Today screen: the crew they own and one row
     * / per roadie assigned to it. Null when the caller owns no crew.
     */
    getMyCrew(): Promise<MyCrewView | null>;
    /**
     * / The caller's own group for the current or next shift, for the Today
     * / screen. Null when the caller trains no group on that shift.
     */
    getMyGroup(): Promise<MyGroupView | null>;
    /**
     * / The caller's own nudge alerts, newest first.
     */
    getMyOpeningQuestionNudges(): Promise<Array<NudgeAlert>>;
    /**
     * / The caller's own pending-approval count for the Needs my approval badge.
     */
    getMyPendingOpeningQuestionApprovals(): Promise<bigint>;
    /**
     * / Read the caller's own pending access request, if any. Returns null when
     * / the caller has no pending entry; otherwise the requestedAt of that pending
     * / entry and hasProfile = true when a staff profile has been submitted.
     */
    getMyPendingRequest(): Promise<PendingRequestSummary | null>;
    /**
     * / The caller's Opening Questions alerts and counts.
     */
    getOpeningQuestionAlerts(): Promise<AlertSummary>;
    /**
     * / The daily-email status for Admin > Opening Questions: when the last daily
     * / email went out and to how many people.
     */
    getOpeningQuestionDailyEmailStatus(): Promise<DailyEmailStatus>;
    /**
     * / One question's discussion (suggestions and comments), loaded when its card
     * / is opened.
     */
    getOpeningQuestionDiscussion(id: QuestionId): Promise<QuestionDiscussion>;
    /**
     * / Read the daily-email setting (Admin only).
     */
    getOpeningQuestionEmailSettings(): Promise<EmailSettings>;
    /**
     * / Read the Finish-by date with the computed days left or days overdue.
     */
    getOpeningQuestionFinishBy(): Promise<FinishByView>;
    /**
     * / One question's history, newest first. Readable only by the Managing
     * / Partner and Admins; every other role is refused.
     */
    getOpeningQuestionHistory(id: QuestionId): Promise<Array<QuestionHistoryEntry>>;
    /**
     * / The Managers scoreboard: one row per current question owner, sorted by
     * / most questions still needing approval first, each carrying `nudgedToday`.
     * / Managing Partner and Admins only; every other role is refused.
     */
    getOpeningQuestionManagerScoreboard(): Promise<Array<ManagerScoreRow>>;
    /**
     * / The progress summary: answered and final counts plus per-section progress.
     */
    getOpeningQuestionsProgress(): Promise<ProgressSummary>;
    /**
     * / Read the orientation check-off for a roadie (Admin/Store Manager only).
     */
    getOrientationCheckoff(roadieId: RoadieId): Promise<OrientationCheckoff | null>;
    /**
     * / The orientation check-in screen for one session: assigned roadies with
     * / photo, name, position, crew and paperwork status, plus Present x / y
     * / counts. Admin, Store Manager, Training Manager and Visiting Manager.
     */
    getOrientationSessionView(eventId: EventId): Promise<OrientationSessionView | null>;
    /**
     * / Read a roadie's photo bytes by id, for a caller allowed to see the roadie.
     * / Returns null when the roadie has no photo or is not visible to the caller.
     */
    getPhoto(id: RoadieId): Promise<PhotoRef | null>;
    /**
     * / Read retention settings.
     */
    getRetentionSettings(): Promise<RetentionSettings>;
    /**
     * / Read one roadie card.
     */
    getRoadie(id: RoadieId): Promise<Roadie | null>;
    /**
     * / Per-position roster counts: on-hand roadies and open spots.
     */
    getRosterSummary(): Promise<Array<RosterSummary>>;
    /**
     * / Read one shift board with its trainer columns, Unassigned tray and Off
     * / this shift tray (every read role except kiosk and integration).
     */
    getShiftBoard(eventId: EventId, shift: Shift): Promise<ShiftBoardView | null>;
    /**
     * / Read one submission (Admin/Store Manager only).
     */
    getSignup(id: SignupId): Promise<SignupSubmission | null>;
    /**
     * / Read a pending submission's photo bytes by id (Admin/Store Manager only).
     * / Returns null when the submission has no photo.
     */
    getSignupPhoto(id: SignupId): Promise<PhotoRef | null>;
    /**
     * / Read a pending submission's thumbnail bytes by id (Admin/Store Manager
     * / only). Same access rule as `getSignupPhoto`. Returns null when the
     * / submission has no thumbnail.
     */
    getSignupThumbnail(id: SignupId): Promise<PhotoRef | null>;
    /**
     * / Read the non-sensitive store details a demo viewer needs while demo mode
     * / is on: store name, opening date and positions. Refused when demo mode is
     * / off; every other store setting stays on the real role.
     */
    getStoreDemoView(): Promise<StoreDemoView>;
    /**
     * / Read the store configuration.
     */
    getStoreInfo(): Promise<StoreInfo>;
    /**
     * / Read both store logos (main and secondary). Any caller, including Kiosk
     * / and unregistered users.
     */
    getStoreLogo(): Promise<StoreLogos>;
    /**
     * / Read a roadie's thumbnail bytes by id, for a caller allowed to see the
     * / roadie. Same access rule as `getPhoto`. Returns null when the roadie has no
     * / thumbnail or is not visible to the caller.
     */
    getThumbnail(id: RoadieId): Promise<PhotoRef | null>;
    /**
     * / Read up to 30 roadies' thumbnails in one call, pairing each requested id
     * / with its thumbnail (null when absent or not visible to the caller).
     */
    getThumbnails(ids: Array<RoadieId>): Promise<Array<[RoadieId, PhotoRef | null]>>;
    /**
     * / The Today page payload, shaped by the caller's role.
     */
    getToday(): Promise<TodayView>;
    /**
     * / The uniform check-off for a roadie (Admin, Store Manager, Training Manager
     * / or Visiting Manager). Locked until the roadie's paperwork is 100% complete.
     */
    getUniformCheckoff(roadieId: RoadieId): Promise<UniformCheckoffView | null>;
    /**
     * / Build the uniform order for one house filter (Admin, Store Manager or
     * / Training Manager).
     */
    getUniformOrder(filter: UniformHouseFilter): Promise<UniformOrderView>;
    /**
     * / Read the uniform settings (size curve and order buffer). Admin, Store
     * / Manager and Training Manager.
     */
    getUniformSettings(): Promise<UniformSettings>;
    /**
     * / True when an Admin has set a kiosk PIN.
     */
    hasKioskPin(): Promise<boolean>;
    /**
     * / Import questions from a validated file (Admin only, only when none exist).
     */
    importOpeningQuestions(file: ImportFile): Promise<ImportValidation>;
    isCallerAdmin(): Promise<boolean>;
    /**
     * / Compute whether a roadie is a minor as of now.
     */
    isMinor(id: RoadieId): Promise<boolean>;
    /**
     * / List the unarchived absent alerts (Admin, Store Manager or Training
     * / Manager). `phone` is present only for Admin and Store Manager.
     */
    listAbsentAlerts(): Promise<Array<AbsentAlertView>>;
    /**
     * / List all access grants (Admin only).
     */
    listAccessGrants(): Promise<Array<AccessGrant>>;
    /**
     * / The people currently online (active in the last 3 minutes). Managing
     * / Partner only.
     */
    listActivityOnlineNow(): Promise<Array<OnlineUserView>>;
    /**
     * / One session's page visits, oldest first. Managing Partner only.
     */
    listActivitySessionPageVisits(sessionId: SessionId): Promise<Array<PageVisitView>>;
    /**
     * / The filtered sessions list, newest first, paginated. Managing Partner only.
     */
    listActivitySessions(filter: SessionFilter, offset: bigint, limit: bigint): Promise<SessionPage>;
    /**
     * / List alerts (Admin/Store Manager only).
     */
    listAlerts(): Promise<Array<Alert>>;
    /**
     * / List every P&P class, past and upcoming, sorted by start, with seat
     * / counts. Readable by the manager roles; refused for Kiosk, Integration,
     * / unregistered and anonymous callers. No people data.
     */
    listAllPpClasses(): Promise<Array<PpClassListItem>>;
    /**
     * / List the at-risk roadies (2+ can't-go answers or attended-no marks across
     * / non-cancelled events) for the Dashboard Needs attention row.
     */
    listAtRiskRoadies(): Promise<Array<AtRiskRoadie>>;
    /**
     * / List attendance records for an event (Admin/Store Manager only).
     */
    listAttendanceForEvent(eventId: EventId): Promise<Array<AttendanceRecord>>;
    /**
     * / List change-log entries visible to the caller.
     */
    listChangeLog(): Promise<Array<ChangeLogEntry>>;
    /**
     * / List every crew event in the active partition, upcoming first then past,
     * / with going / can't go / no answer counts for the viewer's crew.
     */
    listCrewEvents(): Promise<Array<CrewEventSummary>>;
    /**
     * / List crews with their member counts (pending + active, archived excluded),
     * / for the kiosk approval Crew dropdown.
     */
    listCrewSummaries(): Promise<Array<CrewSummary>>;
    /**
     * / List crews.
     */
    listCrews(): Promise<Array<Crew>>;
    /**
     * / List the caller's undismissed group-change notices, newest first.
     */
    listGroupChangeNotices(): Promise<Array<GroupChangeNotice>>;
    /**
     * / List every leader talk in the current demo partition, sorted by day then
     * / id, each with its attendees' id and display name. Readable by Admin,
     * / Managing Partner, Store Manager, Training Manager, Kitchen Manager,
     * / Service Manager, Leadership and Visiting Manager; refused for Trainer,
     * / Kiosk and Integration.
     */
    listLeaderTalks(): Promise<Array<LeaderTalkView>>;
    /**
     * / List the leaders shown on the Leaders page: the manager, trainer and
     * / leadership roles. Readable by every role except Kiosk and Integration.
     * / Never carries phone or email.
     */
    listLeaders(): Promise<Array<LeaderSummary>>;
    /**
     * / List questions for a tab, applying the combined filters. Each view carries
     * / comment and reply counts only; load the discussion with
     * / `getOpeningQuestionDiscussion` when a card is opened.
     */
    listOpeningQuestions(tab: QuestionTab, filter: QuestionFilter): Promise<Array<QuestionView>>;
    /**
     * / List the orientation sessions available for assignment, ordered by start
     * / (Admin, Store Manager, Training Manager or Visiting Manager).
     */
    listOrientationSessions(): Promise<Array<OrientationSessionOption>>;
    /**
     * / List pending sign-up submissions (Admin/Store Manager only).
     */
    listPendingSignups(): Promise<Array<SignupSubmission>>;
    /**
     * / List pending access requests (Admin only).
     */
    listPendingUsers(): Promise<Array<PendingUser>>;
    /**
     * / List only the active positions' id and name for the kiosk "Position Hired
     * / For" dropdown. Readable by Kiosk, Store Manager and Managing Partner.
     */
    listPositionOptions(): Promise<Array<PositionOption>>;
    /**
     * / List all positions.
     */
    listPositions(): Promise<Array<Position>>;
    /**
     * / List the upcoming P&P class options (id, name, start, end, seats taken and
     * / seats left) for the kiosk picker and the manager class dropdown. Readable
     * / by Kiosk, Store Manager, Managing Partner and Admin. No people data.
     */
    listPpClassOptions(): Promise<Array<PpClassOption>>;
    /**
     * / List roadie cards visible to the caller.
     */
    listRoadies(): Promise<Array<Roadie>>;
    /**
     * / List the roster for one position.
     */
    listRosterForPosition(positionId: PositionId): Promise<Array<Roadie>>;
    /**
     * / List the opening schedule.
     */
    listSchedule(): Promise<Array<ScheduleEvent>>;
    /**
     * / List every shift board for the current partition (every read role except
     * / kiosk and integration).
     */
    listShiftBoards(): Promise<Array<ShiftBoardView>>;
    /**
     * / List trainer notes for a roadie, newest first, each with the author's
     * / display name. Restricted the same way roadies are: Integration sees
     * / nothing, and a trainer sees notes only for roadies in their assigned
     * / stations.
     */
    listTrainerNotes(roadieId: RoadieId): Promise<Array<TrainerNoteView>>;
    /**
     * / List the pending roadies with no usable orientation session (Admin, Store
     * / Manager, Training Manager or Visiting Manager).
     */
    listUnassignedPendingRoadies(): Promise<Array<UnassignedRoadieRow>>;
    /**
     * / The next 3 non-cancelled events for the Today "Upcoming events" card, with
     * / the viewer's crew counts.
     */
    listUpcomingEvents(): Promise<Array<UpcomingEventView>>;
    /**
     * / Seed the demo data set (Admin, demo mode only).
     */
    loadDemoData(): Promise<DemoDataSummary>;
    /**
     * / Load a store template file, replacing positions, schedule and checklists
     * / (Admin only). Refuses when any roadie exists.
     */
    loadStoreTemplate(file: StoreTemplateFile): Promise<TemplateLoadResult>;
    /**
     * / Mark one roadie's attendance at an event, only once its start has passed.
     */
    markEventAttendance(eventId: CrewEventId, roadieId: RoadieId, attendance: EventAttendance): Promise<void>;
    /**
     * / Mark a question final (Managing Partner only, works anytime).
     */
    markOpeningQuestionFinal(id: QuestionId): Promise<void>;
    /**
     * / Close a suggestion as incorporated by working the change into the answer
     * / (assigned managers only). The answer text is not changed here.
     */
    markOpeningQuestionSuggestionWorkedIn(id: QuestionId, suggestionId: SuggestionId): Promise<void>;
    /**
     * / Mark several questions final at once (Managing Partner only). Returns how
     * / many were marked final and how many were skipped because they were no
     * / longer ready.
     */
    markOpeningQuestionsFinal(ids: Array<QuestionId>): Promise<BatchFinalResult>;
    /**
     * / Mark a roadie Present at an orientation session (Admin, Store Manager,
     * / Training Manager or Visiting Manager). Idempotent so concurrent managers
     * / converge. Rejects an archived roadie. When the roadie's paperwork is
     * / incomplete it traps "Paperwork incomplete" unless `overrideReason` is a
     * / non-empty string and the caller is Admin or Store Manager.
     */
    markPresent(roadieId: RoadieId, eventId: EventId, overrideReason: string | null): Promise<void>;
    /**
     * / Mark a pending sign-up "photo missing" after the kiosk's photo attach
     * / failed after retrying (Kiosk, Store Manager or Admin only). Logged.
     */
    markSignupPhotoMissing(id: SignupId): Promise<void>;
    /**
     * / Move an absent roadie to the same day's other shift, into that shift's
     * / Unassigned tray (Admin, Store Manager or Training Manager).
     */
    moveAbsentRoadieToOtherShift(id: AlertId): Promise<void>;
    /**
     * / Move every non-archived roadie from one orientation session to another
     * / (Admin/Store Manager only, logged). Returns the number moved.
     */
    moveAllRoadiesToSession(fromEventId: EventId, toEventId: EventId): Promise<bigint>;
    /**
     * / Move a roadie to another orientation session (Admin/Store Manager only).
     */
    moveRoadieToSession(roadieId: RoadieId, eventId: EventId): Promise<void>;
    /**
     * / Post a comment on a question.
     */
    postOpeningQuestionComment(id: QuestionId, text: string): Promise<void>;
    /**
     * / Post a suggested change, opening a 48-hour discussion. Emails each
     * / assigned manager (except the poster) with the question, suggestion and a
     * / link.
     */
    postOpeningQuestionSuggestion(id: QuestionId, proposedAnswer: string, note: string): Promise<void>;
    /**
     * / Record attendance for a roadie (Admin/Store Manager only).
     */
    recordAttendance(record: AttendanceRecord): Promise<void>;
    /**
     * / Create or change one roadie's check-in record for a shift (upsert). Admin,
     * / Store Manager and Training Manager may check in anyone; a trainer may
     * / check in only roadies in their own group on that shift's board. A trainer
     * / may write only from 30 minutes before the shift start until 2 hours after
     * / the shift end; after that only Admin, Store Manager or Training Manager
     * / may change records. Marking a roadie absent raises an absent alert.
     */
    recordCheckIn(eventId: EventId, shift: Shift, roadieId: RoadieId, state: CheckInState, lateAt: Timestamp | null, excused: string | null): Promise<void>;
    /**
     * / Record a final sign-off for a roadie. Trainer (only roadies in their own
     * / stations), Training Manager, Kitchen Manager, Service Manager, Store
     * / Manager, Managing Partner and Admin may record. Only an active,
     * / non-archived roadie can be signed off. A Needs more time outcome requires a
     * / non-blank reason of at most 1,000 characters. Certified sets the roadie's
     * / status to #certified; Needs more time sets it to #needsMoreTime. A later
     * / sign-off replaces the earlier one. A sign-off recorded while demo mode is
     * / on is a demo sign-off.
     */
    recordFinalSignOff(signOff: FinalSignOff): Promise<void>;
    /**
     * / Rehire an archived roadie (Admin/Store Manager only). Returns the roadie
     * / to pending, assigns the next upcoming orientation session and clears any
     * / final sign-off they had.
     */
    rehireRoadie(id: RoadieId, reason: string | null): Promise<void>;
    /**
     * / Reject a pending submission (Admin/Store Manager only).
     */
    rejectSignup(id: SignupId): Promise<void>;
    /**
     * / Remove a user's access (Admin only).
     */
    removeUser(principal: Principal): Promise<void>;
    /**
     * / Reopen a final question (Managing Partner only). Clears the final mark and
     * / keeps the answer and discussion.
     */
    reopenOpeningQuestion(id: QuestionId): Promise<void>;
    /**
     * / Reply in a suggestion's discussion.
     */
    replyToOpeningQuestionSuggestion(id: QuestionId, suggestionId: SuggestionId, text: string): Promise<void>;
    /**
     * / Register the caller for approval. Any signed-in caller may call this once;
     * / it is idempotent and returns true when the caller is already registered or
     * / already pending. The first caller approved by an Admin becomes an Admin.
     * / The anonymous (signed-out) identity is refused.
     */
    requestAccess(): Promise<boolean>;
    /**
     * / Re-sign a roadie's availability (Admin/Store Manager only).
     */
    resignAvailability(id: RoadieId, signature: SignatureRef): Promise<void>;
    /**
     * / Record the caller's own Support / Don't support review of a suggestion
     * / (assigned managers only).
     */
    reviewOpeningQuestionSuggestion(id: QuestionId, suggestionId: SuggestionId, choice: ReviewChoice, comment: string): Promise<void>;
    /**
     * / Save one roadie's answer, reason and follow-up note for an event.
     */
    saveEventAnswer(eventId: CrewEventId, roadieId: RoadieId, answer: EventAnswer, reason: string | null, followUpNote: string | null): Promise<void>;
    /**
     * / Save a question's answer; changing the text clears its approvals.
     */
    saveOpeningQuestionAnswer(id: QuestionId, answer: string): Promise<void>;
    /**
     * / Replace one shift board's groups, capacities and Off list (Admin, Store
     * / Manager or Training Manager).
     */
    saveShiftBoard(board: ShiftBoard): Promise<void>;
    /**
     * / Save the current store configuration as a template (Admin only).
     */
    saveStoreTemplate(name: string): Promise<void>;
    /**
     * / Save the uniform check-off for a roadie (Admin, Store Manager, Training
     * / Manager or Visiting Manager). Updates only the uniform fields and keeps
     * / the roadie's paperwork items.
     */
    saveUniformCheckoff(roadieId: RoadieId, uniformItems: Array<string>, uniformCounts: Array<[bigint, bigint]>): Promise<void>;
    schema(): Promise<string>;
    /**
     * / Send a nudge to one manager who still has questions needing approval
     * / (Managing Partner and Admins only). Refused when that manager was already
     * / nudged on the current store-local day.
     */
    sendOpeningQuestionNudge(manager: Principal): Promise<void>;
    /**
     * / Send the caller's own work email immediately, marked as a test (Admin and
     * / Managing Partner only), even when nothing is waiting.
     */
    sendOpeningQuestionTestEmail(): Promise<void>;
    /**
     * / Cancel or un-cancel a crew event (Managing Partner or Admin).
     */
    setCrewEventCancelled(eventId: CrewEventId, cancelled: boolean): Promise<void>;
    /**
     * / Choose which demo manager a demo Store Manager or Training Manager views
     * / as, so "My crew" and the Roster "My crew" chip match the chosen manager's
     * / crew. Stored per caller while demo mode is on; ignored outside demo mode.
     */
    setDemoManagerAs(managerPrincipal: Principal): Promise<DemoActionResult>;
    /**
     * / Turn demo mode on or off (Admin only). Turning it on requires the literal
     * / confirmation "DEMO"; turning it on sets the eight-hour auto-off time.
     * / Every on/off is written to the change log.
     */
    setDemoMode(enabled: boolean, confirmation: string): Promise<DemoActionResult>;
    /**
     * / Set the impersonated demo role and, for a demo NSO Trainer, the stations
     * / that role may see. Any signed-in caller may choose a demo role while demo
     * / mode is on.
     */
    setDemoRole(role: DemoRole, stations: Array<PositionId>): Promise<DemoActionResult>;
    /**
     * / Choose which demo leader a demo NSO Trainer views as, so "View as NSO
     * / Trainer" can see that leader's group. Stored per caller while demo mode is
     * / on; ignored outside demo mode.
     */
    setDemoTrainerAs(trainerPrincipal: Principal): Promise<DemoActionResult>;
    /**
     * / Set the kiosk staff PIN (Admin only). Stored hashed; never returned.
     */
    setKioskPin(pin: string): Promise<void>;
    /**
     * / Record per-roadie attendance for a leader talk and, when a non-blank name
     * / is supplied, rename the talk. Allowed for Admin, Managing Partner, Store
     * / Manager and Training Manager. The group is refused when larger than
     * / leaderTalkSize, when it holds an archived roadie, a roadie from the other
     * / demo partition, or the same roadie twice. A blank name keeps the existing
     * / name.
     */
    setLeaderTalkAttendance(id: LeaderTalkId, name: string, attendees: Array<RoadieId>): Promise<void>;
    /**
     * / Set a leader's thumbnail (same roles that may save a leader profile photo
     * / today), made from the leader's current photo. Logged.
     */
    setLeaderThumbnail(principal: Principal, thumbnail: PhotoRef): Promise<void>;
    /**
     * / Set the "Needs contact" mark on a roadie (any role that can approve
     * / sign-ups). `reason` is an optional short note of at most 200 characters.
     * / Logged.
     */
    setNeedsContact(id: RoadieId, active: boolean, reason: string | null): Promise<void>;
    /**
     * / Set or clear the Finish-by date (Managing Partner and Admins only).
     */
    setOpeningQuestionFinishBy(finishBy: DateOnly | null): Promise<void>;
    /**
     * / Set or clear the ticked date of one paperwork item (Admin or Store
     * / Manager only, logged). The item must already be ticked; clearing the date
     * / keeps the item ticked.
     */
    setPaperworkItemDate(roadieId: RoadieId, itemId: string, date: DateOnly | null): Promise<void>;
    /**
     * / Set the paperwork items for a roadie (Admin or Store Manager only, logged).
     * / Updates only `paperworkItems` and keeps the uniform fields.
     */
    setPaperworkItems(roadieId: RoadieId, paperworkItems: Array<string>): Promise<void>;
    /**
     * / Set or clear the manager-only paid date for the Digital Paperwork
     * / (onboarding), Policies & Procedures or Alcohol Certificate item (Admin or
     * / Store Manager only, logged).
     */
    setPaperworkPaidDate(roadieId: RoadieId, itemId: string, date: DateOnly | null): Promise<void>;
    /**
     * / Set the pay setup choice to Direct deposit, Pay card or Not set (Admin or
     * / Store Manager only, logged). Only the choice is stored.
     */
    setPaySetup(roadieId: RoadieId, paySetup: PaySetup): Promise<void>;
    /**
     * / Set or clear the pretend "now" used while demo mode is on. Null restores
     * / the real clock.
     */
    setPretendDate(pretendDate: PretendDate | null): Promise<DemoActionResult>;
    /**
     * / Set whether a roadie is an hourly employee (Admin/Store Manager only).
     * / Only hourly roadies are issued a roadie number; a non-hourly person never
     * / receives one and never consumes a number in the sequence. Logged.
     */
    setRoadieHourly(id: RoadieId, isHourly: boolean): Promise<void>;
    /**
     * / Set a roadie's cropped photo (Managing Partner only), keeping the
     * / uncropped original in `photoOriginal` and saving a new thumbnail made from
     * / the new crop.
     */
    setRoadiePhoto(id: RoadieId, photo: PhotoRef, thumbnail: PhotoRef): Promise<void>;
    /**
     * / Set or clear a roadie's P&P class (Admin, Managing Partner, Store Manager,
     * / Training Manager, Kitchen Manager or Service Manager). Managers may
     * / overbook a full class. Logged.
     */
    setRoadiePpClass(id: RoadieId, eventId: EventId | null): Promise<void>;
    /**
     * / Set a roadie's thumbnail (Managing Partner or Admin only), made from the
     * / roadie's current cropped photo. Logged.
     */
    setRoadieThumbnail(id: RoadieId, thumbnail: PhotoRef): Promise<void>;
    /**
     * / Set a pending submission's thumbnail (Managing Partner or Admin only),
     * / made from the submission's current cropped photo. Logged.
     */
    setSignupThumbnail(id: SignupId, thumbnail: PhotoRef): Promise<void>;
    /**
     * / Start a page visit within a session and return its id.
     */
    startActivityPageView(sessionId: SessionId, pageName: string, recordLabel: string | null): Promise<PageVisitId>;
    /**
     * / Start a session for the signed-in caller and return its id.
     */
    startActivitySession(): Promise<SessionId>;
    /**
     * / Submit a new sign-up from the kiosk (Kiosk, Store Manager or Admin only).
     */
    submitSignup(profile: RoadieProfile, photo: PhotoRef | null, photoOriginal: PhotoRef | null, thumbnail: PhotoRef | null, signature: SignatureRef | null, contactSet: ContactSet, ppClassEventId: EventId | null, isHourly: boolean): Promise<SignupId>;
    /**
     * / Store the signed-in caller's staff profile on their pending request. The
     * / caller must already have a pending request (created by `requestAccess`).
     */
    submitStaffProfile(profile: StaffProfile): Promise<void>;
    /**
     * / Undo a roadie's Present mark at an orientation session (Admin/Store
     * / Manager only, logged). Returns the roadie to pending.
     */
    undoPresent(roadieId: RoadieId, eventId: EventId): Promise<void>;
    /**
     * / Update a user's access end date (Admin only).
     */
    updateAccessEnd(principal: Principal, accessEndsAt: Timestamp | null): Promise<void>;
    /**
     * / Update the editable checklists (Admin only).
     */
    updateChecklists(value: Checklists): Promise<void>;
    /**
     * / Update a roadie's contact set (Admin/Store Manager only).
     */
    updateContactSet(id: RoadieId, contactSet: ContactSet): Promise<void>;
    /**
     * / Rename a crew and/or change its owner (Admin/Store Manager only).
     */
    updateCrew(id: CrewId, name: string, leaderPrincipal: Principal | null): Promise<void>;
    /**
     * / Edit a crew event, including moving its start date and time (Managing
     * / Partner or Admin). Moving keeps every recorded answer.
     */
    updateCrewEvent(eventId: CrewEventId, name: string, start: DateTime, place: string, note: string | null): Promise<void>;
    /**
     * / Update the signed-in caller's own staff profile on their access grant.
     */
    updateMyStaffProfile(profile: StaffProfile): Promise<void>;
    /**
     * / Update the daily-email setting (Admin only).
     */
    updateOpeningQuestionEmailSettings(settings: EmailSettings): Promise<void>;
    /**
     * / Edit a pending sign-up's answers (Managing Partner only). Works only while
     * / the sign-up is still pending; keeps the photo and the roadie's signature,
     * / and accepts an optional replacement photo.
     */
    updatePendingSignup(id: SignupId, profile: RoadieProfile, contactSet: ContactSet, photo: PhotoRef | null, thumbnail: PhotoRef | null): Promise<void>;
    /**
     * / Update a position (Admin only).
     */
    updatePosition(position: Position): Promise<void>;
    /**
     * / Update retention settings (Admin only).
     */
    updateRetentionSettings(settings: RetentionSettings): Promise<void>;
    /**
     * / Edit a roadie's non-contact details (Admin/Store Manager only).
     */
    updateRoadieDetails(id: RoadieId, profile: RoadieProfile): Promise<void>;
    /**
     * / Update a schedule event (Admin only).
     */
    updateScheduleEvent(event: ScheduleEvent): Promise<void>;
    /**
     * / Update the store configuration (Admin only).
     */
    updateStoreInfo(info: StoreInfo): Promise<void>;
    /**
     * / Edit a trainer note within its 24-hour lock window (author only). Refuses
     * / a blank note and a field over 1,000 characters.
     */
    updateTrainerNote(note: TrainerNote): Promise<void>;
    /**
     * / Update a user's trainer stations (Admin only).
     */
    updateTrainerStations(principal: Principal, positionIds: Array<PositionId>): Promise<void>;
    /**
     * / Update the uniform settings (Admin or Store Manager only, logged).
     */
    updateUniformSettings(settings: UniformSettings): Promise<void>;
    /**
     * / Change an existing user's role (Admin only).
     */
    updateUserRole(principal: Principal, role: Role): Promise<void>;
    /**
     * / Withdraw the caller's own approval only. Refused while the question is
     * / Final; returns the question to Needs my approval and out of Ready for final.
     */
    withdrawOpeningQuestionApproval(id: QuestionId): Promise<void>;
}
