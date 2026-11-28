import type { Comment, Suggestion, SuggestionReviewStatus } from "@/backend";
import { ReviewChoice, SuggestionClosure, SuggestionState } from "@/backend";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/hooks/useI18n";
import { formatTimestamp } from "@/lib/format";
import {
  OQ_LIMITS,
  discussionTimeLeft,
  isDiscussionOpen,
} from "@/lib/openingQuestions";
import { cn } from "@/lib/utils";
import { Check, MessageSquare, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { useState } from "react";

/**
 * A character counter plus an over-limit message for one field. The textarea
 * itself carries `maxLength`, so the cap is enforced as the person types; this
 * makes the limit visible and explains why a save is blocked.
 */
export function LengthHint({
  value,
  max,
  ocid,
}: {
  value: string;
  max: number;
  ocid: string;
}) {
  const { t } = useI18n();
  const over = value.length > max;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span
        data-ocid={`${ocid}.counter`}
        className={cn(
          "font-mono text-[11px] tabular-nums",
          over ? "font-semibold text-destructive" : "text-muted-foreground",
        )}
      >
        {t("oq.length.counter", { count: value.length, max })}
      </span>
      {over && (
        <span
          data-ocid={`${ocid}.too_long`}
          role="alert"
          className="text-[11px] font-medium text-destructive"
        >
          {t("oq.length.tooLong", { max })}
        </span>
      )}
    </div>
  );
}

/** The copy key for a review choice's label. */
function choiceLabelKey(choice: ReviewChoice): string {
  return choice === "support" ? "oq.review.support" : "oq.review.dontSupport";
}

/** The copy key for a closed suggestion's outcome. */
function closureLabelKey(closure: SuggestionClosure): string {
  return closure === SuggestionClosure.incorporated
    ? "oq.review.incorporated"
    : "oq.review.notAdopted";
}

/**
 * The review status of one suggestion: which assigned managers have reviewed
 * it with their Support / Don't support choice (or as Worked in) and which are
 * still pending. Renders nothing when the question has no assigned managers.
 */
