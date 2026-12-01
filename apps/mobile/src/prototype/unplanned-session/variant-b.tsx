// PROTOTYPE (#29) variant B — "Split first, then a timeline": two steps.
// Step 1 makes the split the hero (big minutes per SG Category) with compact setup rows under it.
// Step 2 is its own screen: the session as a clock-timed timeline, one stop per Facility.

import { BottomSheet, Button, Spinner } from 'heroui-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Icon } from '@/components/icons';
import { fonts } from '@/lib/theme';
import {
  CAT_BG,
  CAT_NAME,
  fakeGenerate,
  FACILITY_NAME,
  rangeBalls,
  split,
  swap,
  usedMinutes,
  WARM_UP,
  type Item,
  type Plan,
  type Setup,
} from './data';
import {
  FacilityStrip,
  firstSetup,
  ItemNotes,
  NoConnection,
  setupActions,
  SgLine,
  SkipNotes,
  StartedNote,
  SwapSheet,
  T,
  useColors,
  type VariantProps,
} from './parts';

export const name = 'Split first, then a timeline';

const clock = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;

export function VariantB({ grounds, online }: VariantProps) {
  const [setup, setSetup] = useState<Setup>(() => firstSetup(grounds));
  const [plan, setPlan] = useState<Plan | null>(null);
  const [step, setStep] = useState<'setup' | 'preview' | 'started'>('setup');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [seed, setSeed] = useState(0);
  const [swapping, setSwapping] = useState<Item | null>(null);
  const [picking, setPicking] = useState(false);
  const c = useColors();
  const a = setupActions(setup, grounds, setSetup);
  const s = split(setup);

  const run = (nextSeed: number) => {
    setBusy(true);
    setFailed(false);
    fakeGenerate(setup, nextSeed, online)
      .then((p) => {
        setPlan(p);
        setSeed(nextSeed);
        setStep('preview');
      })
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  };

  if (step === 'started')
    return (
      <View className="flex-1 bg-background p-4">
        <StartedNote onBack={() => setStep('preview')} />
      </View>
    );

  if (step === 'preview' && plan) {
    let at = 0;
    return (
      <View className="flex-1 bg-background">
        <ScrollView contentContainerClassName="gap-4 px-4 pb-40">
          <Pressable
            onPress={() => setStep('setup')}
            className="flex-row items-center gap-1 self-start py-1"
          >
            <Icon name="ChevronLeft" color={c.muted} size={16} />
            <T className="text-[13px] text-muted" weight="bold">
              Edit setup
            </T>
          </Pressable>
          <View>
            <T className="text-[34px] text-foreground" weight="serif">
              Your session
            </T>
            <T className="text-[13px] text-muted">
              {a.ground?.name} · {usedMinutes(plan)} of {setup.minutes} min
              {rangeBalls(plan) ? ` · ${rangeBalls(plan)} range balls` : ''}
            </T>
          </View>
          {failed && <NoConnection onRetry={() => run(seed + 1)} />}

          <View>
            {plan.items.map((item, i) => {
              const start = at;
              at += item.minutes;
              const newStop = i === 0 || plan.items[i - 1].facility !== item.facility;
              return (
                <View key={item.key}>
                  {newStop && (
                    <View className="mt-3 mb-1 flex-row items-center gap-3">
                      <View className="size-3 rounded-full bg-highlight" />
                      <T className="text-[15px] text-foreground" weight="extraBold">
                        {FACILITY_NAME[item.facility]}
                      </T>
                    </View>
                  )}
                  <Pressable
                    disabled={item.kind === 'warmup'}
                    onPress={() => setSwapping(item)}
                    className="flex-row gap-3"
                  >
                    {/* The time rail: start time, then a line in the SG Category's colour. */}
                    <View className="w-12 items-center">
                      <T className="text-[12px] text-muted" weight="bold">
                        {clock(start)}
                      </T>
                      <View
                        className={`mt-1 w-1 flex-1 rounded-full ${item.cat ? CAT_BG[item.cat] : 'bg-surface-tertiary'}`}
                      />
                    </View>
                    <View className="mb-2 flex-1 gap-1 rounded-[18px] bg-surface p-4">
                      <View className="flex-row items-center justify-between gap-2">
                        <T className="flex-1 text-[16px] text-foreground" weight="bold" lines={1}>
                          {item.name}
                        </T>
                        <T className="text-[15px] text-foreground" weight="extraBold">
                          {item.minutes}′
                        </T>
                      </View>
                      <T className="text-[12px] text-muted" weight="bold">
                        {item.cat ? `${item.cat} · ` : ''}
                        {item.kind === 'warmup'
                          ? 'Unscored'
                          : item.kind === 'drill'
                            ? 'Drill'
                            : 'Game'}
                        {item.balls ? ` · ${item.balls} balls` : ''}
                        {item.kind !== 'warmup' ? ' · tap to swap' : ''}
                      </T>
                      <ItemNotes item={item} />
                    </View>
                  </Pressable>
                </View>
              );
            })}
            <View className="flex-row gap-3">
              <View className="w-12 items-center">
                <T className="text-[12px] text-muted" weight="bold">
                  {clock(at)}
                </T>
              </View>
              <T className="text-[13px] text-muted" weight="bold">
                Done
              </T>
            </View>
          </View>
        </ScrollView>

        <View className="absolute inset-x-0 bottom-0 flex-row gap-2 bg-background px-4 pt-3 pb-16">
          <Button
            variant="secondary"
            className="flex-1"
            isDisabled={busy}
            onPress={() => run(seed + 1)}
          >
            {busy && <Spinner size="sm" />}
            <Button.Label>Regenerate</Button.Label>
          </Button>
          <Button className="flex-[2]" isDisabled={busy} onPress={() => setStep('started')}>
            <Button.Label style={{ fontFamily: fonts.extraBold }}>
              Start Practice Session
            </Button.Label>
          </Button>
        </View>

        <SwapSheet
          plan={plan}
          item={swapping}
          onClose={() => setSwapping(null)}
          onPick={(next) => {
            setPlan(swap(plan, swapping!.key, next));
            setSwapping(null);
          }}
        />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentContainerClassName="gap-4 px-4 pb-40">
        <T className="text-[34px] text-foreground" weight="serif">
          Practise now
        </T>

        {/* The split is the hero: one tile per SG Category, minutes as the big number. */}
        <View className="flex-row gap-3">
          {s.blocks.map((b, i) => (
            <View
              key={b.cat}
              className="gap-1 rounded-[24px] bg-surface p-4"
              style={{ flex: i === 0 ? 2 : 1 }}
            >
              <View className={`self-start rounded-[6px] px-1.5 py-0.5 ${CAT_BG[b.cat]}`}>
                <T className="text-[11px] text-cat-foreground" weight="extraBold">
                  {b.cat}
                </T>
              </View>
              <T className="text-[48px] leading-[52px] text-foreground" weight="extraBold">
                {b.minutes}
              </T>
              <T className="text-[13px] text-muted" weight="bold" lines={1}>
                min {CAT_NAME[b.cat]}
              </T>
              <SgLine cat={b.cat} />
              {b.drillMinutes > 0 && (
                <T className="text-[11px] text-muted">
                  {b.drillMinutes} Drill · {b.minutes - b.drillMinutes} Games
                </T>
              )}
            </View>
          ))}
        </View>
        <T className="-mt-2 text-[12px] text-muted">
          Your two weakest SG Categories you can practise today, split 2:1, after a {WARM_UP} min
          warm-up.
        </T>
        <SkipNotes split={s} />

        <View className="overflow-hidden rounded-[24px] bg-surface">
          <Pressable
            onPress={() => setPicking(true)}
            className="flex-row items-center justify-between px-5 py-4"
          >
            <T className="text-[13px] text-muted" weight="bold">
              Practice Ground
            </T>
            <View className="flex-row items-center gap-1">
              <T className="text-[15px] text-foreground" weight="bold">
                {a.ground?.name}
              </T>
              <Icon name="ChevronRight" color={c.muted} size={16} />
            </View>
          </Pressable>
          <View className="flex-row items-center justify-between border-t border-separator px-5 py-3">
            <T className="text-[13px] text-muted" weight="bold">
              Minutes
            </T>
            <Stepper
              value={`${setup.minutes}`}
              onMinus={() => a.setMinutes(Math.max(20, setup.minutes - 5))}
              onPlus={() => a.setMinutes(Math.min(120, setup.minutes + 5))}
            />
          </View>
          <View className="gap-2 border-t border-separator px-5 py-4">
            <T className="text-[13px] text-muted" weight="bold">
              Facilities today
            </T>
            <FacilityStrip ground={a.ground} setup={setup} onToggle={a.toggleFacility} />
          </View>
          <View className="flex-row items-center justify-between border-t border-separator px-5 py-3">
            <T className="text-[13px] text-muted" weight="bold">
              Range ball cap
            </T>
            <Stepper
              value={setup.ballCap === null ? 'No cap' : `${setup.ballCap}`}
              onMinus={() =>
                a.setCap(
                  setup.ballCap === null ? null : setup.ballCap <= 20 ? null : setup.ballCap - 10,
                )
              }
              onPlus={() =>
                a.setCap(setup.ballCap === null ? 20 : Math.min(200, setup.ballCap + 10))
              }
            />
          </View>
        </View>

        {failed && <NoConnection onRetry={() => run(seed)} />}
      </ScrollView>

      <View className="absolute inset-x-0 bottom-0 bg-background px-4 pt-3 pb-16">
        <Button isDisabled={busy || s.blocks.length === 0} onPress={() => run(plan ? seed + 1 : 0)}>
          {busy && <Spinner size="sm" />}
          <Button.Label>Generate Practice Session</Button.Label>
        </Button>
      </View>

      <BottomSheet isOpen={picking} onOpenChange={setPicking}>
        <BottomSheet.Portal>
          <BottomSheet.Overlay />
          <BottomSheet.Content
            snapPoints={['50%']}
            backgroundClassName="rounded-t-[24px] bg-overlay"
          >
            <View className="gap-2 p-5">
              <BottomSheet.Title
                className="text-[20px] text-foreground"
                style={{ fontFamily: fonts.extraBold }}
              >
                Practice Ground
              </BottomSheet.Title>
              {grounds.map((g) => (
                <Pressable
                  key={g.id}
                  onPress={() => {
                    a.pickGround(g);
                    setPicking(false);
                  }}
                  className={`rounded-[18px] p-4 ${g.id === setup.groundId ? 'bg-segment' : 'bg-surface-secondary'}`}
                >
                  <T
                    className={`text-[16px] ${g.id === setup.groundId ? 'text-segment-foreground' : 'text-foreground'}`}
                    weight="bold"
                  >
                    {g.name}
                  </T>
                  <T className="text-[12px] text-muted">
                    {g.facilities.map((f) => FACILITY_NAME[f]).join(', ')}
                  </T>
                </Pressable>
              ))}
            </View>
          </BottomSheet.Content>
        </BottomSheet.Portal>
      </BottomSheet>
    </View>
  );
}

function Stepper({
  value,
  onMinus,
  onPlus,
}: {
  value: string;
  onMinus: () => void;
  onPlus: () => void;
}) {
  return (
    <View className="flex-row items-center gap-2">
      <Button isIconOnly size="sm" variant="secondary" onPress={onMinus} accessibilityLabel="Less">
        <Button.Label>−</Button.Label>
      </Button>
      <T className="min-w-16 text-center text-[20px] text-foreground" weight="extraBold">
        {value}
      </T>
      <Button isIconOnly size="sm" variant="secondary" onPress={onPlus} accessibilityLabel="More">
        <Button.Label>+</Button.Label>
      </Button>
    </View>
  );
}
