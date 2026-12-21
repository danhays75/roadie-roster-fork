import Runtime "mo:core/Runtime";
module {
  func boom() : () { Runtime.trap("x") };
  public func t() : Bool {
    var ok = true;
    try {
      boom();
    }
    catch e {
      ok := false;
    };
    ok;
  };
};
