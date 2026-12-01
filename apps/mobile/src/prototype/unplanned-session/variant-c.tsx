// PROTOTYPE (#29) variant C — "Session first, setup in a sheet".
// Opening Practise now generates at once from the last setup. The setup is a one-line summary that
// opens a BottomSheet with the controls and the live split; Apply regenerates. Session Items are
// grouped into one card per Facility ("stations"), so the walk between areas is the structure.

import { BottomSheet, Button, Skeleton, Spinner } from 'heroui-native';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Icon } from '@/components/icons';
import { fonts } from '@/lib/theme';
import { DETAILS } from './details';
import {
  alternatives,
  CAT_NAME,
  fakeGenerate,
  FACILITY_NAME,
  FACILITY_SHORT,
  split,
  swap,
  usedMinutes,
  type FacilityKey,
  type Item,
  type Plan,
  type Setup,
} from './data';
import {
  BallCapChips,
  CatBadge,
  FacilityToggles,
  firstSetup,
  GroundChips,
  LevelMeter,
  MinutesSlider,
  NoConnection,
  setupActions,
  SkipNotes,
  SplitBar,
  StartedNote,
  T,
  useColors,
  type VariantProps,
} from './parts';

export const name = 'Session first, setup in a sheet';

export function VariantC({ grounds, online }: VariantProps) {
  const [setup, setSetup] = useState<Setup>(() => firstSetup(grounds));
  const [draft, setDraft] = useState<Setup | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [seed, setSeed] = useState(0);
  const [swapping, setSwapping] = useState<Item | null>(null);
  const [started, setStarted] = useState(false);
  const c = useColors();
  const ground = grounds.find((g) => g.id === setup.groundId);

  const run = (next: Setup, nextSeed: number) => {
    setBusy(true);
    setFailed(false);
    fakeGenerate(next, nextSeed, online)
      .then((p) => {
        setPlan(p);
        setSeed(nextSeed);
      })
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  };

  // Generates on open, as if from the setup used last time.
  useEffect(() => run(setup, 0), []); // eslint-disable-line react-hooks/exhaustive-deps

  if (started)
    return (
      <View className="flex-1 bg-background p-4">
        <StartedNote onBack={() => setStarted(false)} />
      </View>
    );

  const stations: { facility: FacilityKey; items: Item[] }[] = [];
  for (const item of plan?.items ?? []) {
    const last = stations[stations.length - 1];
    if (last?.facility === item.facility) last.items.push(item);
    else stations.push({ facility: item.facility, items: [item] });
  }

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentContainerClassName="gap-4 px-4 pb-40">
        <View className="flex-row items-center justify-between">
          <T className="text-[34px] text-foreground" weight="serif">
            Practise now
          </T>
          <Button
            isIconOnly
            variant="secondary"
            size="sm"
            isDisabled={busy}
            accessibilityLabel="Regenerate"
            onPress={() => run(setup, seed + 1)}
          >
            <Icon name="ArrowsRotateRight" color={c.fg} size={16} />
          </Button>
        </View>

        {/* Today's setup as one line; tap to change it. */}
        <Pressable
          onPress={() => setDraft(setup)}
          className="flex-row items-center gap-3 rounded-[18px] bg-surface px-4 py-3"
        >
          <Icon name="Sliders" color={c.muted} size={18} />
          <View className="flex-1">
            <T className="text-[15px] text-foreground" weight="bold" lines={1}>
              {ground?.name} · {setup.minutes} min
            </T>
            <T className="text-[12px] text-muted" lines={1}>
              {setup.facilities.map((f) => FACILITY_SHORT[f]).join(', ') || 'No Facilities'}
              {setup.ballCap ? ` · ${setup.ballCap} balls` : ''}
            </T>
          </View>
          <T className="text-[13px] text-muted" weight="bold">
            Change
          </T>
        </Pressable>

        {failed && <NoConnection onRetry={() => run(setup, seed)} />}

        {busy && !plan && (
          <View className="gap-3">
            <Skeleton className="h-24 rounded-[24px]" />
            <Skeleton className="h-40 rounded-[24px]" />
          </View>
        )}

        {plan && (
          <View className={`gap-4 ${busy ? 'opacity-40' : ''}`}>
            <View className="gap-2">
              <SplitBar split={plan} />
              <View className="flex-row flex-wrap gap-x-4 gap-y-1">
                {plan.blocks.map((b) => (
                  <View key={b.cat} className="flex-row items-center gap-1.5">
                    <CatBadge cat={b.cat} />
                    <T className="text-[13px] text-foreground" weight="bold">
                      {CAT_NAME[b.cat]} {b.minutes} min
                    </T>
                  </View>
                ))}
              </View>
              <SkipNotes split={plan} />
            </View>

            {stations.map((station, n) => (
              <View
                key={`${station.facility}-${n}`}
                className="gap-1 rounded-[24px] bg-surface p-4"
              >
                <View className="mb-1 flex-row items-baseline justify-between">
                  <T className="text-[18px] text-foreground" weight="bold">
                    {n + 1}. {FACILITY_NAME[station.facility]}
                  </T>
                  <T className="text-[15px] text-foreground" weight="extraBold">
                    {station.items.reduce((sum, i) => sum + i.minutes, 0)} min
                  </T>
                </View>
                {station.items.map((item, i) => (
                  <Pressable
                    key={item.key}
                    onPress={() => setSwapping(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${item.name}`}
                    className={`flex-row items-center gap-3 py-2 ${i > 0 ? 'border-t border-separator' : ''}`}
                  >
                    <T className="w-9 text-[15px] text-foreground" weight="extraBold">
                      {item.minutes}′
                    </T>
                    <View className="flex-1 gap-1">
                      <View className="flex-row items-center gap-2">
                        {item.cat && <CatBadge cat={item.cat} />}
                        <T className="flex-1 text-[15px] text-foreground" weight="bold" lines={1}>
                          {item.name}
                        </T>
                      </View>
                      {item.kind === 'game' && item.level !== null && (
                        <View className="flex-row flex-wrap items-center gap-x-2">
                          <LevelMeter level={item.level} />
                          {item.startingLevel && (
                            <T className="text-[11px] text-muted">from Handicap Index</T>
                          )}
                        </View>
                      )}
                      {item.kind === 'drill' && (
                        <T className="text-[12px] text-muted" weight="bold">
                          Drill{item.balls ? ` · ${item.balls} balls` : ''}
                        </T>
                      )}
                      {item.kind === 'warmup' && (
                        <T className="text-[12px] text-muted" weight="bold">
                          Unscored
                        </T>
                      )}
                      {item.focus && (
                        <T className="text-[12px] text-highlight" weight="bold">
                          {item.focus}
                        </T>
                      )}
                    </View>
                    <Icon name="ChevronRight" color={c.muted} size={16} />
                  </Pressable>
                ))}
              </View>
            ))}
            <T className="text-center text-[12px] text-muted">
              {usedMinutes(plan)} of {setup.minutes} min planned
            </T>
          </View>
        )}
      </ScrollView>

      <View className="absolute inset-x-0 bottom-0 bg-background px-4 pt-3 pb-16">
        <Button isDisabled={busy || !plan} onPress={() => setStarted(true)}>
          {busy && <Spinner size="sm" />}
          <Button.Label style={{ fontFamily: fonts.extraBold }}>
            Start Practice Session
          </Button.Label>
        </Button>
      </View>

      <SetupSheet
        grounds={grounds}
        draft={draft}
        onChange={setDraft}
        onClose={() => setDraft(null)}
        onApply={(next) => {
          setSetup(next);
          setDraft(null);
          run(next, seed + 1);
        }}
      />

      <ItemSheet
        plan={plan}
        item={swapping}
        onClose={() => setSwapping(null)}
        onPick={(next) => {
          if (plan && swapping) setPlan(swap(plan, swapping.key, next));
          setSwapping(next);
        }}
      />
    </View>
  );
}

/** Fills a rule's {placeholders} from the Level's settings. */
const fill = (text: string, settings: Record<string, number | string>) =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => String(settings[key] ?? `{${key}}`));

/**
 * What a Session Item entails: a Game's rules at its Level, scoring and targets, or a Drill's
 * setup. Swap lives here, so the golfer reads an item before replacing it; picking another shows
 * that one's details in the same sheet.
 */
function ItemSheet({
  plan,
  item,
  onPick,
  onClose,
}: {
  plan: Plan | null;
  item: Item | null;
  onPick: (next: Item) => void;
  onClose: () => void;
}) {
  const [swapping, setSwapping] = useState(false);
  const c = useColors();
  const detail = item ? DETAILS[item.name] : undefined;
  const options = plan && item && swapping ? alternatives(plan, item) : [];
  const noun = item?.kind === 'drill' ? 'Drill' : 'Game';

  return (
    <BottomSheet
      isOpen={item !== null}
      onOpenChange={(open) => {
        if (!open) {
          setSwapping(false);
          onClose();
        }
      }}
    >
      <BottomSheet.Portal>
        <BottomSheet.Overlay />
        <BottomSheet.Content snapPoints={['75%']} backgroundClassName="rounded-t-[24px] bg-overlay">
          {item && (
            <ScrollView contentContainerClassName="gap-4 p-5 pb-10">
              <View className="gap-1.5">
                <View className="flex-row items-center gap-2">
                  {item.cat && <CatBadge cat={item.cat} />}
                  <T className="text-[12px] text-muted" weight="bold">
                    {item.kind === 'warmup' ? 'Unscored' : noun} · {item.minutes} min
                    {item.balls ? ` · ${item.balls} balls` : ''}
                  </T>
                </View>
                <BottomSheet.Title
                  className="text-[24px] text-foreground"
                  style={{ fontFamily: fonts.extraBold }}
                >
                  {item.name}
                </BottomSheet.Title>
                {item.level !== null && <LevelMeter level={item.level} />}
                {item.startingLevel && (
                  <T className="text-[12px] text-muted">
                    Never played: starts at Level {item.level} from your Handicap Index.
                  </T>
                )}
                {item.focus && (
                  <T className="text-[13px] text-highlight" weight="bold">
                    {item.focus}
                  </T>
                )}
              </View>

              {swapping ? (
                <View className="gap-3">
                  <T className="text-[13px] text-muted">
                    Other {noun}s for {item.cat && CAT_NAME[item.cat]} you can play today, least
                    recently played first.
                  </T>
                  {options.length === 0 && (
                    <T className="text-[15px] text-foreground">
                      Nothing else fits today’s Facilities.
                    </T>
                  )}
                  {options.map((o) => (
                    <Pressable
                      key={o.key}
                      onPress={() => {
                        setSwapping(false);
                        onPick(o);
                      }}
                      className="gap-1.5 rounded-[18px] bg-surface-secondary p-4"
                    >
                      <T className="text-[16px] text-foreground" weight="bold">
                        {o.name}
                      </T>
                      <T className="text-[12px] text-muted" weight="bold">
                        {o.minutes} min{o.balls ? ` · ${o.balls} balls` : ''}
                      </T>
                      {o.level !== null && <LevelMeter level={o.level} />}
                    </Pressable>
                  ))}
                  <Button variant="tertiary" onPress={() => setSwapping(false)}>
                    <Button.Label>Keep {item.name}</Button.Label>
                  </Button>
                </View>
              ) : (
                <>
                  {item.kind === 'warmup' && (
                    <Section title="What to do">
                      A few easy swings with a short club, then a handful of chips and putts.
                      Nothing is scored.
                    </Section>
                  )}
                  {detail && 'setup' in detail && <Section title="Setup">{detail.setup}</Section>}
                  {detail && 'rules' in detail && item.level !== null && (
                    <>
                      <Section title={`Rules at Level ${item.level}`}>
                        {fill(detail.rules, detail.levels[item.level - 1].settings)}
                      </Section>
                      <Section title="Scoring">{detail.scoring}</Section>
                      <Section title="Targets">
                        {targets(detail.better, detail.levels[item.level - 1], item.level)}
                      </Section>
                      <T className="text-[12px] text-muted">
                        Your Level and this wording are fixed when you start the Practice Session.
                      </T>
                    </>
                  )}
                  {item.kind !== 'warmup' && (
                    <Button variant="secondary" onPress={() => setSwapping(true)}>
                      <Icon name="ArrowRightArrowLeft" color={c.fg} size={16} />
                      <Button.Label>Swap this {noun}</Button.Label>
                    </Button>
                  )}
                </>
              )}
            </ScrollView>
          )}
        </BottomSheet.Content>
      </BottomSheet.Portal>
    </BottomSheet>
  );
}

function targets(better: 'higher' | 'lower', l: { up: number; down: number }, level: number) {
  const more = better === 'higher' ? 'or more' : 'or fewer';
  const less = better === 'higher' ? 'or fewer' : 'or more';
  const up =
    level < 5 ? `${l.up} ${more} counts towards Level ${level + 1}.` : `Level 5 is the top.`;
  const down =
    level > 1 ? ` ${l.down} ${less} counts towards Level ${level - 1}.` : ' Level 1 is the floor.';
  return up + down;
}

function Section({ title, children }: { title: string; children: string }) {
  return (
    <View className="gap-1">
      <T className="text-[13px] text-foreground" weight="bold">
        {title}
      </T>
      <T className="text-[15px] leading-[22px] text-foreground">{children}</T>
    </View>
  );
}

function SetupSheet({
  grounds,
  draft,
  onChange,
  onClose,
  onApply,
}: {
  grounds: VariantProps['grounds'];
  draft: Setup | null;
  onChange: (s: Setup) => void;
  onClose: () => void;
  onApply: (s: Setup) => void;
}) {
  return (
    <BottomSheet isOpen={draft !== null} onOpenChange={(open) => !open && onClose()}>
      <BottomSheet.Portal>
        <BottomSheet.Overlay />
        <BottomSheet.Content snapPoints={['90%']} backgroundClassName="rounded-t-[24px] bg-overlay">
          {draft && (
            <SetupBody grounds={grounds} draft={draft} onChange={onChange} onApply={onApply} />
          )}
        </BottomSheet.Content>
      </BottomSheet.Portal>
    </BottomSheet>
  );
}

function SetupBody({
  grounds,
  draft,
  onChange,
  onApply,
}: {
  grounds: VariantProps['grounds'];
  draft: Setup;
  onChange: (s: Setup) => void;
  onApply: (s: Setup) => void;
}) {
  const a = setupActions(draft, grounds, onChange);
  const s = split(draft);
  return (
    <ScrollView contentContainerClassName="gap-5 p-5 pb-10">
      <BottomSheet.Title
        className="text-[20px] text-foreground"
        style={{ fontFamily: fonts.extraBold }}
      >
        Today’s setup
      </BottomSheet.Title>
      {/* The split sits at the top of the sheet so it moves as the controls change. */}
      <View className="gap-2 rounded-[18px] bg-surface-secondary p-4">
        <SplitBar split={s} height="h-5" />
        {s.blocks.map((b) => (
          <View key={b.cat} className="flex-row items-center gap-2">
            <CatBadge cat={b.cat} />
            <T className="flex-1 text-[14px] text-foreground" weight="bold">
              {CAT_NAME[b.cat]}
            </T>
            <T className="text-[15px] text-foreground" weight="extraBold">
              {b.minutes} min
            </T>
          </View>
        ))}
      </View>
      <SkipNotes split={s} />
      <MinutesSlider minutes={draft.minutes} onChange={a.setMinutes} />
      <View className="gap-2">
        <T className="text-[13px] text-foreground" weight="bold">
          Practice Ground
        </T>
        <GroundChips grounds={grounds} setup={draft} onPick={a.pickGround} />
      </View>
      <View className="gap-2">
        <T className="text-[13px] text-foreground" weight="bold">
          Facilities today
        </T>
        <FacilityToggles ground={a.ground} setup={draft} onToggle={a.toggleFacility} />
      </View>
      <View className="gap-2">
        <T className="text-[13px] text-foreground" weight="bold">
          Range ball cap
        </T>
        <BallCapChips setup={draft} onChange={a.setCap} />
      </View>
      <Button size="lg" isDisabled={s.blocks.length === 0} onPress={() => onApply(draft)}>
        <Button.Label>Regenerate with this setup</Button.Label>
      </Button>
    </ScrollView>
  );
}