function ReviewStatus({
  reviewers,
  pendingCount,
  workedIn,
}: {
  reviewers: SuggestionReviewStatus[];
  pendingCount: bigint;
  workedIn: boolean;
}) {
  const { t } = useI18n();
  if (reviewers.length === 0) return null;
  return (
    <div
      data-ocid="oq.review.status"
      className="mt-2 space-y-1 rounded-md border border-border bg-card/60 p-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-display text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {t("oq.review.title")}
        </span>
        {pendingCount > 0n && (
          <span
            data-ocid="oq.review.pending_count"
            className="rounded-full bg-destructive/10 px-2 py-0.5 font-display text-[11px] font-semibold uppercase tracking-wider tabular-nums text-destructive"
          >
            {t("oq.review.pendingCount", { count: Number(pendingCount) })}
          </span>
        )}
      </div>
      <ul className="space-y-1">
        {reviewers.map((reviewer) => (
          <li
            key={reviewer.manager.toText()}
            data-ocid="oq.review.reviewer"
            className="flex flex-wrap items-center gap-1.5 text-xs"
          >
            <span className="font-medium text-foreground">
              {reviewer.displayName}
            </span>
            {reviewer.reviewed && reviewer.choice ? (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold",
                  reviewer.choice === "support"
                    ? "bg-success/10 text-success"
                    : "bg-destructive/10 text-destructive",
                )}
              >
                {reviewer.choice === "support" ? (
                  <ThumbsUp className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ThumbsDown className="h-3 w-3" aria-hidden="true" />
                )}
                {t(choiceLabelKey(reviewer.choice))}
              </span>
            ) : workedIn ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 font-semibold text-success">
                <Check className="h-3 w-3" aria-hidden="true" />
                {t("oq.review.workedIn")}
              </span>
            ) : (
              <span
                data-ocid="oq.review.pending"
                className="rounded-full bg-muted px-2 py-0.5 font-medium text-muted-foreground"
              >
                {t("oq.review.pending", { name: reviewer.displayName })}
              </span>
            )}
            {reviewer.reviewed && reviewer.comment && (
              <span className="w-full whitespace-pre-wrap break-words text-muted-foreground">
                {reviewer.comment}
              </span>
            )}
            {reviewer.reviewed && reviewer.reviewedAt !== undefined && (
              <span className="w-full text-[11px] text-muted-foreground">
                {formatTimestamp(reviewer.reviewedAt)}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The caller's own review form on a pending suggestion: a required Support /
 * Don't support choice and a required comment, saving through the review
 * endpoint. A manager who already reviewed sees their saved choice and comment
 * prefilled and can update them. A missing choice or comment shows a clear
 * inline message instead of saving.
 */
function ReviewForm({
  suggestionId,
  myReview,
  isPending,
  onSubmit,
}: {
  suggestionId: bigint;
  myReview?: SuggestionReviewStatus;
  isPending: boolean;
  onSubmit: (
    suggestionId: bigint,
    choice: ReviewChoice,
    comment: string,
  ) => void;
}) {
  const { t } = useI18n();
  const [choice, setChoice] = useState<ReviewChoice | null>(
    myReview?.choice ?? null,
  );
  const [comment, setComment] = useState(myReview?.comment ?? "");
  const [error, setError] = useState<string | null>(null);

  const tooLong = comment.length > OQ_LIMITS.comment;
  const editing = myReview?.reviewed === true;

  const submit = () => {
    if (!choice) {
      setError(t("oq.review.missingChoice"));
      return;
    }
    if (!comment.trim()) {
      setError(t("oq.review.missingComment"));
      return;
    }
    if (tooLong) return;
    setError(null);
    onSubmit(suggestionId, choice, comment.trim());
  };

  return (
    <div
      data-ocid="oq.review.form"
      className="mt-2 space-y-2 rounded-md border border-primary/30 bg-primary/5 p-3"
    >
      <p className="font-display text-[11px] font-semibold uppercase tracking-wider text-primary">
        {t("oq.review.formTitle")}
      </p>
      <p className="text-xs text-muted-foreground">{t("oq.review.formHint")}</p>
      <div
        role="radiogroup"
        aria-label={t("oq.review.choiceLabel")}
        className="flex flex-wrap gap-2"
      >
        <Button
          type="button"
          size="sm"
          variant={choice === "support" ? "default" : "outline"}
          aria-pressed={choice === "support"}
          className="touch-target"
          data-ocid="oq.review.support_button"
          onClick={() => {
            setChoice(ReviewChoice.support);
            setError(null);
          }}
        >
          <ThumbsUp className="h-4 w-4" aria-hidden="true" />
          {t("oq.review.support")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={choice === "dontSupport" ? "default" : "outline"}
          aria-pressed={choice === "dontSupport"}
          className="touch-target"
          data-ocid="oq.review.dont_support_button"
          onClick={() => {
            setChoice(ReviewChoice.dontSupport);
            setError(null);
          }}
        >
          <ThumbsDown className="h-4 w-4" aria-hidden="true" />
          {t("oq.review.dontSupport")}
        </Button>
      </div>
      <Textarea
        value={comment}
        maxLength={OQ_LIMITS.comment}
        onChange={(e) => {
          setComment(e.target.value);
          setError(null);
        }}
        placeholder={t("oq.review.commentPlaceholder")}
        aria-label={t("oq.review.commentLabel")}
        data-ocid="oq.review.comment_input"
        className="min-h-16"
      />
      <LengthHint
        value={comment}
        max={OQ_LIMITS.comment}
        ocid="oq.review.comment"
      />
      {error && (
        <p
          data-ocid="oq.review.error_state"
          role="alert"
          className="text-xs font-medium text-destructive"
        >
          {error}
        </p>
      )}
      <Button
        type="button"
        size="sm"
        className="touch-target"
        data-ocid="oq.review.submit_button"
        disabled={isPending || tooLong}
        onClick={submit}
      >
        {isPending
          ? t("oq.review.saving")
          : editing
            ? t("oq.review.update")
            : t("oq.review.submit")}
      </Button>
    </div>
  );
}

/**
 * The discussion block for a question: the suggestions with their 48-hour
 * discussion windows, manager reviews, replies and the plain comments. The
 * caller owns the mutations and passes them in, so this block stays
 * presentational and can be reused by the page and the admin panel.
 *
 * A pending suggestion carries the assigned managers' review status, the
 * caller's own review form when they are an assigned manager, a Worked in
 * action, and Accept / Decline. Once closed it shows its outcome. Replies are
 * accepted only while a suggestion is still pending.
 */
export function DiscussionBlock({
  suggestions,
  comments,
  canPost,
  onReply,
  onComment,
  onDecide,
  onReview,
  onWorkedIn,
  canDecide,
  canAccept = true,
  canReview = false,
  canWorkIn = false,
  myPrincipal,
  reviewStatusFor,
  isPending,
  isLoading,
  isError,
  onRetry,
  className,
  ocid,
}: {
  suggestions: Suggestion[];
  comments: Comment[];
  canPost: boolean;
  onReply: (suggestionId: bigint, text: string) => void;
  onComment: (text: string) => void;
  onDecide?: (suggestionId: bigint, accept: boolean) => void;
  onReview?: (
    suggestionId: bigint,
    choice: ReviewChoice,
    comment: string,
  ) => void;
  onWorkedIn?: (suggestionId: bigint) => void;
  canDecide?: boolean;
  /** Whether Accept is allowed; the backend refuses it on a Final question. */
  canAccept?: boolean;
  /** Whether the caller is an assigned manager who may review. */
  canReview?: boolean;
  /** Whether the caller may close a suggestion as Worked in. */
  canWorkIn?: boolean;
  /** The caller's own principal, to find their review. */
  myPrincipal?: string;
  /** The review summary for one suggestion, when the list carries it. */
  reviewStatusFor?: (suggestionId: bigint) => {
    reviewers: SuggestionReviewStatus[];
    pendingCount: bigint;
  } | null;
  isPending?: boolean;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  className?: string;
  ocid?: string;
}) {
  const { t } = useI18n();
  const [comment, setComment] = useState("");
  const [replyTo, setReplyTo] = useState<bigint | null>(null);
  const [reply, setReply] = useState("");

  const commentTooLong = comment.length > OQ_LIMITS.comment;
  const replyTooLong = reply.length > OQ_LIMITS.reply;

  const submitComment = () => {
    const text = comment.trim();
    if (!text || commentTooLong) return;
    setComment("");
    onComment(text);
  };

  const submitReply = (suggestionId: bigint) => {
    const text = reply.trim();
    if (!text || replyTooLong) return;
    setReply("");
    setReplyTo(null);
    onReply(suggestionId, text);
  };

  return (
    <section
      data-ocid={ocid}
      className={cn("space-y-4 border-t border-border pt-4", className)}
    >
      <h3 className="flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-wider text-foreground">
        <MessageSquare className="h-4 w-4 text-primary" aria-hidden="true" />
        {t("oq.discussion.title")}
      </h3>

      {isLoading ? (
        <div data-ocid="oq.discussion.loading_state" className="space-y-2">
          {Array.from(
            { length: 2 },
            (_, i) => `oq-discussion-skeleton-${i}`,
          ).map((id) => (
            <Skeleton key={id} className="h-16 w-full rounded-md" />
          ))}
          <p className="text-sm text-muted-foreground">
            {t("oq.discussion.loading")}
          </p>
        </div>
      ) : isError ? (
        <div
          data-ocid="oq.discussion.error_state"
          className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-center"
        >
          <p className="text-sm text-foreground">{t("oq.discussion.error")}</p>
          {onRetry && (
            <Button
              type="button"
              variant="outline"
              className="touch-target mt-3"
              data-ocid="oq.discussion.retry_button"
              onClick={onRetry}
            >
              {t("oq.discussion.retry")}
            </Button>
          )}
        </div>
      ) : (
        <>
          {suggestions.length === 0 && comments.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {t("oq.discussion.empty")}
            </p>
          )}

          {suggestions.length > 0 && (
            <ul className="space-y-3">
              {suggestions.map((suggestion) => {
                const open = isDiscussionOpen(suggestion.discussionEndsAt);
                // A pending suggestion stays decidable until it is accepted or
                // declined; the 48-hour window only drives the countdown.
                const pending = suggestion.state === SuggestionState.open;
                const workedIn = suggestion.workedInAt !== undefined;
                const replies = comments.filter(
                  (c) => c.suggestionId === suggestion.id,
                );
                const status = reviewStatusFor?.(suggestion.id) ?? null;
                const myReview = myPrincipal
                  ? status?.reviewers.find(
                      (r) => r.manager.toText() === myPrincipal,
                    )
                  : undefined;
                return (
                  <li
                    key={suggestion.id.toString()}
                    className="rounded-lg border border-border bg-muted/40 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {t("oq.discussion.suggestion")}
                      </span>
                      <span
                        data-ocid="oq.discussion.state"
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider",
                          suggestion.state === SuggestionState.accepted
                            ? "bg-accent text-accent-foreground"
                            : suggestion.state === SuggestionState.declined
                              ? "bg-muted text-muted-foreground"
                              : open
                                ? "bg-primary/10 text-primary"
                                : "bg-muted text-muted-foreground",
                        )}
                      >
                        {suggestion.state === SuggestionState.accepted
                          ? t("oq.discussion.accepted")
                          : suggestion.state === SuggestionState.declined
                            ? t("oq.discussion.declined")
                            : open
                              ? t("oq.discussion.openFor", {
                                  time: discussionTimeLeft(
                                    suggestion.discussionEndsAt,
                                  ),
                                })
                              : t("oq.discussion.closed")}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap break-words text-sm text-foreground">
                      {suggestion.proposedAnswer}
                    </p>
                    {suggestion.note && (
                      <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">
                        {suggestion.note}
                      </p>
                    )}

                    {!pending && suggestion.closure && (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <p
                          data-ocid="oq.discussion.closure"
                          className="inline-flex items-center gap-1.5 rounded-full bg-card px-2.5 py-1 font-display text-[11px] font-semibold uppercase tracking-wider text-foreground"
                        >
                          {suggestion.closure ===
                          SuggestionClosure.incorporated ? (
                            <Check
                              className="h-3 w-3 text-success"
                              aria-hidden="true"
                            />
                          ) : (
                            <X
                              className="h-3 w-3 text-destructive"
                              aria-hidden="true"
                            />
                          )}
                          {t(closureLabelKey(suggestion.closure))}
                        </p>
                        {suggestion.decidedAt !== undefined && (
                          <span className="text-[11px] text-muted-foreground">
                            {formatTimestamp(suggestion.decidedAt)}
                          </span>
                        )}
                      </div>
                    )}

                    {status && (
                      <ReviewStatus
                        reviewers={status.reviewers}
                        pendingCount={status.pendingCount}
                        workedIn={workedIn}
                      />
                    )}

                    {replies.length > 0 && (
                      <ul className="mt-2 space-y-1 border-l-2 border-border pl-3">
                        {replies.map((r) => (
                          <li
                            key={r.id.toString()}
                            className="whitespace-pre-wrap break-words text-sm text-foreground"
                          >
                            {r.text}
                          </li>
                        ))}
                      </ul>
                    )}

                    {canPost && pending && (
                      <div className="mt-2">
                        {replyTo === suggestion.id ? (
                          <div className="space-y-2">
                            <Textarea
                              value={reply}
                              maxLength={OQ_LIMITS.reply}
                              onChange={(e) => setReply(e.target.value)}
                              placeholder={t("oq.discussion.replyPlaceholder")}
                              aria-label={t("oq.discussion.replyPlaceholder")}
                              data-ocid="oq.discussion.reply_input"
                              className="min-h-16"
                            />
                            <LengthHint
                              value={reply}
                              max={OQ_LIMITS.reply}
                              ocid="oq.discussion.reply"
                            />
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                size="sm"
                                className="touch-target"
                                data-ocid="oq.discussion.reply_submit_button"
                                disabled={
                                  isPending || !reply.trim() || replyTooLong
                                }
                                onClick={() => submitReply(suggestion.id)}
                              >
                                {t("oq.discussion.reply")}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="touch-target"
                                data-ocid="oq.discussion.reply_cancel_button"
                                onClick={() => {
                                  setReply("");
                                  setReplyTo(null);
                                }}
                              >
                                {t("oq.discussion.cancel")}
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="touch-target"
                            data-ocid="oq.discussion.reply_open_button"
                            onClick={() => {
                              setReply("");
                              setReplyTo(suggestion.id);
                            }}
                          >
                            {t("oq.discussion.reply")}
                          </Button>
                        )}
                      </div>
                    )}

                    {canPost && !pending && (
                      <p
                        data-ocid="oq.discussion.reply_closed"
                        className="mt-2 text-xs text-muted-foreground"
                      >
                        {t("oq.discussion.replyClosed")}
                      </p>
                    )}

                    {canReview && pending && onReview && (
                      <ReviewForm
                        suggestionId={suggestion.id}
                        myReview={myReview}
                        isPending={isPending === true}
                        onSubmit={onReview}
                      />
                    )}

                    {canWorkIn && pending && onWorkedIn && (
                      <div className="mt-2 space-y-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="touch-target"
                          data-ocid="oq.review.worked_in_button"
                          disabled={isPending}
                          onClick={() => onWorkedIn(suggestion.id)}
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                          {t("oq.review.workedInButton")}
                        </Button>
                        <p className="text-xs text-muted-foreground">
                          {t("oq.review.workedInHint")}
                        </p>
                      </div>
                    )}

                    {canDecide && pending && onDecide && (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          className="touch-target"
                          data-ocid="oq.discussion.accept_button"
                          disabled={isPending || !canAccept}
                          onClick={() => onDecide(suggestion.id, true)}
                        >
                          {t("oq.discussion.accept")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="touch-target"
                          data-ocid="oq.discussion.decline_button"
                          disabled={isPending}
                          onClick={() => onDecide(suggestion.id, false)}
                        >
                          {t("oq.discussion.decline")}
                        </Button>
                        {!canAccept && (
                          <span
                            data-ocid="oq.discussion.accept_locked"
                            className="text-xs text-muted-foreground"
                          >
                            {t("oq.card.reopenToChange")}
                          </span>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {comments.filter((c) => c.suggestionId === undefined).length > 0 && (
            <ul className="space-y-1">
              {comments
                .filter((c) => c.suggestionId === undefined)
                .map((c) => (
                  <li
                    key={c.id.toString()}
                    className="whitespace-pre-wrap break-words text-sm text-foreground"
                  >
                    {c.text}
                  </li>
                ))}
            </ul>
          )}

          {canPost && (
            <div className="space-y-2">
              <Textarea
                value={comment}
                maxLength={OQ_LIMITS.comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={t("oq.discussion.commentPlaceholder")}
                aria-label={t("oq.discussion.commentPlaceholder")}
                data-ocid="oq.discussion.comment_input"
                className="min-h-16"
              />
              <LengthHint
                value={comment}
                max={OQ_LIMITS.comment}
                ocid="oq.discussion.comment"
              />
              <Button
                type="button"
                size="sm"
                className="touch-target"
                data-ocid="oq.discussion.comment_submit_button"
                disabled={isPending || !comment.trim() || commentTooLong}
                onClick={submitComment}
              >
                {t("oq.discussion.comment")}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
