import Common "common";
import Roadie "roadie";

module {
  /// A kiosk sign-up submission awaiting manager approval. The photo and the
  /// roadie's drawn signature are real platform file-storage references; the
  /// signature also lives in the contact set. Date of birth, phone and
  /// emergency contact are no longer collected; the two age answers replace
  /// the date-of-birth age check.
  public type SignupSubmission = {
    id : Common.SignupId;
    submittedAt : Common.Timestamp;
    profile : Roadie.RoadieProfile;
    photo : ?Common.PhotoRef;
    /// The uncropped original photo, kept so the current photo can be
    /// re-cropped later. Null for records that never had a crop; their original
    /// is simply the current photo.
    photoOriginal : ?Common.PhotoRef;
    /// A small square JPEG thumbnail (320 x 320 px, quality 0.75) made from the
    /// cropped photo at the kiosk, so the approvals list can show a photo
    /// without loading the full bytes. Null until a thumbnail is made. Never
    /// returned by the list query.
    thumbnail : ?Common.PhotoRef;
    /// Demo-only photo URL, set on seeded demo sign-ups so the approval card can
    /// show an applicant photo when there is no stored kiosk photo. Null for
    /// real sign-ups.
    demoPhotoUrl : ?Text;
    signature : ?Common.SignatureRef;
    contactSet : Roadie.ContactSet;
    status : SignupStatus;
    /// The P&P class the applicant picked at the kiosk, or null when none was
    /// picked (or no upcoming class existed). Copied to the roadie on approval.
    ppClassEventId : ?Common.EventId;
    /// True when this submission is a demo record. Demo sign-ups are invisible
    /// while demo mode is off.
    isDemo : Bool;
    /// Whether the applicant is an hourly employee. Only an hourly hire is
    /// issued a roadie number; a non-hourly hire never receives one and never
    /// advances the sequence. Defaults to true for existing submissions.
    isHourly : Bool;
    /// True when the kiosk reported that a photo attach failed after retrying,
    /// so the manager sees "photo missing" in Approvals and can add the photo
    /// there. Cleared when a photo is successfully attached or replaced later.
    /// False for every existing submission.
    photoMissing : Bool;
  };

  /// The approval state of a submission.
  public type SignupStatus = {
    #pending;
    #approved : Common.RoadieId;
    #rejected;
  };

  /// A duplicate match found during approval review. `name` and
  /// `mainPositionName` describe the matched roadie so the UI can name them
  /// without showing a raw id; `matchedOn` is "email" (phone is no longer
  /// collected, so only email can match).
  public type DuplicateMatch = {
    roadieId : Common.RoadieId;
    name : Text;
    mainPositionName : Text;
    matchedOn : Text;
    archived : Bool;
    /// The matched roadie's demo-only photo URL, so the Possible duplicates box
    /// can show a demo roadie's photo. Null for real roadies.
    demoPhotoUrl : ?Text;
  };

  /// The manager's approval decision for a submission.
  public type ApprovalDecision = {
    mainPositionId : Common.PositionId;
    secondPositionId : ?Common.PositionId;
    crewId : ?Common.CrewId;
    orientationEventId : ?Common.EventId;
    /// The P&P class the manager sets or changes at approval. Null keeps the
    /// applicant's kiosk pick; a manager may overbook a full class.
    ppClassEventId : ?Common.EventId;
    startDate : ?Common.DateOnly;
    /// Whether the hire is hourly. Null keeps the applicant's kiosk answer; a
    /// manager may set it at approval. Only an hourly hire is issued a roadie
    /// number.
    isHourly : ?Bool;
  };
};
