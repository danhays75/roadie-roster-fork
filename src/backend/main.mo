import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import Timer "mo:core/Timer";
import AccessControl "mo:caffeineai-authorization/access-control";
import MixinAuthorization "mo:caffeineai-authorization/MixinAuthorization";
import MixinObjectStorage "mo:caffeineai-object-storage/Mixin";
import Expose "mo:caffeineai-oql/Expose";
import OQL "mo:caffeineai-oql";
import Entity "mo:caffeineai-oql/Entity";
import MapEntity "mo:caffeineai-oql/MapEntity";
import RecordValue "mo:caffeineai-oql/RecordValue";
import NatValue "mo:caffeineai-oql/NatValue";
import IntValue "mo:caffeineai-oql/IntValue";
import BoolValue "mo:caffeineai-oql/BoolValue";
import TextValue "mo:caffeineai-oql/TextValue";
import PrincipalValue "mo:caffeineai-oql/PrincipalValue";

import Common "types/common";
import Store "types/store";
import Roadie "types/roadie";
import Signup "types/signup";
import Access "types/access";
import Phase23 "types/phase23";
import OpeningQuestions "types/openingquestions";
import CrewEvents "types/crewevents";
import Activity "types/activity";

import StoreApi "mixins/store-api";
import RoadieApi "mixins/roadie-api";
import SignupApi "mixins/signup-api";
import AccessApi "mixins/access-api";
import Phase23Api "mixins/phase23-api";
import ExportApi "mixins/export-api";
import GiftBagsApi "mixins/giftbags-api";
import KioskApi "mixins/kiosk-api";
import SeedApi "mixins/seed-api";
import DemoApi "mixins/demo-api";
import OpeningQuestionsApi "mixins/openingquestions-api";
import CrewEventsApi "mixins/crewevents-api";
import CoverageApi "mixins/coverage-api";
import ActivityApi "mixins/activity-api";
import ApiDocMixin "mixins/api-doc";
import OpeningQuestionsLib "lib/openingquestions";
import ActivityLib "lib/activity";
import Clock "lib/clock";
import OqlLib "lib/oql";
import OqlTypes "types/oql";
import Auth "lib/auth";

