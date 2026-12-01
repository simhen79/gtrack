// PROTOTYPE (#29) variant A — "One page": core-flows Layout C as drawn.
// Setup on top with the split drawn live under it; Generate puts the session below on the same page.
// Changing the setup after generating marks the session out of date until Regenerate.

import { Button, Spinner } from 'heroui-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { fonts } from '@/lib/theme';
import {
  CAT_NAME,
  fakeGenerate,
  FACILITY_NAME,
  split,
  swap,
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
  ItemMeta,
  ItemNotes,
  MinutesSlider,
  NoConnection,
  setupActions,
  SkipNotes,
  SplitBar,
  StartedNote,
  SwapButton,
  SwapSheet,
  T,
  type VariantProps,
} from './parts';

export const name = 'One page';

export function VariantA({ grounds, online }: VariantProps) {
  const [setup, setSetup] = useState<Setup>(() => firstSetup(grounds));
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [seed, setSeed] = useState(0);
  const [swapping, setSwapping] = useState<Item | null>(null);
  const [started, setStarted] = useState(false);
  const a = setupActions(setup, grounds, setSetup);
  const s = split(setup);
  const stale = plan !== null && JSON.stringify(plan.setup) !== JSON.stringify(setup);

  const run = (nextSeed: number) => {
    setBusy(true);
    setFailed(false);
    fakeGenerate(setup, nextSeed, online)
      .then((p) => {
        setPlan(p);
        setSeed(nextSeed);
      })
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  };

  if (started)
    return (
      <View className="flex-1 bg-background p-4">
        <StartedNote onBack={() => setStarted(false)} />
      </View>
    );

  return (
    <View className="flex-1 bg-background">
      <ScrollView contentContainerClassName="gap-4 px-4 pb-40">
        <View>
          <T className="text-[34px] text-foreground" weight="serif">
            Practise now
          </T>
          <T className="text-[13px] text-muted">An Unplanned Session for today’s visit</T>
        </View>

        <View className="gap-5 rounded-[24px] bg-surface p-5">
          <MinutesSlider minutes={setup.minutes} onChange={a.setMinutes} />
          <View className="gap-2">
            <T className="text-[13px] text-foreground" weight="bold">
              Practice Ground
            </T>
            <GroundChips grounds={grounds} setup={setup} onPick={a.pickGround} />
          </View>
          <View className="gap-2">
            <T className="text-[13px] text-foreground" weight="bold">
              Facilities today
            </T>
            <FacilityToggles ground={a.ground} setup={setup} onToggle={a.toggleFacility} />
          </View>
          <View className="gap-2">
            <T className="text-[13px] text-foreground" weight="bold">
              Range ball cap
            </T>
            <BallCapChips setup={setup} onChange={a.setCap} />
          </View>
        </View>

        <View className="gap-3 rounded-[24px] bg-surface p-5">
          <T className="text-[13px] text-muted" weight="bold">
            Split, weakest first
          </T>
          <SplitBar split={s} height="h-6" />
          {s.blocks.map((b) => (
            <View key={b.cat} className="flex-row items-center gap-2">
              <CatBadge cat={b.cat} />
              <T className="flex-1 text-[15px] text-foreground" weight="bold">
                {CAT_NAME[b.cat]}
              </T>
              <T className="text-[16px] text-foreground" weight="extraBold">
                {b.minutes} min
              </T>
            </View>
          ))}
          <T className="text-[12px] text-muted">Plus a 5 min warm-up first.</T>
          <SkipNotes split={s} />
        </View>

        {failed && <NoConnection onRetry={() => run(seed)} />}

        {plan && (
          <View className={`gap-3 ${stale ? 'opacity-40' : ''}`}>
            <T className="text-[20px] text-foreground" weight="extraBold">
              {stale ? 'Out of date: regenerate' : 'Your Practice Session'}
            </T>
            {plan.items.map((item, i) => {
              const newFacility = i === 0 || plan.items[i - 1].facility !== item.facility;
              return (
                <View key={item.key} className="gap-2">
                  {newFacility && i > 0 && (
                    <T className="mt-2 text-[13px] text-muted" weight="bold">
                      Then at the {FACILITY_NAME[item.facility].toLowerCase()}
                    </T>
                  )}
                  {i === 0 && (
                    <T className="text-[13px] text-muted" weight="bold">
                      Start at the {FACILITY_NAME[item.facility].toLowerCase()}
                    </T>
                  )}
                  <View className="flex-row items-start gap-3 rounded-[18px] bg-surface p-4">
                    <View className="flex-1 gap-1.5">
                      <View className="flex-row items-center gap-2">
                        {item.cat && <CatBadge cat={item.cat} />}
                        <T className="flex-1 text-[16px] text-foreground" weight="bold" lines={1}>
                          {item.name}
                        </T>
                      </View>
                      <ItemMeta item={item} />
                      <ItemNotes item={item} />
                    </View>
                    {item.kind !== 'warmup' && (
                      <SwapButton name={item.name} onPress={() => setSwapping(item)} />
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <View className="absolute inset-x-0 bottom-0 flex-row gap-2 bg-background px-4 pt-3 pb-16">
        {plan && !stale ? (
          <>
            <Button
              variant="secondary"
              className="flex-1"
              isDisabled={busy}
              onPress={() => run(seed + 1)}
            >
              {busy && <Spinner size="sm" />}
              <Button.Label>Regenerate</Button.Label>
            </Button>
            <Button className="flex-[2]" isDisabled={busy} onPress={() => setStarted(true)}>
              <Button.Label style={{ fontFamily: fonts.extraBold }}>
                Start Practice Session
              </Button.Label>
            </Button>
          </>
        ) : (
          <Button
            className="flex-1"
            isDisabled={busy || s.blocks.length === 0}
            onPress={() => run(plan ? seed + 1 : 0)}
          >
            {busy && <Spinner size="sm" />}
            <Button.Label>{plan ? 'Regenerate' : 'Generate Practice Session'}</Button.Label>
          </Button>
        )}
      </View>

      <SwapSheet
        plan={plan}
        item={swapping}
        onClose={() => setSwapping(null)}
        onPick={(next) => {
          if (plan && swapping) setPlan(swap(plan, swapping.key, next));
          setSwapping(null);
        }}
      />
    </View>
  );
}
