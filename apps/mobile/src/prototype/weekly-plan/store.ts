// PROTOTYPE (#35), not for main. The in-memory Weekly Plan every phone variant drives.
import { useState } from 'react';
import {
  addDays,
  generate,
  RANK,
  sampleActivePlan,
  sampleDraft,
  swapFor,
  TODAY,
  type Plan,
  type Visit,
} from './data';

export type Scenario = 'none' | 'active';

export function useStore() {
  const [scenario, setScenarioState] = useState<Scenario>('active');
  const [plan, setPlan] = useState<Plan | null>(sampleActivePlan);
  const [draft, setDraft] = useState<Visit[]>(sampleDraft);
  const [refusal, setRefusal] = useState<string | null>(null);

  const overlaps = plan !== null && addDays(plan.start, 6) >= TODAY;

  return {
    scenario,
    plan,
    draft,
    refusal,
    setScenario(next: Scenario) {
      setScenarioState(next);
      setPlan(next === 'active' ? sampleActivePlan() : null);
      setDraft(sampleDraft());
      setRefusal(null);
    },
    setVisit(date: string, visit: Visit | null) {
      setDraft((visits) => {
        const others = visits.filter((existing) => existing.date !== date);
        return visit ? [...others, visit].sort((a, b) => a.date.localeCompare(b.date)) : others;
      });
    },
    /** Refused while a plan covers any of the next 7 days. Rebuilding is offered on the web. */
    createPlan() {
      if (overlaps) {
        setRefusal(
          `This week's Weekly Plan runs until ${addDays(plan!.start, 6)}. Save a Round on the web to rebuild it.`,
        );
        return false;
      }
      setPlan(generate(TODAY, draft, RANK));
      setScenarioState('active');
      return true;
    },
    dismissRefusal() {
      setRefusal(null);
    },
    swap(sessionId: string, itemId: string) {
      setPlan(
        (current) =>
          current && {
            ...current,
            sessions: current.sessions.map((session) => {
              if (session.id !== sessionId) return session;
              const taken = session.items.flatMap((item) =>
                item.kind === 'game' ? [item.name] : [],
              );
              return {
                ...session,
                items: session.items.map((item) =>
                  item.id === itemId && item.kind === 'game'
                    ? (swapFor(item, session.facilities, taken) ?? item)
                    : item,
                ),
              };
            }),
          },
      );
    },
    start(sessionId: string) {
      setPlan(
        (current) =>
          current && {
            ...current,
            sessions: current.sessions.map((session) =>
              session.id === sessionId ? { ...session, status: 'in_progress' } : session,
            ),
          },
      );
    },
  };
}

export type Store = ReturnType<typeof useStore>;
