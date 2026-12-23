import Char "mo:core/Char";
import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Runtime "mo:core/Runtime";
import Text "mo:core/Text";
import Common "../types/common";
import Signup "../types/signup";
import Roadie "../types/roadie";
import Store "../types/store";
import Access "../types/access";
import Auth "auth";
import Age "age";
import Clock "clock";
import ChangeLog "changelog";
import StoreLib "store";

module {
  public type Counters = {
    var nextSignupId : Nat;
    var nextRoadieId : Nat;
    var nextChangeLogId : Nat;
    var nextRoadieNumber : Nat;
  };

  /// Maximum accepted length of a free-text sign-up field.
  let maxTextLength : Nat = 200;
  /// Maximum accepted length of a phone/email field.
  let maxContactLength : Nat = 320;

  /// Submit a new sign-up from the kiosk. Callable by Kiosk, Store Manager or
  /// Admin; every text field is length-capped. A sign-up submitted while demo
  /// mode is on is saved as a demo sign-up. `photoOriginal` is the optional
  /// shrunk uncropped original; when absent the photo is stored as both the
  /// photo and the original, exactly as before.
  public func submitSignup(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    signups : Map.Map<Common.SignupId, Signup.SignupSubmission>,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    schedule : Map.Map<Common.EventId, Store.ScheduleEvent>,
    counters : Counters,
    storeInfo : Store.StoreInfo,
    caller : Principal,
    profile : Roadie.RoadieProfile,
    photo : ?Common.PhotoRef,
    photoOriginal : ?Common.PhotoRef,
    thumbnail : ?Common.PhotoRef,
    signature : ?Common.SignatureRef,
    contactSet : Roadie.ContactSet,
    ppClassEventId : ?Common.EventId,
    isHourly : Bool,
  ) : Common.SignupId {
    Auth.requirePositionOptionReader(accessGrants, demoState, caller);
    let demo = Auth.demoActive(demoState);
    let now = Clock.effectiveNow(demoState, storeInfo);
    // A picked P&P class must be an upcoming #ppClass event with a free seat.
    let pickedPpClass = switch (ppClassEventId) {
      case (?eid) {
        let event = schedule.get(eid) ?? Runtime.trap("P&P class not found");
        if (event.kind != #ppClass) { Runtime.trap("Not a P&P class") };
        if (event.start <= now) { Runtime.trap("That P&P class has already started") };
        let taken = StoreLib.ppClassSeatsTaken(roadies, signups, demo, eid);
        if (taken >= storeInfo.ppClassSize) { Runtime.trap("That P&P class is full") };
        ?eid;
      };
      case null { null };
    };
    let id = counters.nextSignupId;
    counters.nextSignupId := id + 1;
    // The original falls back to the photo when none was supplied, so a
    // camera-only submission stores the photo as both, exactly as before.
    let original = switch (photoOriginal) {
      case (?o) { ?o };
      case null { photo };
    };
    signups.add(id, {
      id;
      submittedAt = now;
      profile = capProfile(profile);
      photo;
      photoOriginal = original;
      thumbnail;
      demoPhotoUrl = null;
      signature;
      contactSet = capContactSet(contactSet);
      status = #pending;
      ppClassEventId = pickedPpClass;
      isDemo = demo;
      isHourly;
      photoMissing = false;
    });
    id;
  };

  /// Mark a pending sign-up "photo missing" after the kiosk's photo attach
  /// failed after retrying (Kiosk, Store Manager or Admin only). Refuses an
  /// unknown or other-partition sign-up id. Logged.
  public func markSignupPhotoMissing(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    signups : Map.Map<Common.SignupId, Signup.SignupSubmission>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.SignupId,
  ) : () {
    Auth.requirePositionOptionReader(accessGrants, demoState, caller);
    let submission = requireVisibleSignup(signups, demoState, id);
    switch (submission.status) {
      case (#pending) {};
      case (_) { Runtime.trap("This sign-up is no longer pending") };
    };
    signups.add(id, { submission with photoMissing = true });
    logWrite(changeLog, counters, demoState, caller, "markSignupPhotoMissing", null, false, "Marked sign-up " # id.toText() # " photo missing");
  };

  /// Attach the cropped photo to an already-submitted sign-up (Kiosk, Store
  /// Manager or Admin only). Accepts only the photo bytes, so no single message
  /// carries every image. Refuses an unknown or other-partition sign-up id.
  /// Logged.
  public func attachSignupPhoto(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    signups : Map.Map<Common.SignupId, Signup.SignupSubmission>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.SignupId,
    photo : Common.PhotoRef,
  ) : () {
    Auth.requirePositionOptionReader(accessGrants, demoState, caller);
    let submission = requireVisibleSignup(signups, demoState, id);
    signups.add(id, { submission with photo = ?photo; photoMissing = false });
    logWrite(changeLog, counters, demoState, caller, "attachSignupPhoto", null, false, "Attached photo to sign-up " # id.toText());
  };

  /// Attach the full-size original photo to an already-submitted sign-up
  /// (Kiosk, Store Manager or Admin only). Accepts only the original bytes.
  /// Refuses an unknown or other-partition sign-up id. Logged.
  public func attachSignupOriginal(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    signups : Map.Map<Common.SignupId, Signup.SignupSubmission>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.SignupId,
    photoOriginal : Common.PhotoRef,
  ) : () {
    Auth.requirePositionOptionReader(accessGrants, demoState, caller);
    let submission = requireVisibleSignup(signups, demoState, id);
    signups.add(id, { submission with photoOriginal = ?photoOriginal; photoMissing = false });
    logWrite(changeLog, counters, demoState, caller, "attachSignupOriginal", null, false, "Attached original photo to sign-up " # id.toText());
  };

  /// Attach the thumbnail to an already-submitted sign-up (Kiosk, Store Manager
  /// or Admin only). Accepts only the thumbnail bytes. Refuses an unknown or
  /// other-partition sign-up id. Logged.
  public func attachSignupThumbnail(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    signups : Map.Map<Common.SignupId, Signup.SignupSubmission>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.SignupId,
    thumbnail : Common.PhotoRef,
  ) : () {
    Auth.requirePositionOptionReader(accessGrants, demoState, caller);
    let submission = requireVisibleSignup(signups, demoState, id);
    signups.add(id, { submission with thumbnail = ?thumbnail; photoMissing = false });
    logWrite(changeLog, counters, demoState, caller, "attachSignupThumbnail", null, false, "Attached thumbnail to sign-up " # id.toText());
  };

  /// Edit a pending sign-up's answers (Managing Partner only). Works only while
  /// the sign-up is still pending; merges only the fields the caller changed
  /// into the latest saved data, keeping the photo and the roadie's signature.
  /// An optional replacement photo is accepted (the previous photo is kept as
  /// the original when none was stored yet). Refuses a blank first or last name
  /// or position hired for. Logged.
  public func updatePendingSignup(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    signups : Map.Map<Common.SignupId, Signup.SignupSubmission>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.SignupId,
    profile : Roadie.RoadieProfile,
    contactSet : Roadie.ContactSet,
    photo : ?Common.PhotoRef,
    thumbnail : ?Common.PhotoRef,
  ) : () {
    if (not Auth.isRealAdmin(accessGrants, caller)) {
      Runtime.trap("Access denied: Managing Partner or Admin role required");
    };
    let submission = requireVisibleSignup(signups, demoState, id);
    switch (submission.status) {
      case (#pending) {};
      case (_) { Runtime.trap("This sign-up is no longer pending") };
    };
    requireProfileRequired(profile);
    let mergedProfile = mergeProfile(submission.profile, capProfile(profile));
    let mergedContactSet = mergeContactSet(submission.contactSet, capContactSet(contactSet));
    // A replacement photo keeps the previous photo as the original when none
    // was stored yet, and clears the photo-missing mark.
    let (newPhoto, newOriginal, newThumbnail, photoMissing) = switch (photo) {
      case (?p) {
        let original = switch (submission.photoOriginal) {
          case (?o) { ?o };
          case null { submission.photo };
        };
        (?p, original, thumbnail, false);
      };
      case null { (submission.photo, submission.photoOriginal, thumbnail, submission.photoMissing) };
    };
    signups.add(id, {
      submission with
      profile = mergedProfile;
      contactSet = mergedContactSet;
      photo = newPhoto;
      photoOriginal = newOriginal;
      thumbnail = newThumbnail;
      photoMissing;
    });
    logWrite(changeLog, counters, demoState, caller, "updatePendingSignup", null, true, "Edited sign-up " # id.toText());
  };

  /// Internal: merge only the fields the caller changed into the latest saved
  /// profile. A field is treated as changed when the incoming value differs
  /// from the current one; an unchanged field keeps the stored value.
  func mergeProfile(current : Roadie.RoadieProfile, incoming : Roadie.RoadieProfile) : Roadie.RoadieProfile {
    {
      name = incoming.name;
      preferredName = pickOpt(current.preferredName, incoming.preferredName);
      hometown = pickOpt(current.hometown, incoming.hometown);
      hobbies = pickOpt(current.hobbies, incoming.hobbies);
      favoriteMovie = pickOpt(current.favoriteMovie, incoming.favoriteMovie);
      favoriteSnack = pickOpt(current.favoriteSnack, incoming.favoriteSnack);
      favoriteTeam = pickOpt(current.favoriteTeam, incoming.favoriteTeam);
      favoriteDrink = pickOpt(current.favoriteDrink, incoming.favoriteDrink);
      favoriteColor = pickOpt(current.favoriteColor, incoming.favoriteColor);
      funFact = pickOpt(current.funFact, incoming.funFact);
      goalHere = pickOpt(current.goalHere, incoming.goalHere);
      positionAppliedFor = pickOpt(current.positionAppliedFor, incoming.positionAppliedFor);
      shirtSize = pickOpt(current.shirtSize, incoming.shirtSize);
      hatSize = pickOpt(current.hatSize, incoming.hatSize);
      shiftsWantedPerWeek = pickOpt(current.shiftsWantedPerWeek, incoming.shiftsWantedPerWeek);
      weekdayLunch = pickOpt(current.weekdayLunch, incoming.weekdayLunch);
    };
  };

  /// Internal: the incoming optional value when it differs from the current
  /// one, otherwise the current value.
  func pickOpt<T>(current : ?T, incoming : ?T) : ?T {
    switch (incoming) {
      case null { current };
      case (?v) { ?v };
    };
  };

  /// Internal: refuse a blank first name, last name or position hired for.
  func requireProfileRequired(profile : Roadie.RoadieProfile) {
    let trimmed = profile.name.trim(#predicate(func(c : Char) : Bool { c.isWhitespace() }));
    let parts = trimmed.split(#char ' ').toArray().filter(func(p) = p.size() > 0);
    if (parts.size() < 2) {
      Runtime.trap("First and last name are required");
    };
    switch (profile.positionAppliedFor) {
      case (?p) {
        if (p.trim(#predicate(func(c : Char) : Bool { c.isWhitespace() })).size() == 0) {
          Runtime.trap("Position hired for is required");
        };
      };
      case null { Runtime.trap("Position hired for is required") };
    };
  };

  /// Internal: merge only the fields the caller changed into the latest saved
  /// contact set. Signatures and the re-sign flag are preserved.
  func mergeContactSet(current : Roadie.ContactSet, incoming : Roadie.ContactSet) : Roadie.ContactSet {
    {
      current with
      email = incoming.email;
      is18OrOlder = incoming.is18OrOlder;
      is21OrOlder = incoming.is21OrOlder;
      availability = incoming.availability;
      availabilityHours = incoming.availabilityHours;
    };
  };

  /// List pending sign-up submissions (Admin/Store Manager only). Photo,
  /// original and thumbnail bytes and the contact-set signatures are never
  /// returned; fetch a photo with `getSignupPhoto`, a thumbnail with
  /// `getSignupThumbnail` and the full record with `getSignup`. Demo sign-ups
  /// are visible only while demo mode is on.
  public func listPendingSignups(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    signups : Map.Map<Common.SignupId, Signup.SignupSubmission>,
    caller : Principal,
  ) : [Signup.SignupSubmission] {
    Auth.requireSignupApproverReader(accessGrants, demoState, caller);
    let demo = Auth.demoActive(demoState);
    signups.values()
      .filter(func(s) = s.isDemo == demo and s.status == #pending)
      .map(func(s) { redact(s) })
      .toArray();
  };

  /// Internal: strip the heavy bytes from a submission for the list query,
  /// keeping every other field exactly as stored.
  func redact(s : Signup.SignupSubmission) : Signup.SignupSubmission {
    {
      s with
      photo = null;
      photoOriginal = null;
      thumbnail = null;
      contactSet = {
        s.contactSet with
        availabilitySignature = null;
        managerSignature = null;
      };
    };
  };

  /// Read one submission (Admin/Store Manager only).
  public func getSignup(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    signups : Map.Map<Common.SignupId, Signup.SignupSubmission>,
    caller : Principal,
    id : Common.SignupId,
  ) : ?Signup.SignupSubmission {
    Auth.requireSignupApproverReader(accessGrants, demoState, caller);
    switch (signups.get(id)) {
      case (?s) { if (s.isDemo == Auth.demoActive(demoState)) { ?s } else { null } };
      case null { null };
    };
  };

  /// Read a pending submission's photo bytes by id (Admin/Store Manager only).
  /// Returns null when the submission has no photo.
  public func getSignupPhoto(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    signups : Map.Map<Common.SignupId, Signup.SignupSubmission>,
    caller : Principal,
    id : Common.SignupId,
  ) : ?Common.PhotoRef {
    Auth.requireSignupApproverReader(accessGrants, demoState, caller);
    switch (signups.get(id)) {
      case (?s) { if (s.isDemo == Auth.demoActive(demoState)) { s.photo } else { null } };
      case null { null };
    };
  };

  /// Read a pending submission's thumbnail bytes by id (Admin/Store Manager
  /// only). Same access rule as `getSignupPhoto`. Returns null when the
  /// submission has no thumbnail.
  public func getSignupThumbnail(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    signups : Map.Map<Common.SignupId, Signup.SignupSubmission>,
    caller : Principal,
    id : Common.SignupId,
  ) : ?Common.PhotoRef {
    Auth.requireSignupApproverReader(accessGrants, demoState, caller);
    switch (signups.get(id)) {
      case (?s) { if (s.isDemo == Auth.demoActive(demoState)) { s.thumbnail } else { null } };
      case null { null };
    };
  };

  /// Set a pending submission's thumbnail (Managing Partner or Admin only),
  /// made from the submission's current cropped photo. Logged.
  public func setSignupThumbnail(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    signups : Map.Map<Common.SignupId, Signup.SignupSubmission>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.SignupId,
    thumbnail : Common.PhotoRef,
  ) : () {
    if (not Auth.isRealAdmin(accessGrants, caller)) {
      Runtime.trap("Access denied: Managing Partner or Admin role required");
    };
    let submission = requireVisibleSignup(signups, demoState, id);
    signups.add(id, { submission with thumbnail = ?thumbnail; photoMissing = false });
    logWrite(changeLog, counters, demoState, caller, "setSignupThumbnail", null, false, "Set thumbnail on sign-up " # id.toText());
  };

  /// Find duplicate cards matching a submission's phone or email (Admin/Store
  /// Manager only). Only roadies in the active demo/real partition are
  /// considered.
  public func findDuplicates(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    signups : Map.Map<Common.SignupId, Signup.SignupSubmission>,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    positions : Map.Map<Common.PositionId, Store.Position>,
    caller : Principal,
    id : Common.SignupId,
  ) : [Signup.DuplicateMatch] {
    Auth.requireSignupApproverReader(accessGrants, demoState, caller);
    let submission = requireVisibleSignup(signups, demoState, id);
    let demo = Auth.demoActive(demoState);
    let email = normalizeContact(submission.contactSet.email);
    roadies.values()
      .filter(func(r) {
        if (r.isDemo != demo) { return false };
        switch (r.contactSet) {
          case (?cs) {
            email.size() > 0 and normalizeContact(cs.email) == email;
          };
          case null { false };
        };
      })
      .map(func(r) {
        let cs = switch (r.contactSet) { case (?c) { c }; case null { submission.contactSet } };
        let emailMatch = email.size() > 0 and normalizeContact(cs.email) == email;
        let matchedOn = if (emailMatch) { "email" } else { "email" };        let mainPositionName = switch (positions.get(r.mainPositionId)) {
          case (?p) { p.name };
          case null { "" };
        };
        {
          roadieId = r.id;
          name = displayName(r.profile);
          mainPositionName;
          matchedOn;
          archived = r.status == #archived;
          demoPhotoUrl = r.demoPhotoUrl;
        };
      })
      .toArray();
  };

  /// Approve a submission, creating the roadie card and raising on-hand
  /// (Admin/Store Manager only). Blocks when the roadie's real age in store
  /// time is below the minimum age of the main or second position. The
  /// manager's drawn approval signature is stored separately in the contact
  /// set; the roadie's own availability signature is preserved.
  public func approveSignup(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    signups : Map.Map<Common.SignupId, Signup.SignupSubmission>,
    roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
    positions : Map.Map<Common.PositionId, Store.Position>,
    schedule : Map.Map<Common.EventId, Store.ScheduleEvent>,
    storeInfo : { var value : Store.StoreInfo },
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.SignupId,
    decision : Signup.ApprovalDecision,
    signature : Common.SignatureRef,
  ) : Common.RoadieId {
    Auth.requireSignupApprover(accessGrants, demoState, caller);
    let submission = requireVisibleSignup(signups, demoState, id);
    switch (submission.status) {
      case (#pending) {};
      case (_) { Runtime.trap("This sign-up is no longer pending") };
    };
    let demo = Auth.demoActive(demoState);
    let now = Clock.effectiveNow(demoState, storeInfo.value);
    let main = positions.get(decision.mainPositionId) ?? Runtime.trap("Position not found");
    let second = switch (decision.secondPositionId) {
      case (?sid) { ?(positions.get(sid) ?? Runtime.trap("Second position not found")) };
      case null { null };
    };
    // Age gate: the applicant must meet the minimum age of every assigned
    // position, from the two stored age answers.
    if (not Age.meetsMinimumAgeAnswers(submission.contactSet.is18OrOlder, submission.contactSet.is21OrOlder, main.minimumAge)) {
      Runtime.trap("Roadie is below the minimum age for this position");
    };
    switch (second) {
      case (?p) {
        if (not Age.meetsMinimumAgeAnswers(submission.contactSet.is18OrOlder, submission.contactSet.is21OrOlder, p.minimumAge)) {
          Runtime.trap("Roadie is below the minimum age for the second position");
        };
      };
      case null {};
    };
    // The manager's drawn approval signature is stored separately; the roadie's
    // own availability signature is preserved.
    let contactSet : Roadie.ContactSet = {
      submission.contactSet with
      managerSignature = ?signature;
      managerSignedAt = ?now;
      managerSignedBy = ?caller;
    };
    // The P&P class: the manager's override when given, otherwise the kiosk pick.
    let ppClassEventId = switch (decision.ppClassEventId) {
      case (?eid) { ?eid };
      case null { submission.ppClassEventId };
    };
    // Whether the hire is hourly: the manager's choice when given, otherwise the
    // applicant's kiosk answer.
    let isHourly = switch (decision.isHourly) {
      case (?h) { h };
      case null { submission.isHourly };
    };
    let roadieId = counters.nextRoadieId;
    counters.nextRoadieId := roadieId + 1;
    // Only an hourly, non-demo hire is issued a roadie number.
    let roadieNumber : ?Nat = if (isHourly and not demo) {
      let n = counters.nextRoadieNumber;
      counters.nextRoadieNumber := n + 1;
      ?n;
    } else {
      null;
    };
    let isMinor = Age.isMinorFromAnswers(submission.contactSet.is18OrOlder);
    let birthdayMonthDay = null;
    roadies.add(roadieId, {
      id = roadieId;
      profile = submission.profile;
      photo = submission.photo;
      photoOriginal = submission.photoOriginal;
      thumbnail = submission.thumbnail;
      demoPhotoUrl = submission.demoPhotoUrl;
      mainPositionId = decision.mainPositionId;
      secondPositionId = decision.secondPositionId;
      crossTrainedPositionId = null;
      crewId = decision.crewId;
      orientationEventId = decision.orientationEventId;
      ppClassEventId;
      startDate = decision.startDate;
      status = #hired;
      corporateEmployeeId = null;
      contactSet = ?contactSet;
      isMinor;
      birthdayMonthDay;
      needsContact = { active = false; reason = null; setBy = null; setAt = null };
      archivedReason = null;
      archivedAt = null;
      hiredAt = now;
      hireDate = ?submission.submittedAt;
      signedBy = ?caller;
      rosterState = #pending;
      isDemo = demo;
      stage = null;
      paperworkStep = null;
      checkIns = [];
      roadieNumber;
      isHourly;
    });
    signups.add(id, { submission with status = #approved(roadieId) });
    logWrite(changeLog, counters, demoState, caller, "approveSignup", ?roadieId, true, "Approved sign-up " # id.toText());
    roadieId;
  };

  /// Reject a pending submission (Admin/Store Manager only).
  public func rejectSignup(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    signups : Map.Map<Common.SignupId, Signup.SignupSubmission>,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    caller : Principal,
    id : Common.SignupId,
  ) : () {
    Auth.requireSignupApprover(accessGrants, demoState, caller);
    let submission = requireVisibleSignup(signups, demoState, id);
    switch (submission.status) {
      case (#pending) {};
      case (_) { Runtime.trap("This sign-up is no longer pending") };
    };
    signups.add(id, { submission with status = #rejected });
    logWrite(changeLog, counters, demoState, caller, "rejectSignup", null, false, "Rejected sign-up " # id.toText());
  };

  /// Internal: fetch a submission that belongs to the active demo/real
  /// partition, or trap.
  func requireVisibleSignup(
    signups : Map.Map<Common.SignupId, Signup.SignupSubmission>,
    demoState : Common.DemoState,
    id : Common.SignupId,
  ) : Signup.SignupSubmission {
    let submission = signups.get(id) ?? Runtime.trap("Sign-up not found");
    if (submission.isDemo != Auth.demoActive(demoState)) {
      Runtime.trap("Sign-up not found");
    };
    submission;
  };

  /// Internal: normalize a phone or email for duplicate matching: trimmed and
  /// lower-cased, with phone punctuation removed.
  func normalizeContact(text : Text) : Text {
    let lowered = text.trim(#predicate(func(c : Char) : Bool { c.isWhitespace() })).toLower();
    lowered.toArray()
      .filter(func(c) = not (c == ' ' or c == '-' or c == '(' or c == ')' or c == '.'))
      .toText();
  };

  /// Internal: a roadie's display name: the preferred name (or first name) plus
  /// the last word of the full name.
  func displayName(profile : Roadie.RoadieProfile) : Text {
    let parts = profile.name.trim(#predicate(func(c : Char) : Bool { c.isWhitespace() }))
      .split(#char ' ')
      .toArray()
      .filter(func(p) = p.size() > 0);
    let last = if (parts.size() == 0) { "" } else { parts[parts.size() - 1] };
    let first = switch (profile.preferredName) {
      case (?pn) {
        let t = pn.trim(#predicate(func(c : Char) : Bool { c.isWhitespace() }));
        if (t.size() > 0) { t } else { if (parts.size() == 0) { "" } else { parts[0] } };
      };
      case null { if (parts.size() == 0) { "" } else { parts[0] } };
    };
    if (first.size() == 0) { last } else if (last.size() == 0 or last == first) { first } else { first # " " # last };
  };

  /// Internal: write a change-log entry into the active partition.
  func logWrite(
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    demoState : Common.DemoState,
    by : Principal,
    action : Text,
    subjectRoadieId : ?Common.RoadieId,
    touchesContactSet : Bool,
    detail : Text,
  ) : () {
    if (Auth.demoActive(demoState)) {
      ignore ChangeLog.recordDemo(changeLog, counters, by, action, subjectRoadieId, touchesContactSet, detail);
    } else {
      ignore ChangeLog.record(changeLog, counters, by, action, subjectRoadieId, touchesContactSet, detail);
    };
  };

  /// Internal: cap every free-text field of a profile.
  func capProfile(profile : Roadie.RoadieProfile) : Roadie.RoadieProfile {
    {
      profile with
      name = cap(profile.name, maxTextLength);
      preferredName = capOpt(profile.preferredName, maxTextLength);
      hometown = capOpt(profile.hometown, maxTextLength);
      hobbies = capOpt(profile.hobbies, maxTextLength);
      favoriteMovie = capOpt(profile.favoriteMovie, maxTextLength);
      favoriteSnack = capOpt(profile.favoriteSnack, maxTextLength);
      favoriteTeam = capOpt(profile.favoriteTeam, maxTextLength);
      favoriteDrink = capOpt(profile.favoriteDrink, maxTextLength);
      favoriteColor = capOpt(profile.favoriteColor, maxTextLength);
      funFact = capOpt(profile.funFact, maxTextLength);
      goalHere = capOpt(profile.goalHere, maxTextLength);
      positionAppliedFor = capOpt(profile.positionAppliedFor, maxTextLength);
      shirtSize = capOpt(profile.shirtSize, maxTextLength);
      hatSize = capOpt(profile.hatSize, maxTextLength);
    };
  };

  /// Internal: cap every free-text field of a contact set.
  func capContactSet(contactSet : Roadie.ContactSet) : Roadie.ContactSet {
    {
      contactSet with
      email = cap(contactSet.email, maxContactLength);
    };
  };

  /// Internal: truncate text to at most `max` characters.
  func cap(text : Text, max : Nat) : Text {
    if (text.size() <= max) { text } else { Text.fromArray(text.toArray().sliceToArray(0, max)) };
  };

  /// Internal: truncate an optional text field.
  func capOpt(text : ?Text, max : Nat) : ?Text {
    switch (text) {
      case (?t) { ?cap(t, max) };
      case null { null };
    };
  };
};
