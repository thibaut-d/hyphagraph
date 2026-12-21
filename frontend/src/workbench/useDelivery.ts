import { useEffect, useState } from 'react';
import { deliveryPlan, type Preferences } from './subscriptions';
import type { Follow, FollowedCard } from './cardFollowing';

export interface SubscriptionControl {
  preferences: Preferences;
  direct: Follow[];
  save: (value: Preferences) => void;
  simulate?: () => void;
  time?: number;
  advance: (at: number) => void;
  issue?: number;
  select: (at?: number) => void;
}

export function useDelivery(cards: FollowedCard[], control?: SubscriptionControl) {
  const [now, setNow] = useState(Date.now);
  const simulated = control?.time;
  const plan = deliveryPlan(
    cards,
    control?.preferences.weekday,
    simulated ?? now,
    simulated === undefined ? control?.preferences.changedAt : undefined,
  );
  const { next } = plan;
  useEffect(() => {
    if (simulated !== undefined || next === undefined) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(0, next - Date.now()));
    return () => window.clearTimeout(timer);
  }, [next, simulated]);
  return plan;
}