actor {
  // --- Platform infrastructure state ---
  let accessControlState : AccessControl.AccessControlState;
  include MixinAuthorization(accessControlState, null);
  include MixinObjectStorage();

  // --- Application state ---
  let storeInfo : { var value : Store.StoreInfo };
  let positions : Map.Map<Common.PositionId, Store.Position>;
  let buildToAdjustments : Map.Map<Nat, Store.BuildToAdjustment>;
  let schedule : Map.Map<Common.EventId, Store.ScheduleEvent>;
  let checklists : { var value : Store.Checklists };
  let retention : { var value : Store.RetentionSettings };
  let uniformSettings : { var value : Store.UniformSettings };
  let storeTemplates : Map.Map<Text, Store.StoreTemplate>;

  let roadies : Map.Map<Common.RoadieId, Roadie.Roadie>;
  let crews : Map.Map<Common.CrewId, Roadie.Crew>;
  let changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>;

  let signups : Map.Map<Common.SignupId, Signup.SignupSubmission>;

  let accessGrants : Map.Map<Principal, Access.AccessGrant>;
  let pendingUsers : Map.Map<Principal, Access.PendingUser>;

  // Admin-set kiosk staff PIN, stored only as a hash.
  let kioskPin : { var value : ?Text };

  // Demo-mode state: off by default, with the auto-off time, the pretend date
  // and the impersonated demo role. Demo records are stored alongside real
  // records and separated by an `isDemo` flag on each record.
  let demoState : Common.DemoState;

  let orientationCheckoffs : Map.Map<Common.RoadieId, Phase23.OrientationCheckoff>;
  let attendance : Map.Map<Nat, Phase23.AttendanceRecord>;
  let shiftBoards : Map.Map<Text, Phase23.ShiftBoard>;
  let groupChangeNotices : Map.Map<Nat, Phase23.GroupChangeNotice>;
  let trainerNotes : Map.Map<Nat, Phase23.TrainerNote>;
  let leaderTalks : Map.Map<Common.LeaderTalkId, Phase23.LeaderTalk>;
  let finalSignOffs : Map.Map<Common.RoadieId, Phase23.FinalSignOff>;
  let alerts : Map.Map<Common.AlertId, Phase23.Alert>;
  let checkIns : Map.Map<Text, Phase23.CheckInRecord>;
  let absentAlerts : Map.Map<Common.AlertId, Phase23.AbsentAlert>;

  // Weekly check-in storage: one entry list per roadie id, newest week first.
  // One entry per week; a later check-in in the same week replaces that week's
  // entry. Initialized empty by the migration chain.
  let weeklyCheckIns : Map.Map<Common.RoadieId, [Phase23.WeeklyCheckIn]>;

  // Opening Questions state: the imported questions and the daily-email
  // setting. Questions are real records and never appear in demo data.
  let openingQuestions : Map.Map<OpeningQuestions.QuestionId, OpeningQuestions.OpeningQuestion>;
  let openingQuestionEmailSettings : { var value : OpeningQuestions.EmailSettings };
  let openingQuestionHistory : Map.Map<Nat, OpeningQuestions.QuestionHistoryEntry>;
  let openingQuestionFinishBy : { var value : OpeningQuestions.FinishBySettings };
  let openingQuestionNudges : Map.Map<Principal, OpeningQuestions.Nudge>;
  let openingQuestionDailyEmail : OpeningQuestions.DailyEmailState;

  // Crew events: pre-opening get-togethers for the whole crew, and one invite
  // per event and roadie. No events are built in.
  let crewEvents : Map.Map<Common.CrewEventId, CrewEvents.CrewEvent>;
  let eventInvites : Map.Map<Text, CrewEvents.EventInvite>;

  // Activity Log storage: one session per sign-in and one page visit per page
  // opened, plus their id counters. Only the Managing Partner may read them.
  let activitySessions : Map.Map<Activity.SessionId, Activity.ActivitySession>;
  let activityPageVisits : Map.Map<Activity.PageVisitId, Activity.ActivityPageVisit>;
  let activityCounters : {
    var nextActivitySessionId : Nat;
    var nextActivityPageVisitId : Nat;
  };

  let counters : {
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

  // --- Domain APIs ---
  include StoreApi(
    accessGrants,
    storeInfo,
    positions,
    buildToAdjustments,
    schedule,
    checklists,
    retention,
    uniformSettings,
    storeTemplates,
    roadies,
    attendance,
    signups,
    changeLog,
    counters,
    demoState,
  );
  include RoadieApi(accessGrants, roadies, crews, positions, schedule, checklists, orientationCheckoffs, checkIns, changeLog, counters, demoState, shiftBoards, groupChangeNotices, storeInfo, finalSignOffs, weeklyCheckIns);
  include SignupApi(accessGrants, signups, roadies, positions, schedule, storeInfo, changeLog, counters, demoState);
  include AccessApi(accessGrants, pendingUsers, accessControlState, demoState, changeLog, counters);
  include Phase23Api(
    accessGrants,
    roadies,
    positions,
    crews,
    schedule,
    checklists,
    orientationCheckoffs,
    attendance,
    shiftBoards,
    groupChangeNotices,
    trainerNotes,
    leaderTalks,
    finalSignOffs,
    alerts,
    checkIns,
    weeklyCheckIns,
    absentAlerts,
    storeInfo,
    changeLog,
    counters,
    demoState,
    openingQuestions,
    openingQuestionEmailSettings,
    openingQuestionNudges,
    crewEvents,
    eventInvites,
  );
  include CrewEventsApi(
    accessGrants,
    demoState,
    crewEvents,
    eventInvites,
    crews,
    roadies,
    storeInfo,
    changeLog,
    counters,
  );
  include ExportApi(accessGrants, roadies, positions, checklists, orientationCheckoffs, changeLog, counters, demoState, schedule);
  include GiftBagsApi(accessGrants, roadies, positions, demoState);
  include CoverageApi(accessGrants, demoState, roadies, positions);
  include KioskApi(accessGrants, kioskPin, demoState);

  // --- Activity Log ---
  include ActivityApi(accessGrants, activitySessions, activityPageVisits, activityCounters);

  // --- Demo mode ---
  include DemoApi(
    accessGrants,
    demoState,
    roadies,
    signups,
    crews,
    attendance,
    trainerNotes,
    orientationCheckoffs,
    checkIns,
    schedule,
    checklists,
    shiftBoards,
    groupChangeNotices,
    leaderTalks,
    finalSignOffs,
    positions,
    storeInfo,
    changeLog,
    counters,
    crewEvents,
    eventInvites,
  );

  // --- Idempotent runtime re-seed ---
  include SeedApi(
    accessGrants,
    demoState,
    storeInfo,
    positions,
    schedule,
    checklists,
    retention,
    uniformSettings,
    counters,
  );

  // --- Opening Questions ---
  include OpeningQuestionsApi(
    accessGrants,
    demoState,
    {
      questions = openingQuestions;
      emailSettings = openingQuestionEmailSettings;
      history = openingQuestionHistory;
      finishBy = openingQuestionFinishBy;
      nudges = openingQuestionNudges;
      dailyEmail = openingQuestionDailyEmail;
    },
    storeInfo,
    changeLog,
    counters,
    counters,
  );

  // --- Behavioral API documentation ---
  include ApiDocMixin();

  // --- Daily Opening Questions email timer ---
  // Re-armed after every run and on every upgrade (the actor body runs on each
  // install and upgrade), so the daily 7:00 AM store-time send keeps firing.
  // The next day's timer is armed BEFORE the send runs, so a send that traps or
  // fails can never stop the daily email. The run itself is idempotent per
  // store-local day, so a late or repeated fire sends nothing more to anyone
  // already emailed that day.
  func armDailyEmailTimer<system>() : () {
    let now = Time.now();
    let delayNs = Clock.nextDailyEmailTime(now, storeInfo.value.timeZone) - now;
    ignore Timer.setTimer<system>(
      #nanoseconds(delayNs.toNat()),
      func() : async () {
        // Arm the next day's timer first, so a trapping send cannot stop it.
  armDailyEmailTimer<system>();

  // --- Daily Activity Log retention timer ---
  // Drops activity entries older than 180 days. Re-armed after every run and on
  // every upgrade (the actor body runs on each install and upgrade), so the
  // prune keeps firing on a daily cadence.
  func armActivityRetentionTimer<system>() : () {
    ignore Timer.recurringTimer<system>(#hours(24), func() : async () {
      ActivityLib.pruneOld(activitySessions, activityPageVisits, Time.now());
    });
  };
  armActivityRetentionTimer<system>();

        await OpeningQuestionsLib.runDailyEmail(
          accessGrants,
          demoState,
          {
            questions = openingQuestions;
            emailSettings = openingQuestionEmailSettings;
            history = openingQuestionHistory;
            finishBy = openingQuestionFinishBy;
            nudges = openingQuestionNudges;
            dailyEmail = openingQuestionDailyEmail;
          },
          storeInfo,
          changeLog,
          counters,
          counters,
        );
      },
    );
  };
  armDailyEmailTimer<system>();

  // --- OQL exposure ---
  //
  // The entities below are read-only and scoped to the caller's REAL,
  // non-expired role from the app's access grants (never a demo role). Each is
  // .controllerOrScoped().ownedByWith(...) with a canSee rule that runs against
  // the real query subject. The row builders build every row without a role
  // check; the `owner` column is the row's identity (the roadie id for the
  // roadie entity, the caller for the rest), so a row the rule refuses never
  // reaches the caller. Kiosk, Integration, unregistered, expired and anonymous
  // callers get no rows. Rows are partitioned by the current demo mode exactly
  // like the existing queries.

  /// Render a size-curve entry list as a compact "size percent" text, so the
  /// uniform settings entity can expose the curve as a queryable column.
  func curveText(entries : [Store.SizeCurveEntry]) : Text {
    entries.map(func(e) = e.size # " " # e.percent.toText()).values().join(", ");
  };

  // The roadie id encoded in a roadie row's `owner` column, or null when the
  // column is not a roadie id.
  func roadieIdFromOwner(owner : OQL.Value) : ?Common.RoadieId {
    switch (owner) {
      case (#text(t)) { t.toNat() };
      case (_) { null };
    };
  };

  include Expose({
    entities = [
      // --- Read-only, real-role scoped entities for the AI assistant ---
      // Each row builder builds its rows WITHOUT a role check; the role check
      // runs in `ownedByWith` against the real query subject. Rows are
      // partitioned by the current demo mode exactly like the existing queries.
      Entity.manual<OqlTypes.RoadieRow>(
        "roadie",
        func () = roadies.values().filter(func(r) = r.isDemo == Auth.demoActive(demoState)).map(func(r) = OqlLib.roadieRow(finalSignOffs, schedule, r)),
        "RoadieRow",
        "id",
      )
        .sample({
          id = 0;
          owner = "";
          name = "";
          mainPositionId = 0;
          secondPositionId = 0;
          status = "hired";
          crewId = 0;
          orientationEventId = 0;
          ppClassEventId = 0;
          ppClassStart = 0;
          paperworkDone = false;
          paperworkStep = "";
          shirtSize = "";
          hatSize = "";
          availabilityHours = "";
          is18OrOlder = false;
          is21OrOlder = false;
          needsContact = false;
          finalOutcome = "";
          archived = false;
          isDemo = false;
          roadieNumber = 0;
          isHourly = true;
        })
        .payload("id", func r = r.id)
        .payload("owner", func r = r.owner)
        .payload("name", func r = r.name)
        .payload("mainPositionId", func r = r.mainPositionId)
        .payload("secondPositionId", func r = r.secondPositionId)
        .payload("status", func r = r.status)
        .payload("crewId", func r = r.crewId)
        .payload("orientationEventId", func r = r.orientationEventId)
        .payload("ppClassEventId", func r = r.ppClassEventId)
        .payload("ppClassStart", func r = r.ppClassStart)
        .payload("paperworkDone", func r = r.paperworkDone)
        .payload("paperworkStep", func r = r.paperworkStep)
        .payload("shirtSize", func r = r.shirtSize)
        .payload("hatSize", func r = r.hatSize)
        .payload("availabilityHours", func r = r.availabilityHours)
        .payload("is18OrOlder", func r = r.is18OrOlder)
        .payload("is21OrOlder", func r = r.is21OrOlder)
        .payload("needsContact", func r = r.needsContact)
        .payload("finalOutcome", func r = r.finalOutcome)
        .payload("archived", func r = r.archived)
        .payload("isDemo", func r = r.isDemo)
        .payload("roadieNumber", func r = r.roadieNumber)
        .payload("isHourly", func r = r.isHourly)
        .ownedByWith("owner", func (subject, owner) =
          switch (roadieIdFromOwner(owner)) {
            case (?id) {
              switch (roadies.get(id)) {
                case (?r) { OqlLib.canSeeRoadie(accessGrants, demoState, subject, r) };
                case null { false };
              };
            };
            case null { false };
          })
        .controllerOrScoped()
        .build(),
      Entity.manual<OqlTypes.PositionRow>(
        "position",
        func () = positions.values().map(func(p) = OqlLib.positionRow(roadies, Auth.demoActive(demoState), p)),
        "PositionRow",
        "id",
      )
        .sample({
          id = 0;
          owner = "";
          name = "";
          openingBuildTo = 0;
          afterOpeningBuildTo = 0;
          onHand = 0;
          weekdayLunchPar = 0;
          shiftsToCover = "";
        })
        .payload("id", func p = p.id)
        .payload("owner", func p = p.owner)
        .payload("name", func p = p.name)
        .payload("openingBuildTo", func p = p.openingBuildTo)
        .payload("afterOpeningBuildTo", func p = p.afterOpeningBuildTo)
        .payload("onHand", func p = p.onHand)
        .payload("weekdayLunchPar", func p = p.weekdayLunchPar)
        .payload("shiftsToCover", func p = p.shiftsToCover)
        .ownedByWith("owner", func (subject, _) = OqlLib.canSeeManager(accessGrants, demoState, subject))
        .controllerOrScoped()
        .build(),
      Entity.manual<OqlTypes.CoverageRow>(
        "coverage",
        func () = positions.values().map(func(p) = OqlLib.coverageRow(roadies, Auth.demoActive(demoState), p)),
        "CoverageRow",
        "positionId",
      )
        .sample({
          positionId = 0;
          owner = "";
          positionName = "";
          house = "foh";
          hasGrid = false;
          shiftsNeeded = 0;
          shiftCapacity = 0;
          shortShifts = 0;
          stillToHire = 0;
        })
        .payload("positionId", func c = c.positionId)
        .payload("owner", func c = c.owner)
        .payload("positionName", func c = c.positionName)
        .payload("house", func c = c.house)
        .payload("hasGrid", func c = c.hasGrid)
        .payload("shiftsNeeded", func c = c.shiftsNeeded)
        .payload("shiftCapacity", func c = c.shiftCapacity)
        .payload("shortShifts", func c = c.shortShifts)
        .payload("stillToHire", func c = c.stillToHire)
        .ownedByWith("owner", func (subject, _) = OqlLib.canSeeManager(accessGrants, demoState, subject))
        .controllerOrScoped()
        .build(),
      Entity.manual<OqlTypes.PendingSignupRow>(
        "pendingSignup",
        func () = signups.values().filter(func(s) = s.status == #pending and s.isDemo == Auth.demoActive(demoState)).map(func(s) = OqlLib.pendingSignupRow(schedule, s)),
        "PendingSignupRow",
        "id",
      )
        .sample({
          id = 0;
          owner = "";
          name = "";
          positionAppliedFor = "";
          submittedAt = 0;
          ppClassEventId = 0;
          ppClassStart = 0;
          availabilityHours = "";
          is18OrOlder = false;
          is21OrOlder = false;
          isDemo = false;
        })
        .payload("id", func s = s.id)
        .payload("owner", func s = s.owner)
        .payload("name", func s = s.name)
        .payload("positionAppliedFor", func s = s.positionAppliedFor)
        .payload("submittedAt", func s = s.submittedAt)
        .payload("ppClassEventId", func s = s.ppClassEventId)
        .payload("ppClassStart", func s = s.ppClassStart)
        .payload("availabilityHours", func s = s.availabilityHours)
        .payload("is18OrOlder", func s = s.is18OrOlder)
        .payload("is21OrOlder", func s = s.is21OrOlder)
        .payload("isDemo", func s = s.isDemo)
        .ownedByWith("owner", func (subject, _) = OqlLib.canSeeSignups(accessGrants, demoState, subject))
        .controllerOrScoped()
        .build(),
      Entity.manual<OqlTypes.OrientationSessionRow>(
        "orientationSession",
        func () = schedule.values().filter(func(e) = e.kind == #orientation).map(func(e) = OqlLib.orientationSessionRow(e)),
        "OrientationSessionRow",
        "id",
      )
        .sample({
          id = 0;
          owner = "";
          name = "";
          start = 0;
        })
        .payload("id", func e = e.id)
        .payload("owner", func e = e.owner)
        .payload("name", func e = e.name)
        .payload("start", func e = e.start)
        .ownedByWith("owner", func (subject, _) = OqlLib.canSeeOrientation(accessGrants, demoState, subject))
        .controllerOrScoped()
        .build(),
      Entity.manual<OqlTypes.PpClassRow>(
        "ppClass",
        func () = schedule.values().filter(func(e) = e.kind == #ppClass).map(func(e) = OqlLib.ppClassRow(roadies, signups, Auth.demoActive(demoState), storeInfo.value.ppClassSize, e)),
        "PpClassRow",
        "id",
      )
        .sample({
          id = 0;
          owner = "";
          name = "";
          start = 0;
          end = 0;
          seatsTaken = 0;
          seatsLeft = 0;
        })
        .payload("id", func e = e.id)
        .payload("owner", func e = e.owner)
        .payload("name", func e = e.name)
        .payload("start", func e = e.start)
        .payload("end", func e = e.end)
        .payload("seatsTaken", func e = e.seatsTaken)
        .payload("seatsLeft", func e = e.seatsLeft)
        .ownedByWith("owner", func (subject, _) = OqlLib.canSeeOrientation(accessGrants, demoState, subject))
        .controllerOrScoped()
        .build(),
      Entity.manual<OqlTypes.AttendanceRow>(
        "attendance",
        func () = attendance.entries().filter(func((_, a)) = a.isDemo == Auth.demoActive(demoState)).map(func((id, a)) = OqlLib.attendanceRow(id, a)),
        "AttendanceRow",
        "id",
      )
        .sample({
          id = 0;
          owner = "";
          roadieId = 0;
          eventId = 0;
          present = false;
          isDemo = false;
        })
        .payload("id", func a = a.id)
        .payload("owner", func a = a.owner)
        .payload("roadieId", func a = a.roadieId)
        .payload("eventId", func a = a.eventId)
        .payload("present", func a = a.present)
        .payload("isDemo", func a = a.isDemo)
        .ownedByWith("owner", func (subject, _) = OqlLib.canSeeAttendance(accessGrants, demoState, subject))
        .controllerOrScoped()
        .build(),
      Entity.manual<OqlTypes.OpeningQuestionRow>(
        "openingQuestion",
        func () = openingQuestions.values().map(func(q) = OqlLib.openingQuestionRow(accessGrants, q)),
        "OpeningQuestionRow",
        "id",
      )
        .sample({
          id = 0;
          owner = "";
          sectionTitle = "";
          area = "kitchen";
          question = "";
          answer = "";
          final = false;
          readyForFinal = false;
          approvalCount = 0;
          openSuggestionCount = 0;
          incorporatedCount = 0;
          notAdoptedCount = 0;
          pendingReviewCount = 0;
          unreviewedReminderCount = 0;
        })
        .payload("id", func q = q.id)
        .payload("owner", func q = q.owner)
        .payload("sectionTitle", func q = q.sectionTitle)
        .payload("area", func q = q.area)
        .payload("question", func q = q.question)
        .payload("answer", func q = q.answer)
        .payload("final", func q = q.final)
        .payload("readyForFinal", func q = q.readyForFinal)
        .payload("approvalCount", func q = q.approvalCount)
        .payload("openSuggestionCount", func q = q.openSuggestionCount)
        .payload("incorporatedCount", func q = q.incorporatedCount)
        .payload("notAdoptedCount", func q = q.notAdoptedCount)
        .payload("pendingReviewCount", func q = q.pendingReviewCount)
        .payload("unreviewedReminderCount", func q = q.unreviewedReminderCount)
        .ownedByWith("owner", func (subject, _) = OqlLib.canSeeOpeningQuestions(accessGrants, demoState, subject))
        .controllerOrScoped()
        .build(),
      Entity.manual<OqlTypes.CrewEventRow>(
        "crewEvent",
        func () = crewEvents.values().filter(func(e) = e.isDemo == Auth.demoActive(demoState)).map(func(e) = OqlLib.crewEventRow(e)),
        "CrewEventRow",
        "id",
      )
        .sample({
          id = 0;
          owner = "";
          name = "";
          start = 0;
          place = "";
          cancelled = false;
          isDemo = false;
        })
        .payload("id", func e = e.id)
        .payload("owner", func e = e.owner)
        .payload("name", func e = e.name)
        .payload("start", func e = e.start)
        .payload("place", func e = e.place)
        .payload("cancelled", func e = e.cancelled)
        .payload("isDemo", func e = e.isDemo)
        .ownedByWith("owner", func (subject, _) = OqlLib.canSeeCrewEvent(accessGrants, demoState, crews, roadies, subject))
        .controllerOrScoped()
        .build(),
      Entity.manual<OqlTypes.EventAnswerRow>(
        "eventAnswer",
        func () = eventInvites.entries().filter(func((_, inv)) = inv.isDemo == Auth.demoActive(demoState)).filterMap(func((key, inv)) = OqlLib.eventAnswerRow(roadies, key, inv)),
        "EventAnswerRow",
        "key",
      )
        .sample({
          key = "";
          owner = "";
          eventId = 0;
          roadieId = 0;
          answer = "noAnswer";
          attendance = "notMarked";
          isDemo = false;
        })
        .payload("key", func a = a.key)
        .payload("owner", func a = a.owner)
        .payload("eventId", func a = a.eventId)
        .payload("roadieId", func a = a.roadieId)
        .payload("answer", func a = a.answer)
        .payload("attendance", func a = a.attendance)
        .payload("isDemo", func a = a.isDemo)
        .ownedByWith("owner", func (subject, owner) =
          switch (roadieIdFromOwner(owner)) {
            case (?id) {
              switch (roadies.get(id)) {
                case (?r) { OqlLib.canSeeEventAnswer(accessGrants, demoState, crews, subject, r) };
                case null { false };
              };
            };
            case null { false };
          })
        .controllerOrScoped()
        .build(),
      Entity.manual<OqlTypes.TrainerNoteRow>(
        "trainerNote",
        func () = trainerNotes.values().filter(func(n) = n.isDemo == Auth.demoActive(demoState)).filterMap(func(n) = OqlLib.trainerNoteRow(accessGrants, roadies, n)),
        "TrainerNoteRow",
        "id",
      )
        .sample({
          id = 0;
          owner = "";
          roadieId = 0;
          authorName = "";
          didWell = "";
          workOn = "";
          createdAt = 0;
          isDemo = false;
        })
        .payload("id", func n = n.id)
        .payload("owner", func n = n.owner)
        .payload("roadieId", func n = n.roadieId)
        .payload("authorName", func n = n.authorName)
        .payload("didWell", func n = n.didWell)
        .payload("workOn", func n = n.workOn)
        .payload("createdAt", func n = n.createdAt)
        .payload("isDemo", func n = n.isDemo)
        .ownedByWith("owner", func (subject, owner) =
          switch (roadieIdFromOwner(owner)) {
            case (?id) {
              switch (roadies.get(id)) {
                case (?r) { OqlLib.canSeeRoadie(accessGrants, demoState, subject, r) };
                case null { false };
              };
            };
            case null { false };
          })
        .controllerOrScoped()
        .build(),
      Entity.manual<OqlTypes.AlertRow>(
        "alert",
        func () = alerts.values().map(func(a) = OqlLib.alertRow(a)),
        "AlertRow",
        "id",
      )
        .sample({
          id = 0;
          owner = "";
          kind = "alert";
          roadieId = 0;
          createdAt = 0;
          acknowledged = false;
        })
        .payload("id", func a = a.id)
        .payload("owner", func a = a.owner)
        .payload("kind", func a = a.kind)
        .payload("roadieId", func a = a.roadieId)
        .payload("createdAt", func a = a.createdAt)
        .payload("acknowledged", func a = a.acknowledged)
        .ownedByWith("owner", func (subject, _) = OqlLib.canSeeAttendance(accessGrants, demoState, subject))
        .controllerOrScoped()
        .build(),
      // The caller's own access row: principal, real role, registered/approved
      // state and access end date. One row per access grant, so each caller
      // sees only their own row through the scoped owner rule.
      Entity.manual<OqlTypes.MyAccessRow>(
        "myAccess",
        func () = accessGrants.entries().map(func((principal, _)) = OqlLib.myAccessRow(accessGrants, principal)),
        "MyAccessRow",
        "principal",
      )
        .sample({
          principal = Principal.fromText("aaaaa-aa");
          owner = "";
          role = "admin";
          registered = true;
          approved = true;
          accessEndsAt = ?0;
        })
        .payload("principal", func r = r.principal)
        .payload("owner", func r = r.owner)
        .payload("role", func r = r.role)
        .payload("registered", func r = r.registered)
        .payload("approved", func r = r.approved)
        .payload("accessEndsAt", func r = r.accessEndsAt)
        .ownedByWith("owner", func (subject, owner) = owner == #text(subject.toText()))
        .scopedPerUser()
        .build(),
      // Activity sessions: readable only by the Managing Partner (real,
      // non-expired role). The owner column is the session id as text.
      Entity.manual<OqlTypes.ActivitySessionRow>(
        "activitySession",
        func () = activitySessions.values().map(func(s) = OqlLib.activitySessionRow(s)),
        "ActivitySessionRow",
        "id",
      )
        .sample({
          id = 0;
          owner = "";
          displayName = "";
          role = "admin";
          signedInAt = 0;
          signedOutAt = ?0;
          totalDurationNs = 0;
          pageCount = 0;
        })
        .payload("id", func s = s.id)
        .payload("owner", func s = s.owner)
        .payload("displayName", func s = s.displayName)
        .payload("role", func s = s.role)
        .payload("signedInAt", func s = s.signedInAt)
        .payload("signedOutAt", func s = s.signedOutAt)
        .payload("totalDurationNs", func s = s.totalDurationNs)
        .payload("pageCount", func s = s.pageCount)
        .ownedByWith("owner", func (subject, _) = ActivityLib.canReadActivityLog(accessGrants, subject))
        .controllerOrScoped()
        .build(),
    ];
  });
};
