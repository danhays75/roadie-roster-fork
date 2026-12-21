import Map "mo:core/Map";
import Int "mo:core/Int";
import Principal "mo:core/Principal";
import Text "mo:core/Text";
import Time "mo:core/Time";
import Runtime "mo:core/Runtime";
import Common "../types/common";
import Access "../types/access";
import Roadie "../types/roadie";
import Store "../types/store";
import OQ "../types/openingquestions";
import Auth "auth";
import Age "age";
import Clock "clock";
import ChangeLog "changelog";
import EmailClient "mo:caffeineai-email/emailClient";
import EmailDigest "emaildigest";

/// Opening Questions domain logic: reading questions with live owners, the
/// progress summary, answer edits, approvals, final/reopen, suggestions and
/// comments, import and clear, the caller's alerts, and the daily-email
/// setting. Every write is refused while demo mode is on.
module {
  /// The stable state this domain owns.
  public type State = {
    questions : Map.Map<OQ.QuestionId, OQ.OpeningQuestion>;
    emailSettings : { var value : OQ.EmailSettings };
    history : Map.Map<Nat, OQ.QuestionHistoryEntry>;
    finishBy : { var value : OQ.FinishBySettings };
    nudges : Map.Map<Principal, OQ.Nudge>;
    dailyEmail : OQ.DailyEmailState;
  };

  /// The counters this domain owns.
  public type Counters = {
    var nextOpeningQuestionId : Nat;
    var nextSuggestionId : Nat;
    var nextCommentId : Nat;
    var nextQuestionHistoryId : Nat;
  };

  /// The change-log counters, so this module can write entries.
  public type LogCounters = ChangeLog.Counters;

  /// The store info, needed by the effective clock.
  public type StoreInfo = { var value : Store.StoreInfo };

  /// The 48-hour suggestion discussion window, in nanoseconds.
  let discussionWindowNs : Int = 172_800_000_000_000;

  /// Nanoseconds in one day.
  let dayNs : Int = 86_400_000_000_000;

  /// Maximum characters for a question answer.
  public let maxAnswerLength : Nat = 4_000;
  /// Maximum characters for a comment or a suggestion reply.
  public let maxCommentLength : Nat = 2_000;
  /// Maximum characters for a suggestion's proposed answer and note.
  public let maxSuggestionLength : Nat = 2_000;
  /// Maximum characters for a suggestion note.
  public let maxNoteLength : Nat = 1_000;

  // --- Internal helpers ---

  /// True when a text has no non-whitespace character.
  func isBlank(text : Text) : Bool {
    text.trim(#predicate(func(c : Char) : Bool { c.isWhitespace() })).size() == 0;
  };

  /// True when a question's answer counts as answered: its text is not blank.
  func isAnswered(q : OQ.OpeningQuestion) : Bool {
    not isBlank(q.answer);
  };

  /// True when a question has been marked final.
  func isFinal(q : OQ.OpeningQuestion) : Bool {
    switch (q.finalizedBy) {
      case (?_) { true };
      case null { false };
    };
  };

  /// True when a role is a leader role shown on the Leaders page.
  func isLeaderRole(role : Common.Role) : Bool {
    switch (role) {
      case (#admin) { true };
      case (#managingPartner) { true };
      case (#kitchenManager) { true };
      case (#serviceManager) { true };
      case (#storeManager) { true };
      case (#trainingManager) { true };
      case (#visitingManager) { true };
      case (#trainer) { true };
      case (#leadership) { true };
      case (_) { false };
    };
  };

  /// The display name for a grant: preferred name, else full name, else a role
  /// label.
  func displayName(grant : Access.AccessGrant) : Text {
    switch (grant.staffProfile) {
      case (?p) {
        switch (p.preferredName) {
          case (?preferred) {
            let trimmed = preferred.trim(#predicate(func(c : Char) : Bool { c.isWhitespace() }));
            if (trimmed.size() > 0) { trimmed } else { p.fullName };
          };
          case null { p.fullName };
        };
      };
      case null { roleLabel(grant.role) };
    };
  };

  /// A human label for a role.
  func roleLabel(role : Common.Role) : Text {
    switch (role) {
      case (#admin) { "Admin" };
      case (#managingPartner) { "Managing Partner" };
      case (#kitchenManager) { "Kitchen Manager" };
      case (#serviceManager) { "Service Manager" };
      case (#storeManager) { "Store Manager" };
      case (#trainingManager) { "Training Manager" };
      case (#visitingManager) { "Visiting Manager" };
      case (#trainer) { "Trainer" };
      case (#leadership) { "Leadership" };
      case (#kiosk) { "Kiosk" };
      case (#integration) { "Integration" };
    };
  };

  /// True when a grant is a real (non-demo) leader grant.
  func isRealLeader(grant : Access.AccessGrant) : Bool {
    isLeaderRole(grant.role) and not Auth.isDemoLeader(grant);
  };

  /// True when a grant is a real, non-expired leader grant. An expired grant
  /// never counts as an owner.
  func isActiveRealLeader(grant : Access.AccessGrant) : Bool {
    isRealLeader(grant) and isGrantActive(grant);
  };

  /// True when a grant's access has not ended.
  func isGrantActive(grant : Access.AccessGrant) : Bool {
    switch (grant.accessEndsAt) {
      case (?endsAt) { Time.now() < endsAt };
      case null { true };
    };
  };

  /// The live owners of a question: the Managing Partner for `#dan`, the
  /// Kitchen Manager for `#kitchen`, the Service Manager for `#service`, and
  /// both managers for `#both`. Computed from the current, non-expired grants,
  /// never stored.
  func ownersOf(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    area : OQ.QuestionArea,
  ) : [OQ.OwnerView] {
    accessGrants.values().filter(func(g) = isActiveRealLeader(g) and ownsArea(g.role, area)).map(func(g) {
      { principal = g.principal; displayName = displayName(g) };
    }).toArray();
  };

  /// True when a role owns a question in the given area.
  func ownsArea(role : Common.Role, area : OQ.QuestionArea) : Bool {
    switch (area) {
      case (#kitchen) { role == #kitchenManager };
      case (#service) { role == #serviceManager };
      case (#both) { role == #kitchenManager or role == #serviceManager };
      case (#dan) { role == #managingPartner };
    };
  };

  /// True when a role owns questions in any area (a question owner role).
  func ownsAnyArea(role : Common.Role) : Bool {
    role == #kitchenManager or role == #serviceManager or role == #managingPartner;
  };

  /// True when the caller is one of the question's live owners.
  func isOwner(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    caller : Principal,
    area : OQ.QuestionArea,
  ) : Bool {
    ownersOf(accessGrants, area).any(func(o) = o.principal == caller);
  };

  /// True when the caller may edit a question's answer: an owner or an Admin.
  /// The caller's real role is used, never a demo role.
  func canEdit(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    caller : Principal,
    area : OQ.QuestionArea,
  ) : Bool {
    ignore demoState;
    Auth.isRealAdmin(accessGrants, caller) or isOwner(accessGrants, caller, area);
  };

  /// True when the caller has approved a question.
  func hasApproved(q : OQ.OpeningQuestion, caller : Principal) : Bool {
    q.approvals.any(func(a) = a.principal == caller);
  };

  /// The caller's own approval timestamp, or null when they have not approved.
  func myApprovalAt(q : OQ.OpeningQuestion, caller : Principal) : ?Common.Timestamp {
    switch (q.approvals.find(func(a) = a.principal == caller)) {
      case (?a) { ?a.at };
      case null { null };
    };
  };

  /// True when every current owner has approved the question.
  func allOwnersApproved(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    q : OQ.OpeningQuestion,
  ) : Bool {
    let owners = ownersOf(accessGrants, q.area);
    if (owners.size() == 0) {
      return false;
    };
    owners.all(func(o) = hasApproved(q, o.principal));
  };

  /// True when the question is ready for final: every owner approved and it is
  /// not final yet.
  public func isReadyForFinal(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    q : OQ.OpeningQuestion,
  ) : Bool {
    not isFinal(q) and allOwnersApproved(accessGrants, q);
  };

  /// The number of open suggestions on a question.
  func openSuggestionCount(q : OQ.OpeningQuestion) : Nat {
    q.suggestions.filter(func(s) = s.state == #open).size();
  };

  /// True when a question has an open suggestion whose discussion has ended and
  /// is awaiting an Admin decision.
  func decisionDue(q : OQ.OpeningQuestion, now : Common.Timestamp) : Bool {
    q.suggestions.any(func(s) = s.state == #open and s.discussionEndsAt <= now);
  };

  /// The review status of one suggestion: every assigned manager with their
  /// review or pending state, how many are still pending, and whether the
  /// suggestion still blocks Final (it is open and at least one assigned manager
  /// has not reviewed it).
  func reviewSummary(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    q : OQ.OpeningQuestion,
    s : OQ.Suggestion,
  ) : OQ.SuggestionReviewSummary {
    let owners = ownersOf(accessGrants, q.area);
    let workedInBy = s.workedInBy;
    let reviewers = owners.map(func(o) {
      let workedIn = switch (workedInBy) {
        case (?p) { p == o.principal };
        case null { false };
      };
      switch (s.reviews.find(func(r) = r.reviewer == o.principal)) {
        case (?r) {
          {
            manager = o.principal;
            displayName = o.displayName;
            reviewed = true;
            choice = ?r.choice;
            comment = ?r.comment;
            reviewedAt = ?r.reviewedAt;
            pending = false;
            workedIn;
          };
        };
        case null {
          {
            manager = o.principal;
            displayName = o.displayName;
            reviewed = workedIn;
            choice = null;
            comment = null;
            reviewedAt = null;
            pending = not workedIn;
            workedIn;
          };
        };
      };
    });
    let pendingCount = reviewers.filter(func(r) = r.pending).size();
    {
      suggestionId = s.id;
      reviewers;
      pendingCount;
      blocksFinal = s.state == #open and pendingCount > 0;
    };
  };

  /// True when any open suggestion on the question still has an assigned
  /// manager who has not reviewed it, so the question cannot be marked Final.
  func blocksFinal(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    q : OQ.OpeningQuestion,
  ) : Bool {
    q.suggestions.any(func(s) = reviewSummary(accessGrants, q, s).blocksFinal);
  };

  /// True when one suggestion still blocks Final: it is open and at least one
  /// assigned manager has not reviewed it. Exposed for read-only projections
  /// (the OQL opening question row) that need the same rule.
  public func suggestionBlocksFinal(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    q : OQ.OpeningQuestion,
    s : OQ.Suggestion,
  ) : Bool {
    reviewSummary(accessGrants, q, s).blocksFinal;
  };

  /// Build the page view of a question for the caller.
  func toView(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    q : OQ.OpeningQuestion,
    caller : Principal,
    now : Common.Timestamp,
  ) : OQ.QuestionView {
    let owners = ownersOf(accessGrants, q.area);
    let ownerApprovals = owners.filter(func(o) = hasApproved(q, o.principal));
    let inputApprovals = q.approvals.filter(func(a) = not owners.any(func(o) = o.principal == a.principal)).map(func(a) {
      { principal = a.principal; displayName = principalName(accessGrants, a.principal) };
    });
    let finalizedByName = switch (q.finalizedBy) {
      case (?p) { ?principalName(accessGrants, p) };
      case null { null };
    };
    {
      question = q;
      owners;
      myApproved = hasApproved(q, caller);
      myApprovedAt = myApprovalAt(q, caller);
      ownerApprovals;
      inputApprovals;
      isFinal = isFinal(q);
      finalizedByAdmin = switch (q.finalizedBy) {
        case (?p) {
          switch (Auth.realRole(accessGrants, p)) {
            case (?role) { Auth.roleHasAdminRights(role) };
            case null { false };
          };
        };
        case null { false };
      };
      finalizedByName;
      readyForFinal = isReadyForFinal(accessGrants, q);
      openSuggestionCount = openSuggestionCount(q);
      decisionDue = decisionDue(q, now);
      commentCount = q.comments.filter(func(c) = c.suggestionId == null).size();
      replyCount = q.comments.filter(func(c) = c.suggestionId != null).size();
      suggestionReviews = q.suggestions.map(func(s) = reviewSummary(accessGrants, q, s));
      blocksFinal = blocksFinal(accessGrants, q);
    };
  };

  /// The display name of a principal from their grant, or a short principal
  /// label when they hold none.
  func principalName(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    p : Principal,
  ) : Text {
    switch (accessGrants.get(p)) {
      case (?g) { displayName(g) };
      case null { p.toText() };
    };
  };

  /// Require the caller's real role to be one that may read Opening Questions
  /// (Admin, Managing Partner, Store Manager, Training Manager, Kitchen Manager
  /// or Service Manager), each with a non-expired grant. The caller's real role
  /// is used, never a demo role, so demo mode can never raise anyone's access
  /// to real Opening Questions data. Every other role traps.
  func requireSectionReader(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    caller : Principal,
  ) : Common.Role {
    ignore demoState;
    Auth.requireRealOpeningQuestionsReader(accessGrants, caller);
  };

  /// Require the caller's real Admin rights (Admin or Managing Partner),
  /// ignoring any demo role.
  func requireRealAdmin(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    caller : Principal,
  ) : () {
    ignore demoState;
    Auth.requireRealAdminRights(accessGrants, caller);
  };

  /// Require the caller's real Managing Partner role, ignoring any demo role.
  func requireRealManagingPartner(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    caller : Principal,
  ) : () {
    ignore demoState;
    if (not Auth.isRealManagingPartner(accessGrants, caller)) {
      Runtime.trap("Access denied: Managing Partner role required");
    };
  };

  /// Refuse every Opening Questions write for the read-only Leadership role
  /// with a clear message. Leadership keeps read access to questions, history
  /// and exports.
  func requireNotReadOnlyViewer(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    caller : Principal,
  ) : () {
    switch (Auth.realRole(accessGrants, caller)) {
      case (?role) {
        if (Auth.isReadOnlyViewer(role)) {
          Runtime.trap("Access denied: Leadership is read-only and may not change Opening Questions");
        };
      };
      case null {};
    };
  };

  /// Refuse every write while demo mode is on.
  func requireRealWrite(demoState : Common.DemoState) : () {
    if (Auth.demoActive(demoState)) {
      Runtime.trap("Turn off demo mode to change Opening Questions");
    };
  };

  /// The stored question, or a trap when it does not exist.
  func requireQuestion(state : State, id : OQ.QuestionId) : OQ.OpeningQuestion {
    state.questions.get(id) ?? Runtime.trap("Opening question not found");
  };

  /// Replace a stored question.
  func put(state : State, q : OQ.OpeningQuestion) : () {
    state.questions.add(q.id, q);
  };

  /// The effective clock for this domain.
  func nowOf(demoState : Common.DemoState, storeInfo : StoreInfo) : Common.Timestamp {
    Clock.effectiveNow(demoState, storeInfo.value);
  };

  /// Append one history entry for a question. Called by every recorded write so
  /// the History popup can list answer edits, approvals, unapprovals, Mark
  /// final, Reopen and accepted or declined suggestions.
  public func recordHistory(
    state : State,
    counters : Counters,
    questionId : OQ.QuestionId,
    by : Principal,
    kind : OQ.QuestionChangeKind,
    oldAnswer : ?Text,
    newAnswer : ?Text,
  ) : () {
    let id = counters.nextQuestionHistoryId;
    counters.nextQuestionHistoryId := id + 1;
    let entry : OQ.QuestionHistoryEntry = {
      id;
      questionId;
      at = Time.now();
      by;
      kind;
      oldAnswer;
      newAnswer;
    };
    state.history.add(id, entry);
  };

  /// List questions for a tab, applying the combined filters. Each view carries
  /// comment and reply counts only; the discussion itself is loaded separately
  /// by `getDiscussion` when a card is opened.
  public func listQuestions(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    storeInfo : StoreInfo,
    caller : Principal,
    tab : OQ.QuestionTab,
    filter : OQ.QuestionFilter,
  ) : [OQ.QuestionView] {
    ignore requireSectionReader(accessGrants, demoState, caller);
    let now = nowOf(demoState, storeInfo);
    let all = state.questions.values().toArray();
    let filtered = all.filter(func(q) {
      let tabOk = switch (tab) {
        case (#myQuestions) { isOwner(accessGrants, caller, q.area) };
        case (#needsMyApproval) {
          isOwner(accessGrants, caller, q.area) and not hasApproved(q, caller) and not isFinal(q);
        };
        case (#all) { true };
        case (#decisionDue) { decisionDue(q, now) };
        case (#final) { isFinal(q) };
        case (#readyForFinal) {
          Auth.isRealManagingPartner(accessGrants, caller) and isReadyForFinal(accessGrants, q);
        };
      };
      if (not tabOk) {
        return false;
      };
      switch (filter.sectionTitle) {
        case (?title) { if (q.sectionTitle != title) { return false } };
        case null {};
      };
      switch (filter.area) {
        case (?area) { if (q.area != area) { return false } };
        case null {};
      };
      switch (filter.search) {
        case (?term) {
          let needle = term.trim(#predicate(func(c : Char) : Bool { c.isWhitespace() })).toLower();
          if (needle.size() > 0) {
            let hay = (q.question # " " # q.answer).toLower();
            if (not hay.contains(#text needle)) { return false };
          };
        };
        case null {};
      };
      true;
    });
    let sorted = filtered.sort(func(a, b) {
      if (a.sectionOrder < b.sectionOrder) { #less }
      else if (a.sectionOrder > b.sectionOrder) { #greater }
      else if (a.order < b.order) { #less }
      else if (a.order > b.order) { #greater }
      else if (a.id < b.id) { #less }
      else if (a.id > b.id) { #greater }
      else { #equal };
    });
    sorted.map(func(q) = toView(accessGrants, q, caller, now));
  };

  /// One question's discussion: its suggestions and comments, loaded when a
  /// card is opened. Readable by the same roles that may read the list.
  public func getDiscussion(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    caller : Principal,
    id : OQ.QuestionId,
  ) : OQ.QuestionDiscussion {
    ignore requireSectionReader(accessGrants, demoState, caller);
    let q = requireQuestion(state, id);
    {
      questionId = q.id;
      suggestions = q.suggestions;
      comments = q.comments;
    };
  };

  /// The caller's own pending-approval count: the questions they own that they
  /// have not approved and that are not Final. Drives the Needs my approval
  /// tab badge.
  public func getMyPendingApprovalCount(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    caller : Principal,
  ) : Nat {
    ignore requireSectionReader(accessGrants, demoState, caller);
    state.questions.values().filter(func(q) {
      isOwner(accessGrants, caller, q.area) and not hasApproved(q, caller) and not isFinal(q);
    }).size();
  };

  /// The progress summary: Final (Managing Partner marked) and Ready for final
  /// counts plus per-section Final progress. Answer text never counts as Final.
  public func getProgress(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    caller : Principal,
  ) : OQ.ProgressSummary {
    ignore requireSectionReader(accessGrants, demoState, caller);
    let all = state.questions.values().toArray();
    let total = all.size();
    let answered = all.filter(func(q) = isAnswered(q)).size();
    let final = all.filter(func(q) = isFinal(q)).size();
    let readyForFinal = all.filter(func(q) = isReadyForFinal(accessGrants, q)).size();
    let openSuggestions = all.foldLeft(0, func(acc, q) = acc + openSuggestionCount(q));

    // Group sections by title, preserving first-seen order.
    let titles = all.map(func(q) = q.sectionTitle);
    let seen = Map.empty<Text, Nat>();
    let sections = titles.filter(func(title) {
      if (seen.containsKey(title)) {
        false;
      } else {
        seen.add(title, 0);
        true;
      };
    }).map(func(title) {
      let inSection = all.filter(func(q) = q.sectionTitle == title);
      let sectionOrder = switch (inSection.find(func(q) = q.sectionTitle == title)) {
        case (?q) { q.sectionOrder };
        case null { 0 };
      };
      {
        sectionTitle = title;
        sectionOrder;
        total = inSection.size();
        answered = inSection.filter(func(q) = isAnswered(q)).size();
        final = inSection.filter(func(q) = isFinal(q)).size();
      };
    });
    {
      total;
      answered;
      final;
      readyForFinal;
      openSuggestions;
      sections;
    };
  };

  /// Save a question's answer; changing the text clears its approvals.
  public func saveAnswer(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    logCounters : LogCounters,
    caller : Principal,
    id : OQ.QuestionId,
    answer : Text,
  ) : () {
    ignore requireSectionReader(accessGrants, demoState, caller);
    requireRealWrite(demoState);
    requireNotReadOnlyViewer(accessGrants, caller);
    let q = requireQuestion(state, id);
    if (not canEdit(accessGrants, demoState, caller, q.area)) {
      Runtime.trap("Access denied: only an owner or Admin may edit this answer");
    };
    if (isFinal(q)) {
      Runtime.trap("This question is Final; the Managing Partner must reopen it before the answer can change");
    };
    if (answer.size() > maxAnswerLength) {
      Runtime.trap("Answer is too long: the limit is " # maxAnswerLength.toText() # " characters");
    };
    let changed = q.answer != answer;
    let updated : OQ.OpeningQuestion = {
      q with
      answer;
      approvals = if (changed) { [] } else { q.approvals };
      updatedAt = Time.now();
      updatedBy = caller;
    };
    put(state, updated);
    if (changed) {
      recordHistory(state, counters, id, caller, #answerEdited, ?q.answer, ?answer);
    };
    ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.answerSaved", null, false, "Question " # id.toText() # " answer saved");
  };

  /// Tick the caller's own Approved box. Refused while the question is Final;
  /// the Managing Partner must reopen it first.
  public func approve(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    logCounters : LogCounters,
    caller : Principal,
    id : OQ.QuestionId,
  ) : () {
    ignore requireSectionReader(accessGrants, demoState, caller);
    requireRealWrite(demoState);
    requireNotReadOnlyViewer(accessGrants, caller);
    let q = requireQuestion(state, id);
    if (not isOwner(accessGrants, caller, q.area)) {
      Runtime.trap("Access denied: only a question owner may approve");
    };
    if (isFinal(q)) {
      Runtime.trap("This question is Final; reopen it to change approvals");
    };
    if (hasApproved(q, caller)) {
      return;
    };
    let updated : OQ.OpeningQuestion = {
      q with
      approvals = q.approvals.concat([{ principal = caller; at = Time.now() }]);
      updatedAt = Time.now();
      updatedBy = caller;
    };
    put(state, updated);
    recordHistory(state, counters, id, caller, #approved, null, null);
    ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.approved", null, false, "Question " # id.toText() # " approved");
  };

  /// Withdraw the caller's own approval. Only the caller's own approval can be
  /// removed, and only while the question is not Final. Removing it returns the
  /// question to the caller's Needs my approval tab and drops it out of Ready
  /// for final.
  public func withdrawApproval(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    logCounters : LogCounters,
    caller : Principal,
    id : OQ.QuestionId,
  ) : () {
    ignore requireSectionReader(accessGrants, demoState, caller);
    requireRealWrite(demoState);
    requireNotReadOnlyViewer(accessGrants, caller);
    let q = requireQuestion(state, id);
    if (isFinal(q)) {
      Runtime.trap("This question is Final; reopen it to change approvals");
    };
    if (not hasApproved(q, caller)) {
      return;
    };
    let updated : OQ.OpeningQuestion = {
      q with
      approvals = q.approvals.filter(func(a) = a.principal != caller);
      updatedAt = Time.now();
      updatedBy = caller;
    };
    put(state, updated);
    recordHistory(state, counters, id, caller, #approvalWithdrawn, null, null);
    ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.approvalWithdrawn", null, false, "Question " # id.toText() # " approval withdrawn");
  };

  /// Mark a question final (Managing Partner only, works anytime).
  public func markFinal(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    logCounters : LogCounters,
    caller : Principal,
    id : OQ.QuestionId,
  ) : () {
    ignore requireSectionReader(accessGrants, demoState, caller);
    requireRealWrite(demoState);
    requireNotReadOnlyViewer(accessGrants, caller);
    requireRealManagingPartner(accessGrants, demoState, caller);
    let q = requireQuestion(state, id);
    if (isFinal(q)) {
      return;
    };
    if (blocksFinal(accessGrants, q)) {
      Runtime.trap("This question has an open suggestion an assigned manager has not reviewed yet; it cannot be marked Final");
    };
    let now = Time.now();
    let updated : OQ.OpeningQuestion = {
      q with
      finalizedBy = ?caller;
      finalizedAt = ?now;
      updatedAt = now;
      updatedBy = caller;
    };
    put(state, updated);
    recordHistory(state, counters, id, caller, #markedFinal, null, null);
    ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.markedFinal", null, false, "Question " # id.toText() # " marked final");
  };

  /// Reopen a final question (Managing Partner only). Clears the final mark and
  /// keeps the answer and discussion.
  public func reopen(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    logCounters : LogCounters,
    caller : Principal,
    id : OQ.QuestionId,
  ) : () {
    ignore requireSectionReader(accessGrants, demoState, caller);
    requireRealWrite(demoState);
    requireNotReadOnlyViewer(accessGrants, caller);
    requireRealManagingPartner(accessGrants, demoState, caller);
    let q = requireQuestion(state, id);
    if (not isFinal(q)) {
      return;
    };
    let updated : OQ.OpeningQuestion = {
      q with
      finalizedBy = null;
      finalizedAt = null;
      updatedAt = Time.now();
      updatedBy = caller;
    };
    put(state, updated);
    recordHistory(state, counters, id, caller, #reopened, null, null);
    ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.reopened", null, false, "Question " # id.toText() # " reopened");
  };

  /// Post a suggested change, opening a 48-hour discussion. Emails each manager
  /// assigned to the question (its live owners, using their saved work email)
  /// with the question number and text, the suggestion text and note, who
  /// suggested it and a link to the question. The poster is never emailed.
  public func postSuggestion(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    storeInfo : StoreInfo,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    logCounters : LogCounters,
    caller : Principal,
    id : OQ.QuestionId,
    proposedAnswer : Text,
    note : Text,
  ) : async () {
    ignore requireSectionReader(accessGrants, demoState, caller);
    requireRealWrite(demoState);
    requireNotReadOnlyViewer(accessGrants, caller);
    let q = requireQuestion(state, id);
    if (proposedAnswer.size() > maxSuggestionLength) {
      Runtime.trap("Suggested answer is too long: the limit is " # maxSuggestionLength.toText() # " characters");
    };
    if (note.size() > maxNoteLength) {
      Runtime.trap("Suggestion note is too long: the limit is " # maxNoteLength.toText() # " characters");
    };
    let now = Time.now();
    let suggestionId = counters.nextSuggestionId;
    counters.nextSuggestionId := suggestionId + 1;
    let suggestion : OQ.Suggestion = {
      id = suggestionId;
      author = caller;
      proposedAnswer;
      note;
      createdAt = now;
      discussionEndsAt = now + discussionWindowNs;
      state = #open;
      decidedBy = null;
      decidedAt = null;
      reviews = [];
      workedInBy = null;
      workedInAt = null;
      closure = null;
    };
    let updated : OQ.OpeningQuestion = {
      q with
      suggestions = q.suggestions.concat([suggestion]);
      updatedAt = now;
      updatedBy = caller;
    };
    put(state, updated);
    ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.suggestionPosted", null, false, "Question " # id.toText() # " suggestion posted");
    // Email each assigned manager (the question's live owners) except the
    // poster, using their saved work email. A failed send never throws.
    let authorName = principalName(accessGrants, caller);
    let subject = "Store " # storeInfo.value.storeNumber # " Opening Questions: new suggestion on Q" # q.number.toText();
    let body = "Question " # q.number.toText() # ": " # q.question
      # "\n\nSuggestion: " # proposedAnswer
      # "\n\nNote: " # note
      # "\n\nSuggested by: " # authorName
      # "\n\nReview it: " # openingQuestionsLink;
    for (owner in ownersOf(accessGrants, q.area).values()) {
      if (owner.principal == caller) {
        continue;
      };
      let grant = switch (accessGrants.get(owner.principal)) {
        case (?g) { g };
        case null { continue };
      };
      let email = switch (workEmailOf(grant)) {
        case (?e) { e };
        case null { continue };
      };
      let result = await EmailClient.sendServiceEmail(emailFromUsername, [email], subject, body);
      switch (result) {
        case (#ok) {
          ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.suggestionEmailed", null, false, "Suggestion email sent to " # owner.displayName);
        };
        case (#err(error)) {
          ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.suggestionEmailFailed", null, false, "Suggestion email to " # owner.displayName # " failed: " # error);
        };
      };
    };
  };

  /// Reply in a suggestion's discussion. Accepted only while the suggestion is
  /// still pending (open); refused once it is accepted or declined.
  public func replyToSuggestion(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    logCounters : LogCounters,
    caller : Principal,
    id : OQ.QuestionId,
    suggestionId : OQ.SuggestionId,
    text : Text,
  ) : () {
    ignore requireSectionReader(accessGrants, demoState, caller);
    requireRealWrite(demoState);
    requireNotReadOnlyViewer(accessGrants, caller);
    if (text.size() > maxCommentLength) {
      Runtime.trap("Reply is too long: the limit is " # maxCommentLength.toText() # " characters");
    };
    if (isBlank(text)) {
      Runtime.trap("Reply text is required");
    };
    let q = requireQuestion(state, id);
    let suggestion = q.suggestions.find(func(s) = s.id == suggestionId)
      ?? Runtime.trap("Suggestion not found");
    switch (suggestion.state) {
      case (#open) {};
      case (#accepted) {
        Runtime.trap("This suggestion has been accepted; replies are closed");
      };
      case (#declined) {
        Runtime.trap("This suggestion has been declined; replies are closed");
      };
    };
    let now = Time.now();
    let commentId = counters.nextCommentId;
    counters.nextCommentId := commentId + 1;
    let comment : OQ.Comment = {
      id = commentId;
      author = caller;
      text;
      createdAt = now;
      suggestionId = ?suggestionId;
    };
    let updated : OQ.OpeningQuestion = {
      q with
      comments = q.comments.concat([comment]);
      updatedAt = now;
      updatedBy = caller;
    };
    put(state, updated);
    ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.replyPosted", null, false, "Question " # id.toText() # " suggestion reply posted");
  };

  /// Post a comment on a question.
  public func postComment(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    logCounters : LogCounters,
    caller : Principal,
    id : OQ.QuestionId,
    text : Text,
  ) : () {
    ignore requireSectionReader(accessGrants, demoState, caller);
    requireRealWrite(demoState);
    requireNotReadOnlyViewer(accessGrants, caller);
    let q = requireQuestion(state, id);
    if (text.size() > maxCommentLength) {
      Runtime.trap("Comment is too long: the limit is " # maxCommentLength.toText() # " characters");
    };
    if (isBlank(text)) {
      Runtime.trap("Comment text is required");
    };
    let now = Time.now();
    let commentId = counters.nextCommentId;
    counters.nextCommentId := commentId + 1;
    let comment : OQ.Comment = {
      id = commentId;
      author = caller;
      text;
      createdAt = now;
      suggestionId = null;
    };
    let updated : OQ.OpeningQuestion = {
      q with
      comments = q.comments.concat([comment]);
      updatedAt = now;
      updatedBy = caller;
    };
    put(state, updated);
    ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.commentPosted", null, false, "Question " # id.toText() # " comment posted");
  };

  /// Accept or decline a suggestion (Admin only). Accept closes the suggestion
  /// as incorporated and Decline closes it as not adopted; neither changes the
  /// answer text, which only ever changes through Edit answer.
  public func decideSuggestion(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    logCounters : LogCounters,
    caller : Principal,
    id : OQ.QuestionId,
    suggestionId : OQ.SuggestionId,
    accept : Bool,
  ) : () {
    ignore requireSectionReader(accessGrants, demoState, caller);
    requireRealWrite(demoState);
    requireNotReadOnlyViewer(accessGrants, caller);
    requireRealAdmin(accessGrants, demoState, caller);
    let q = requireQuestion(state, id);
    if (accept and isFinal(q)) {
      Runtime.trap("This question is Final; the Managing Partner must reopen it before a suggestion can be accepted");
    };
    let now = Time.now();
    var found = false;
    let suggestions = q.suggestions.map(func(s) {
      if (s.id == suggestionId and s.state == #open) {
        found := true;
        {
          s with
          state = if (accept) { #accepted } else { #declined };
          decidedBy = ?caller;
          decidedAt = ?now;
          closure = ?(if (accept) { #incorporated } else { #notAdopted });
        };
      } else {
        s;
      };
    });
    if (not found) {
      Runtime.trap("Suggestion not found or already decided");
    };
    let updated : OQ.OpeningQuestion = {
      q with
      suggestions;
      updatedAt = now;
      updatedBy = caller;
    };
    put(state, updated);
    if (accept) {
      recordHistory(state, counters, id, caller, #suggestionAccepted, null, null);
    } else {
      recordHistory(state, counters, id, caller, #suggestionDeclined, null, null);
    };
    ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.suggestionDecided", null, false, "Question " # id.toText() # " suggestion " # (if accept { "accepted" } else { "declined" }));
  };

  /// Record one assigned manager's Support / Don't support review of a
  /// suggestion. The caller must be a live owner of the question. A manager
  /// reviews once and may update their own review later.
  public func reviewSuggestion(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    logCounters : LogCounters,
    caller : Principal,
    id : OQ.QuestionId,
    suggestionId : OQ.SuggestionId,
    choice : OQ.ReviewChoice,
    comment : Text,
  ) : () {
    ignore requireSectionReader(accessGrants, demoState, caller);
    requireRealWrite(demoState);
    requireNotReadOnlyViewer(accessGrants, caller);
    let q = requireQuestion(state, id);
    if (not isOwner(accessGrants, caller, q.area)) {
      Runtime.trap("Access denied: only an assigned manager may review this suggestion");
    };
    if (isBlank(comment)) {
      Runtime.trap("A review comment is required");
    };
    if (comment.size() > maxCommentLength) {
      Runtime.trap("Review comment is too long: the limit is " # maxCommentLength.toText() # " characters");
    };
    let now = Time.now();
    var found = false;
    let suggestions = q.suggestions.map(func(s) {
      if (s.id == suggestionId) {
        found := true;
        let review : OQ.SuggestionReview = {
          reviewer = caller;
          choice;
          comment;
          reviewedAt = now;
        };
        {
          s with
          reviews = s.reviews.filter(func(r) = r.reviewer != caller).concat([review]);
        };
      } else {
        s;
      };
    });
    if (not found) {
      Runtime.trap("Suggestion not found");
    };
    let updated : OQ.OpeningQuestion = {
      q with
      suggestions;
      updatedAt = now;
      updatedBy = caller;
    };
    put(state, updated);
    recordHistory(state, counters, id, caller, #suggestionReviewed, null, null);
    ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.suggestionReviewed", null, false, "Question " # id.toText() # " suggestion reviewed");
  };

  /// Close a suggestion as incorporated by working the change into the answer
  /// (Worked in). The caller must be a live owner of the question. Worked in
  /// records only the tapping manager's review; the suggestion stays open until
  /// every assigned manager has reviewed it, then closes as incorporated. The
  /// answer text is not changed here; the manager edits it through Edit answer.
  public func markSuggestionWorkedIn(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    logCounters : LogCounters,
    caller : Principal,
    id : OQ.QuestionId,
    suggestionId : OQ.SuggestionId,
  ) : () {
    ignore requireSectionReader(accessGrants, demoState, caller);
    requireRealWrite(demoState);
    requireNotReadOnlyViewer(accessGrants, caller);
    let q = requireQuestion(state, id);
    if (not isOwner(accessGrants, caller, q.area)) {
      Runtime.trap("Access denied: only an assigned manager may mark this suggestion worked in");
    };
    let suggestion = q.suggestions.find(func(s) = s.id == suggestionId)
      ?? Runtime.trap("Suggestion not found");
    switch (suggestion.state) {
      case (#open) {};
      case (#accepted) {
        Runtime.trap("This suggestion is already closed as incorporated");
      };
      case (#declined) {
        Runtime.trap("This suggestion has been declined; it cannot be marked worked in");
      };
    };
    let now = Time.now();
    // Worked in records only the tapping manager's review. The suggestion stays
    // open until every assigned manager has reviewed it, then closes as
    // incorporated.
    let workedInSuggestion : OQ.Suggestion = {
      suggestion with
      workedInBy = ?caller;
      workedInAt = ?now;
    };
    let allReviewed = reviewSummary(accessGrants, q, workedInSuggestion).pendingCount == 0;
    let closedSuggestion : OQ.Suggestion = if (allReviewed) {
      {
        workedInSuggestion with
        state = #accepted;
        decidedBy = ?caller;
        decidedAt = ?now;
        closure = ?#incorporated;
      };
    } else {
      workedInSuggestion;
    };
    let suggestions = q.suggestions.map(func(s) {
      if (s.id == suggestionId) { closedSuggestion } else { s };
    });
    let updated : OQ.OpeningQuestion = {
      q with
      suggestions;
      updatedAt = now;
      updatedBy = caller;
    };
    put(state, updated);
    recordHistory(state, counters, id, caller, #suggestionWorkedIn, null, null);
    ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.suggestionWorkedIn", null, false, "Question " # id.toText() # " suggestion marked worked in");
  };

  /// Validate an import file and build its preview. `who` and `status` are
  /// ignored when present.
  func validateImport(file : OQ.ImportFile) : OQ.ImportValidation {
    if (file.kind != "openingQuestions") {
      return #err({ sectionTitle = ""; number = null; message = "Unrecognized file kind" });
    };
    if (file.sections.size() == 0) {
      return #err({ sectionTitle = ""; number = null; message = "The file has no sections" });
    };
    var questionCount = 0;
    var kitchenCount = 0;
    var serviceCount = 0;
    var bothCount = 0;
    var danCount = 0;
    var error : ?OQ.ImportError = null;
    for (section in file.sections.values()) {
      if (isBlank(section.title)) {
        error := ?{ sectionTitle = section.title; number = null; message = "Section title is required" };
      };
      for (q in section.questions.values()) {
        if (isBlank(q.question)) {
          error := ?{ sectionTitle = section.title; number = ?q.number; message = "Question text is required" };
        };
        questionCount += 1;
        switch (areaOfCategory(q.category)) {
          case (?#kitchen) { kitchenCount += 1 };
          case (?#service) { serviceCount += 1 };
          case (?#both) { bothCount += 1 };
          case (?#dan) { danCount += 1 };
          case (null) {
            error := ?{ sectionTitle = section.title; number = ?q.number; message = "Unknown category: " # q.category };
          };
        };
      };
    };
    switch (error) {
      case (?e) { #err(e) };
      case null {
        #ok({
          title = file.title;
          sectionTitles = file.sections.map(func(s) = s.title);
          questionCount;
          kitchenCount;
          serviceCount;
          bothCount;
          danCount;
        });
      };
    };
  };

  /// Map an import category label to a question area, or null when the label is
  /// not one of the known categories.
  func areaOfCategory(category : Text) : ?OQ.QuestionArea {
    switch (category.trim(#predicate(func(c : Char) : Bool { c.isWhitespace() })).toLower()) {
      case ("kitchen") { ?#kitchen };
      case ("service") { ?#service };
      case ("both") { ?#both };
      case ("dan") { ?#dan };
      case (_) { null };
    };
  };

  /// Import questions from a validated file (Admin only, only when none exist).
  public func importQuestions(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    logCounters : LogCounters,
    caller : Principal,
    file : OQ.ImportFile,
  ) : OQ.ImportValidation {
    ignore requireSectionReader(accessGrants, demoState, caller);
    requireRealWrite(demoState);
    requireNotReadOnlyViewer(accessGrants, caller);
    requireRealAdmin(accessGrants, demoState, caller);
    if (state.questions.size() > 0) {
      return #err({ sectionTitle = ""; number = null; message = "Questions already exist; clear them before importing" });
    };
    switch (validateImport(file)) {
      case (#err(e)) { #err(e) };
      case (#ok(preview)) {
        let now = Time.now();
        var sectionOrder = 0;
        for (section in file.sections.values()) {
          var order = 0;
          for (q in section.questions.values()) {
            let id = counters.nextOpeningQuestionId;
            counters.nextOpeningQuestionId := id + 1;
            let question : OQ.OpeningQuestion = {
              id;
              sectionTitle = section.title;
              sectionOrder;
              number = q.number;
              order;
              question = q.question;
              area = areaOfCategory(q.category) ?? Runtime.trap("Unknown category: " # q.category);
              answer = q.answer;
              approvals = [];
              finalizedBy = null;
              finalizedAt = null;
              suggestions = [];
              comments = [];
              updatedAt = now;
              updatedBy = caller;
              isDemo = false;
            };
            state.questions.add(id, question);
            order += 1;
          };
          sectionOrder += 1;
        };
        ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.imported", null, false, "Imported " # preview.questionCount.toText() # " questions");
        #ok(preview);
      };
    };
  };

  /// Clear all questions (Admin only, `confirm` must be "CLEAR"). Also clears
  /// their history entries and nudge records so nothing points at a deleted
  /// question.
  public func clearAll(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    _counters : Counters,
    logCounters : LogCounters,
    caller : Principal,
    confirm : Text,
  ) : () {
    ignore requireSectionReader(accessGrants, demoState, caller);
    requireRealWrite(demoState);
    requireNotReadOnlyViewer(accessGrants, caller);
    requireRealAdmin(accessGrants, demoState, caller);
    if (confirm != "CLEAR") {
      Runtime.trap("Type CLEAR to confirm clearing all Opening Questions");
    };
    state.questions.clear();
    state.history.clear();
    state.nudges.clear();
    ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.cleared", null, false, "Cleared all Opening Questions, their history and nudges");
  };

  /// The caller's Opening Questions alerts and counts.
  public func getAlerts(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    storeInfo : StoreInfo,
    caller : Principal,
  ) : OQ.AlertSummary {
    ignore requireSectionReader(accessGrants, demoState, caller);
    let now = nowOf(demoState, storeInfo);
    let all = state.questions.values().toArray();
    let needsMyApproval = all.filter(func(q) = isOwner(accessGrants, caller, q.area) and not hasApproved(q, caller) and not isFinal(q)).size();
    let newSuggestionsOrReplies = all.filter(func(q) {
      q.suggestions.any(func(s) = s.state == #open and s.author != caller)
    }).size();
    let decisionsDue = all.filter(func(q) = decisionDue(q, now)).size();
    let readyForFinal = if (Auth.isRealManagingPartner(accessGrants, caller)) {
      all.filter(func(q) = isReadyForFinal(accessGrants, q)).size();
    } else { 0 };
    let unreviewedSuggestions = all.filter(func(q) {
      isOwner(accessGrants, caller, q.area) and q.suggestions.any(func(s) {
        s.state == #open
          and s.createdAt + discussionWindowNs <= now
          and not s.reviews.any(func(r) = r.reviewer == caller)
      });
    }).size();
    {
      needsMyApproval;
      newSuggestionsOrReplies;
      decisionsDue;
      readyForFinal;
      unreviewedSuggestions;
    };
  };

  /// Read the daily-email setting (Admin, Managing Partner or the read-only
  /// Leadership viewer).
  public func getEmailSettings(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    caller : Principal,
  ) : OQ.EmailSettings {
    ignore requireSectionReader(accessGrants, demoState, caller);
    if (not Auth.isRealAdminOrReader(accessGrants, caller)) {
      Runtime.trap("Access denied: only the Managing Partner or an Admin may read the email settings");
    };
    state.emailSettings.value;
  };

  /// Update the daily-email setting (Admin only).
  public func updateEmailSettings(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    _counters : Counters,
    logCounters : LogCounters,
    caller : Principal,
    settings : OQ.EmailSettings,
  ) : () {
    ignore requireSectionReader(accessGrants, demoState, caller);
    requireRealWrite(demoState);
    requireNotReadOnlyViewer(accessGrants, caller);
    requireRealAdmin(accessGrants, demoState, caller);
    state.emailSettings.value := settings;
    ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.emailSettingsUpdated", null, false, "Daily email " # (if settings.enabled { "enabled" } else { "disabled" }));
  };

  /// The Managers scoreboard: one row per current question owner (Kitchen
  /// Managers, Service Managers and the Managing Partner), derived from the
  /// live ownership rules, sorted by most questions still needing approval
  /// first with a stable tiebreak. Each row's `nudgedToday` is true when that
  /// manager was nudged on the current store-local day. Readable only by the
  /// Managing Partner and Admins; every other role is refused.
  public func getManagerScoreboard(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    storeInfo : StoreInfo,
    caller : Principal,
  ) : [OQ.ManagerScoreRow] {
    ignore requireSectionReader(accessGrants, demoState, caller);
    if (not Auth.isRealAdminOrReader(accessGrants, caller)) {
      Runtime.trap("Access denied: only the Managing Partner or an Admin may read the scoreboard");
    };
    let now = nowOf(demoState, storeInfo);
    let today = Clock.localDayStart(now, storeInfo.value.timeZone);
    let all = state.questions.values().toArray();
    let rows = accessGrants.values().filter(func(g) = isActiveRealLeader(g) and ownsAnyArea(g.role)).map(func(g) {
      let owned = all.filter(func(q) = ownsArea(g.role, q.area));
      let approved = owned.filter(func(q) = hasApproved(q, g.principal));
      let pending = owned.filter(func(q) = not hasApproved(q, g.principal) and not isFinal(q));
      let nudgedToday = switch (state.nudges.get(g.principal)) {
        case (?n) { Clock.localDayStart(n.sentAt, storeInfo.value.timeZone) == today };
        case null { false };
      };
      {
        principal = g.principal;
        displayName = displayName(g);
        role = g.role;
        ownedCount = owned.size();
        approvedCount = approved.size();
        pendingCount = pending.size();
        nudgedToday;
      };
    }).toArray();
    rows.sort(func(a, b) {
      if (a.pendingCount > b.pendingCount) { #less }
      else if (a.pendingCount < b.pendingCount) { #greater }
      else if (a.displayName < b.displayName) { #less }
      else if (a.displayName > b.displayName) { #greater }
      else if (a.principal.toText() < b.principal.toText()) { #less }
      else if (a.principal.toText() > b.principal.toText()) { #greater }
      else { #equal };
    });
  };

  /// Mark several questions final at once (Managing Partner only). Each question
  /// that is still ready for final is marked final with one History and one
  /// change-log entry, exactly as single Mark final does; a question that is
  /// already Final or no longer has every owner's approval is skipped.
  public func markFinalBatch(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    logCounters : LogCounters,
    caller : Principal,
    ids : [OQ.QuestionId],
  ) : OQ.BatchFinalResult {
    ignore requireSectionReader(accessGrants, demoState, caller);
    requireRealWrite(demoState);
    requireNotReadOnlyViewer(accessGrants, caller);
    requireRealManagingPartner(accessGrants, demoState, caller);
    var marked = 0;
    var skipped = 0;
    for (id in ids.values()) {
      switch (state.questions.get(id)) {
        case (?q) {
          if (isReadyForFinal(accessGrants, q) and not blocksFinal(accessGrants, q)) {
            let now = Time.now();
            let updated : OQ.OpeningQuestion = {
              q with
              finalizedBy = ?caller;
              finalizedAt = ?now;
              updatedAt = now;
              updatedBy = caller;
            };
            put(state, updated);
            recordHistory(state, counters, id, caller, #markedFinal, null, null);
            ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.markedFinal", null, false, "Question " # id.toText() # " marked final");
            marked += 1;
          } else {
            skipped += 1;
          };
        };
        case null { skipped += 1 };
      };
    };
    { markedCount = marked; skippedCount = skipped };
  };

  /// One question's history, newest first. Readable only by the Managing
  /// Partner and Admins; every other role is refused.
  public func getQuestionHistory(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    caller : Principal,
    id : OQ.QuestionId,
  ) : [OQ.QuestionHistoryEntry] {
    ignore requireSectionReader(accessGrants, demoState, caller);
    if (not Auth.isRealAdminOrReader(accessGrants, caller)) {
      Runtime.trap("Access denied: only the Managing Partner or an Admin may read question history");
    };
    state.history.values().filter(func(e) = e.questionId == id).toArray().sort(func(a, b) {
      if (a.at > b.at) { #less } else if (a.at < b.at) { #greater } else if (a.id > b.id) { #less } else if (a.id < b.id) { #greater } else { #equal };
    });
  };

  /// Read the Finish-by date with the computed days left or days overdue for the
  /// caller, counted in whole calendar days in the store time zone so the count
  /// never jumps or slips a day across a daylight saving change.
  public func getFinishBy(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    storeInfo : StoreInfo,
    caller : Principal,
  ) : OQ.FinishByView {
    ignore requireSectionReader(accessGrants, demoState, caller);
    let now = nowOf(demoState, storeInfo);
    let tz = storeInfo.value.timeZone;
    switch (state.finishBy.value.finishBy) {
      case (?day) {
        let todayStart = Clock.localDayStart(now, tz);
        let targetStart = Age.localMidnightOfDate(day, tz);
        let diffDays = (targetStart - todayStart) / dayNs;
        if (diffDays >= 0) {
          { finishBy = ?day; daysLeft = diffDays.toNat(); daysOverdue = 0 };
        } else {
          { finishBy = ?day; daysLeft = 0; daysOverdue = (-diffDays).toNat() };
        };
      };
      case null { { finishBy = null; daysLeft = 0; daysOverdue = 0 } };
    };
  };

  /// Set or clear the Finish-by date (Managing Partner and Admins only).
  public func setFinishBy(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    _counters : Counters,
    logCounters : LogCounters,
    caller : Principal,
    finishBy : ?Common.DateOnly,
  ) : () {
    ignore requireSectionReader(accessGrants, demoState, caller);
    requireRealWrite(demoState);
    requireNotReadOnlyViewer(accessGrants, caller);
    if (not Auth.isRealAdmin(accessGrants, caller)) {
      Runtime.trap("Access denied: only the Managing Partner or an Admin may set the Finish-by date");
    };
    state.finishBy.value := { finishBy };
    let detail = switch (finishBy) {
      case (?day) { "Finish-by date set to " # day.toText() };
      case null { "Finish-by date cleared" };
    };
    ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.finishByUpdated", null, false, detail);
  };

  /// Send a nudge to one manager who still has questions needing approval
  /// (Managing Partner and Admins only). Records the nudged manager's principal
  /// and the send time, and refuses a second nudge on the same store-local day.
  public func sendNudge(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    storeInfo : StoreInfo,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    _counters : Counters,
    logCounters : LogCounters,
    caller : Principal,
    manager : Principal,
  ) : () {
    ignore requireSectionReader(accessGrants, demoState, caller);
    requireRealWrite(demoState);
    requireNotReadOnlyViewer(accessGrants, caller);
    requireRealAdmin(accessGrants, demoState, caller);
    let target = accessGrants.get(manager)
      ?? Runtime.trap("Nudge target is not a registered user");
    if (not isActiveRealLeader(target) or not ownsAnyArea(target.role)) {
      Runtime.trap("Nudge target is not a current question owner");
    };
    let now = nowOf(demoState, storeInfo);
    let today = Clock.localDayStart(now, storeInfo.value.timeZone);
    let pending = state.questions.values().filter(func(q) {
      ownsArea(target.role, q.area) and not hasApproved(q, manager) and not isFinal(q);
    }).size();
    if (pending == 0) {
      Runtime.trap("This manager has no questions waiting on them");
    };
    switch (state.nudges.get(manager)) {
      case (?existing) {
        if (Clock.localDayStart(existing.sentAt, storeInfo.value.timeZone) == today) {
          Runtime.trap("This manager was already nudged today");
        };
      };
      case null {};
    };
    let nudge : OQ.Nudge = {
      manager;
      sender = caller;
      day = today;
      pendingCount = pending;
      sentAt = now;
    };
    state.nudges.add(manager, nudge);
    ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.nudgeSent", null, false, "Nudged " # displayName(target) # " with " # pending.toText() # " questions waiting");
  };

  /// The caller's own nudge alerts, newest first. An alert is present only
  /// while the caller still has questions waiting on them, and its count is the
  /// number still waiting now, not the count recorded when the nudge was sent.
  public func getMyNudges(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    caller : Principal,
  ) : [OQ.NudgeAlert] {
    ignore requireSectionReader(accessGrants, demoState, caller);
    switch (state.nudges.get(caller)) {
      case (?n) {
        let pending = state.questions.values().filter(func(q) {
          isOwner(accessGrants, caller, q.area) and not hasApproved(q, caller) and not isFinal(q);
        }).size();
        if (pending == 0) {
          [];
        } else {
          [{
            senderName = principalName(accessGrants, n.sender);
            pendingCount = pending;
            sentAt = n.sentAt;
          }];
        };
      };
      case null { [] };
    };
  };

  // --- Daily email ---

  /// The full link to the Opening Qs page of this app, so it is clickable in an
  /// email client.
  let openingQuestionsLink : Text = "https://tlcroadieroster.com/opening-questions";

  /// The sender username the transactional email component sends from.
  let emailFromUsername : Text = "no-reply";

  /// True when a grant is a real, non-expired question owner (Kitchen Manager,
  /// Service Manager or Managing Partner) or a real, non-expired Admin. Demo
  /// leaders and expired grants are excluded.
  func isDailyEmailRecipient(grant : Access.AccessGrant) : Bool {
    isActiveRealLeader(grant) and (ownsAnyArea(grant.role) or grant.role == #admin);
  };

  /// The grant's work email from its staff profile, or null when absent/blank.
  func workEmailOf(grant : Access.AccessGrant) : ?Text {
    switch (grant.staffProfile) {
      case (?p) {
        switch (p.workEmail) {
          case (?e) {
            let trimmed = e.trim(#predicate(func(c : Char) : Bool { c.isWhitespace() }));
            if (trimmed.size() > 0) { ?trimmed } else { null };
          };
          case null { null };
        };
      };
      case null { null };
    };
  };

  /// The number of questions needing this person's approval: questions they own
  /// by area, not approved by them, not Final.
  func needsApprovalCount(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    state : State,
    principal : Principal,
  ) : Nat {
    state.questions.values().filter(func(q) {
      isOwner(accessGrants, principal, q.area) and not hasApproved(q, principal) and not isFinal(q);
    }).size();
  };

  /// The number of open suggestion discussions this person is in: open
  /// suggestions on questions they own, or where they commented or replied.
  func openDiscussionCount(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    state : State,
    principal : Principal,
  ) : Nat {
    state.questions.values().filter(func(q) {
      let involved = isOwner(accessGrants, principal, q.area)
        or q.comments.any(func(c) = c.author == principal);
      involved and q.suggestions.any(func(s) = s.state == #open);
    }).size();
  };

  /// The number of questions ready for final (every owner approved, not Final).
  func readyForFinalCount(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    state : State,
  ) : Nat {
    state.questions.values().filter(func(q) = isReadyForFinal(accessGrants, q)).size();
  };

  /// The number of suggestion decisions due: open suggestions whose 48-hour
  /// discussion has ended.
  func decisionsDueCount(state : State, now : Common.Timestamp) : Nat {
    state.questions.values().filter(func(q) = decisionDue(q, now)).size();
  };

  /// The number of suggestions still unreviewed by this person 48 hours after
  /// they were posted, on questions they own.
  func unreviewedSuggestionCount(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    state : State,
    principal : Principal,
    now : Common.Timestamp,
  ) : Nat {
    state.questions.values().filter(func(q) {
      isOwner(accessGrants, principal, q.area) and q.suggestions.any(func(s) {
        s.state == #open
          and s.createdAt + discussionWindowNs <= now
          and not s.reviews.any(func(r) = r.reviewer == principal)
      });
    }).size();
  };

  /// The Finish-by view for the email, counted in store-local calendar days.
  func finishByView(state : State, now : Common.Timestamp, timeZone : Common.TimeZone) : OQ.FinishByView {
    switch (state.finishBy.value.finishBy) {
      case (?day) {
        let todayStart = Clock.localDayStart(now, timeZone);
        let targetStart = Age.localMidnightOfDate(day, timeZone);
        let diffDays = (targetStart - todayStart) / dayNs;
        if (diffDays >= 0) {
          { finishBy = ?day; daysLeft = diffDays.toNat(); daysOverdue = 0 };
        } else {
          { finishBy = ?day; daysLeft = 0; daysOverdue = (-diffDays).toNat() };
        };
      };
      case null { { finishBy = null; daysLeft = 0; daysOverdue = 0 } };
    };
  };

  /// The Admin > Opening Questions daily-email status: when the last daily email
  /// went out and to how many people. Readable by the same roles that may read
  /// the section.
  public func getDailyEmailStatus(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    caller : Principal,
  ) : OQ.DailyEmailStatus {
    ignore requireSectionReader(accessGrants, demoState, caller);
    {
      lastSentAt = state.dailyEmail.lastSentAt;
      lastRecipientCount = state.dailyEmail.lastRecipientCount;
    };
  };

  /// Send the caller's own work email immediately, even when nothing is waiting,
  /// marked as a test (Admin and Managing Partner only). Refused when the caller
  /// has no work email on their staff profile.
  public func sendTestEmail(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    demoState : Common.DemoState,
    state : State,
    storeInfo : StoreInfo,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    _counters : Counters,
    logCounters : LogCounters,
    caller : Principal,
  ) : async () {
    ignore requireSectionReader(accessGrants, demoState, caller);
    requireRealWrite(demoState);
    requireNotReadOnlyViewer(accessGrants, caller);
    requireRealAdmin(accessGrants, demoState, caller);
    let grant = accessGrants.get(caller)
      ?? Runtime.trap("Access denied: caller is not registered");
    let email = workEmailOf(grant)
      ?? Runtime.trap("Add a work email to your staff profile before sending a test");
    // The store day and Finish-by use the real current time, never the demo
    // pretend date, so demo mode cannot shift or repeat a real email.
    let now = Time.now();
    let tz = storeInfo.value.timeZone;
    let needsApproval = needsApprovalCount(accessGrants, state, caller);
    let openDiscussions = openDiscussionCount(accessGrants, state, caller);
    let readyForFinal = if (Auth.isRealManagingPartner(accessGrants, caller)) {
      readyForFinalCount(accessGrants, state);
    } else { 0 };
    let decisionsDue = if (Auth.isRealAdmin(accessGrants, caller)) {
      decisionsDueCount(state, now);
    } else { 0 };
    let unreviewed = unreviewedSuggestionCount(accessGrants, state, caller, now);
    let subject = EmailDigest.subject(storeInfo.value, needsApproval);
    let body = EmailDigest.body(
      storeInfo.value,
      openingQuestionsLink,
      needsApproval,
      openDiscussions,
      readyForFinal,
      decisionsDue,
      unreviewed,
      finishByView(state, now, tz),
      true,
    );
    let result = await EmailClient.sendServiceEmail(emailFromUsername, [email], subject, body);
    switch (result) {
      case (#ok) {
        ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.testEmailSent", null, false, "Test daily email sent to " # displayName(grant));
      };
      case (#err(error)) {
        ignore ChangeLog.record(changeLog, logCounters, caller, "openingQuestion.testEmailFailed", null, false, "Test daily email to " # displayName(grant) # " failed: " # error);
        Runtime.trap("Failed to send test email: " # error);
      };
    };
  };

  /// Run the daily email for the current store day: send each eligible person
  /// their digest at most once per store day, only while the setting is on,
  /// logging each send, skip and failure without the email address. Called by
  /// the timer and safe to call twice on the same day.
  public func runDailyEmail(
    accessGrants : Map.Map<Principal, Access.AccessGrant>,
    _demoState : Common.DemoState,
    state : State,
    storeInfo : StoreInfo,
    changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
    counters : Counters,
    logCounters : LogCounters,
  ) : async () {
    ignore counters;
    if (not state.emailSettings.value.enabled) {
      return;
    };
    // The store day and Finish-by use the real current time, never the demo
    // pretend date, so demo mode cannot shift or repeat a real email.
    let now = Time.now();
    let tz = storeInfo.value.timeZone;
    let today = Clock.localDayStart(now, tz);
    let finishBy = finishByView(state, now, tz);
    let readyForFinal = readyForFinalCount(accessGrants, state);
    let decisionsDue = decisionsDueCount(state, now);
    let recipients = accessGrants.values().filter(isDailyEmailRecipient).toArray();
    var sentCount = 0;
    for (grant in recipients.values()) {
      let principal = grant.principal;
      // At most one email per person per store-local day.
      switch (state.dailyEmail.lastSentDay.get(principal)) {
        case (?day) { if (day == today) { continue } };
        case null {};
      };
      let email = switch (workEmailOf(grant)) {
        case (?e) { e };
        case null {
          ignore ChangeLog.record(changeLog, logCounters, Auth.systemActor(), "openingQuestion.dailyEmailSkipped", null, false, "Skipped " # displayName(grant) # ": no work email");
          continue;
        };
      };
      let needsApproval = needsApprovalCount(accessGrants, state, principal);
      let openDiscussions = openDiscussionCount(accessGrants, state, principal);
      let isMp = grant.role == #managingPartner;
      let isAdmin = grant.role == #admin;
      let myReadyForFinal = if (isMp) { readyForFinal } else { 0 };
      let myDecisionsDue = if (isAdmin or isMp) { decisionsDue } else { 0 };
      let myUnreviewed = unreviewedSuggestionCount(accessGrants, state, principal, now);
      let itemCount = needsApproval + openDiscussions + myReadyForFinal + myDecisionsDue + myUnreviewed;
      if (itemCount == 0) {
        continue;
      };
      let subject = EmailDigest.subject(storeInfo.value, needsApproval);
      let body = EmailDigest.body(
        storeInfo.value,
        openingQuestionsLink,
        needsApproval,
        openDiscussions,
        myReadyForFinal,
        myDecisionsDue,
        myUnreviewed,
        finishBy,
        false,
      );
      let result = await EmailClient.sendServiceEmail(emailFromUsername, [email], subject, body);
      switch (result) {
        case (#ok) {
          state.dailyEmail.lastSentDay.add(principal, today);
          sentCount += 1;
          ignore ChangeLog.record(changeLog, logCounters, Auth.systemActor(), "openingQuestion.dailyEmailSent", null, false, "Daily email sent to " # displayName(grant) # " with " # itemCount.toText() # " items");
        };
        case (#err(error)) {
          ignore ChangeLog.record(changeLog, logCounters, Auth.systemActor(), "openingQuestion.dailyEmailFailed", null, false, "Daily email to " # displayName(grant) # " failed: " # error);
        };
      };
    };
    if (sentCount > 0) {
      state.dailyEmail.lastSentAt := ?now;
      state.dailyEmail.lastRecipientCount := sentCount;
    };
  };
};
