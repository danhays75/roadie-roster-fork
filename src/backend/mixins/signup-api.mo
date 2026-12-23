import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Common "../types/common";
import Signup "../types/signup";
import Roadie "../types/roadie";
import Store "../types/store";
import Access "../types/access";
import SignupLib "../lib/signup";

mixin (
  accessGrants : Map.Map<Principal, Access.AccessGrant>,
  signups : Map.Map<Common.SignupId, Signup.SignupSubmission>,
  roadies : Map.Map<Common.RoadieId, Roadie.Roadie>,
  positions : Map.Map<Common.PositionId, Store.Position>,
  schedule : Map.Map<Common.EventId, Store.ScheduleEvent>,
  storeInfo : { var value : Store.StoreInfo },
  changeLog : Map.Map<Common.ChangeLogId, Roadie.ChangeLogEntry>,
  counters : SignupLib.Counters,
  demoState : Common.DemoState,
) {
  /// Submit a new sign-up from the kiosk (Kiosk, Store Manager or Admin only).
  public shared ({ caller }) func submitSignup(
    profile : Roadie.RoadieProfile,
    photo : ?Common.PhotoRef,
    photoOriginal : ?Common.PhotoRef,
    thumbnail : ?Common.PhotoRef,
    signature : ?Common.SignatureRef,
    contactSet : Roadie.ContactSet,
    ppClassEventId : ?Common.EventId,
    isHourly : Bool,
  ) : async Common.SignupId {
    SignupLib.submitSignup(accessGrants, demoState, signups, roadies, schedule, counters, storeInfo.value, caller, profile, photo, photoOriginal, thumbnail, signature, contactSet, ppClassEventId, isHourly);
  };

  /// Attach the cropped photo to an already-submitted sign-up (Kiosk, Store
  /// Manager or Admin only). Accepts only the photo bytes. Logged.
  public shared ({ caller }) func attachSignupPhoto(id : Common.SignupId, photo : Common.PhotoRef) : async () {
    SignupLib.attachSignupPhoto(accessGrants, demoState, signups, changeLog, counters, caller, id, photo);
  };

  /// Attach the full-size original photo to an already-submitted sign-up
  /// (Kiosk, Store Manager or Admin only). Accepts only the original bytes.
  /// Logged.
  public shared ({ caller }) func attachSignupOriginal(id : Common.SignupId, photoOriginal : Common.PhotoRef) : async () {
    SignupLib.attachSignupOriginal(accessGrants, demoState, signups, changeLog, counters, caller, id, photoOriginal);
  };

  /// Attach the thumbnail to an already-submitted sign-up (Kiosk, Store Manager
  /// or Admin only). Accepts only the thumbnail bytes. Logged.
  public shared ({ caller }) func attachSignupThumbnail(id : Common.SignupId, thumbnail : Common.PhotoRef) : async () {
    SignupLib.attachSignupThumbnail(accessGrants, demoState, signups, changeLog, counters, caller, id, thumbnail);
  };

  /// Mark a pending sign-up "photo missing" after the kiosk's photo attach
  /// failed after retrying (Kiosk, Store Manager or Admin only). Logged.
  public shared ({ caller }) func markSignupPhotoMissing(id : Common.SignupId) : async () {
    SignupLib.markSignupPhotoMissing(accessGrants, demoState, signups, changeLog, counters, caller, id);
  };

  /// List pending sign-up submissions (Admin/Store Manager only).
  public query ({ caller }) func listPendingSignups() : async [Signup.SignupSubmission] {
    SignupLib.listPendingSignups(accessGrants, demoState, signups, caller);
  };

  /// Read one submission (Admin/Store Manager only).
  public query ({ caller }) func getSignup(id : Common.SignupId) : async ?Signup.SignupSubmission {
    SignupLib.getSignup(accessGrants, demoState, signups, caller, id);
  };

  /// Read a pending submission's photo bytes by id (Admin/Store Manager only).
  /// Returns null when the submission has no photo.
  public query ({ caller }) func getSignupPhoto(id : Common.SignupId) : async ?Common.PhotoRef {
    SignupLib.getSignupPhoto(accessGrants, demoState, signups, caller, id);
  };

  /// Read a pending submission's thumbnail bytes by id (Admin/Store Manager
  /// only). Same access rule as `getSignupPhoto`. Returns null when the
  /// submission has no thumbnail.
  public query ({ caller }) func getSignupThumbnail(id : Common.SignupId) : async ?Common.PhotoRef {
    SignupLib.getSignupThumbnail(accessGrants, demoState, signups, caller, id);
  };

  /// Set a pending submission's thumbnail (Managing Partner or Admin only),
  /// made from the submission's current cropped photo. Logged.
  public shared ({ caller }) func setSignupThumbnail(id : Common.SignupId, thumbnail : Common.PhotoRef) : async () {
    SignupLib.setSignupThumbnail(accessGrants, demoState, signups, changeLog, counters, caller, id, thumbnail);
  };

  /// Find duplicate cards matching a submission (Admin/Store Manager only).
  /// Each match names the matched roadie and their main position.
  public query ({ caller }) func findDuplicates(id : Common.SignupId) : async [Signup.DuplicateMatch] {
    SignupLib.findDuplicates(accessGrants, demoState, signups, roadies, positions, caller, id);
  };

  /// Approve a submission (Admin/Store Manager only).
  public shared ({ caller }) func approveSignup(
    id : Common.SignupId,
    decision : Signup.ApprovalDecision,
    signature : Common.SignatureRef,
  ) : async Common.RoadieId {
    SignupLib.approveSignup(accessGrants, demoState, signups, roadies, positions, schedule, storeInfo, changeLog, counters, caller, id, decision, signature);
  };

  /// Reject a pending submission (Admin/Store Manager only).
  public shared ({ caller }) func rejectSignup(id : Common.SignupId) : async () {
    SignupLib.rejectSignup(accessGrants, demoState, signups, changeLog, counters, caller, id);
  };

  /// Edit a pending sign-up's answers (Managing Partner only). Works only while
  /// the sign-up is still pending; keeps the photo and the roadie's signature,
  /// and accepts an optional replacement photo.
  public shared ({ caller }) func updatePendingSignup(
    id : Common.SignupId,
    profile : Roadie.RoadieProfile,
    contactSet : Roadie.ContactSet,
    photo : ?Common.PhotoRef,
    thumbnail : ?Common.PhotoRef,
  ) : async () {
    SignupLib.updatePendingSignup(accessGrants, demoState, signups, changeLog, counters, caller, id, profile, contactSet, photo, thumbnail);
  };
};
