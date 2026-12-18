import React, { useCallback, useEffect, useState } from 'react';
import { MessageSquareHeart, Send, Star } from 'lucide-react';
import { CsatRatingRecord, portalOpsApi } from '../api/client';
import { Subscriber, SupportTicket } from '../types';

interface ClientCsatFeedbackCardProps {
  token: string;
  subscriber: Subscriber;
  recentTickets: SupportTicket[];
  onNotify: (msg: string) => void;
}

export const ClientCsatFeedbackCard: React.FC<ClientCsatFeedbackCardProps> = ({
  token,
  subscriber,
  recentTickets,
  onNotify,
}) => {
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [serviceType, setServiceType] =
    useState<CsatRatingRecord['serviceType']>('Support Ticket');
  const [staffRole, setStaffRole] = useState<'Field Engineer' | 'Call Center'>('Field Engineer');
  const [staffName, setStaffName] = useState('Field Engineer Team A');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [myRatings, setMyRatings] = useState<CsatRatingRecord[]>([]);

  const loadMyRatings = useCallback(async () => {
    if (!token) return;
    try {
      const state = await portalOpsApi.getState(token);
      if (state.csatRatings) setMyRatings(state.csatRatings);
    } catch {
      // ignore offline
    }
  }, [token]);

  useEffect(() => {
    void loadMyRatings();
  }, [loadMyRatings]);

  const latestRef = recentTickets[0]?.ticketNo || `SRV-${subscriber.userId}`;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      const prevRec: CsatRatingRecord = {
        id: `csat-${Date.now()}`,
        userId: subscriber.userId,
        subscriberName: subscriber.fullName,
        referenceNo: latestRef,
        serviceType,
        staffName,
        staffRole,
        rating,
        comment: comment.trim() || 'Great service experience.',
        createdAt: new Date().toISOString(),
      };
      setMyRatings((prev) => [prevRec, ...prev]);
      setComment('');
      onNotify(`Thank you! Your ${rating}-star rating for ${staffName} was saved (preview).`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await portalOpsApi.submitCsatRating(token, {
        referenceNo: latestRef,
        serviceType,
        staffName,
        staffRole,
        rating,
        comment: comment.trim() || 'Rated via client portal.',
      });
      setMyRatings(res.csatRatings);
      setComment('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to submit rating');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <MessageSquareHeart className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-bold text-slate-100">
              Rate Your Recent Support or Technician Visit (CSAT)
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Your feedback directly builds our monthly Field Engineer & Call Center service quality scorecard.
          </p>
        </div>
        <span className="font-mono text-[11px] text-slate-400">Ref: {latestRef}</span>
      </div>

      <form onSubmit={handleSubmit} className="mt-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Service rating">
            {([1, 2, 3, 4, 5] as const).map((star) => {
              const filled = (hoverRating || rating) >= star;
              return (
                <button
                  key={star}
                  type="button"
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  onClick={() => setRating(star)}
                  className="rounded p-1 transition-transform hover:scale-110"
                  aria-label={`${star} stars`}
                >
                  <Star
                    className={`h-6 w-6 ${
                      filled ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                    }`}
                  />
                </button>
              );
            })}
            <span className="ml-2 font-mono text-xs font-bold text-amber-300 tabular-nums">
              {rating} / 5
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={serviceType}
              onChange={(e) =>
                setServiceType(e.target.value as CsatRatingRecord['serviceType'])
              }
              className="rounded-md border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="Support Ticket">Support Ticket</option>
              <option value="Fiber Repair">Fiber Repair</option>
              <option value="New Installation">New Installation</option>
            </select>

            <select
              value={`${staffRole}|${staffName}`}
              onChange={(e) => {
                const [r, n] = e.target.value.split('|');
                setStaffRole(r as 'Field Engineer' | 'Call Center');
                setStaffName(n);
              }}
              className="rounded-md border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="Field Engineer|Field Engineer Team A">Field Engineer Team A</option>
              <option value="Field Engineer|Mirpur Optical Squad">Mirpur Optical Squad</option>
              <option value="Call Center|Call Center Desk">Call Center Desk</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            maxLength={240}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share a quick comment about speed, technician behavior, or fix quality..."
            className="min-w-[220px] flex-1 rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-200 placeholder-slate-500"
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-500 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{submitting ? 'Submitting...' : 'Submit Rating'}</span>
          </button>
        </div>
      </form>

      {myRatings.length > 0 && (
        <div className="mt-3 space-y-1.5 border-t border-slate-800 pt-3">
          <div className="font-mono text-[10px] font-bold uppercase text-slate-400">
            Your Submitted Service Ratings ({myRatings.length})
          </div>
          {myRatings.slice(0, 3).map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-800 bg-[#080d18] px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <span className="font-semibold text-slate-100">{item.staffName}</span>
                <span className="mx-1.5 text-slate-600">·</span>
                <span className="text-slate-400">{item.serviceType}</span>
                <div className="truncate text-[11px] text-slate-400">{item.comment}</div>
              </div>
              <span className="font-mono font-bold text-amber-400 whitespace-nowrap tabular-nums">
                {'★'.repeat(item.rating)} ({item.rating}/5)
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
