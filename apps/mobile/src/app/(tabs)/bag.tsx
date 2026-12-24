import type { BagData, Club, ClubData } from '@gtrack/types';
import { Button, Card, Checkbox, ControlField, FieldError, Label, Skeleton } from 'heroui-native';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Invalid } from '@/lib/api';
import { useSession } from '@/lib/session';
import { fonts } from '@/lib/theme';

const GROUPS: { key: ClubData['group']; name: string }[] = [
  { key: 'woods', name: 'Woods' },
  { key: 'hybrids', name: 'Hybrids' },
  { key: 'irons', name: 'Irons' },
  { key: 'wedges', name: 'Wedges' },
];

/**
 * The standard list of clubs grouped as woods, hybrids, irons and wedges, with the golfer's Bag
 * ticked. Opened at sign-in when the golfer has no Bag, with the typical 13 ticked, and from the
 * avatar sheet to change it.
 */
export default function Bag() {
  const { call } = useSession();
  const [bag, setBag] = useState<BagData | null>(null);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    call<BagData>('/bag').then((loaded) => {
      setBag(loaded);
      setClubs(loaded.clubs);
    });
  }, [call]);

  if (!bag) {
    return (
      <View className="flex-1 gap-4 bg-background px-4">
        <Skeleton className="h-10 w-24 rounded-[12px]" />
        <Skeleton className="h-64 rounded-[24px]" />
        <Skeleton className="h-40 rounded-[24px]" />
      </View>
    );
  }

  const toggle = (club: Club, on: boolean) => {
    setError(null);
    setClubs((ticked) => (on ? [...ticked, club] : ticked.filter((other) => other !== club)));
  };

  const save = async () => {
    setSaving(true);
    try {
      const saved = await call<BagData>('/bag', { method: 'PUT', body: { clubs } });
      setBag(saved);
      setClubs(saved.clubs);
      // At first sign-in the golfer carries on into the app; from the avatar sheet, back where they were.
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch (caught) {
      if (!(caught instanceof Invalid)) throw caught;
      setError(caught.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="gap-4 px-4 pb-6">
      <Text className="text-[34px] text-foreground" style={{ fontFamily: fonts.serif }}>
        Bag
      </Text>
      <Text className="text-[15px] text-muted" style={{ fontFamily: fonts.body }}>
        {bag.saved
          ? 'The clubs you carry. Games played through several clubs use these.'
          : 'Which clubs are in your Bag? Games played through several clubs use the ones you carry.'}
      </Text>

      {GROUPS.map((group) => (
        <Card key={group.key} className="gap-1 rounded-[24px] p-5">
          <Text className="mb-1 text-[13px] text-muted" style={{ fontFamily: fonts.bold }}>
            {group.name}
          </Text>
          {bag.options
            .filter((option) => option.group === group.key)
            .map((option) => (
              <ControlField
                key={option.club}
                className="min-h-11"
                isSelected={clubs.includes(option.club)}
                isInvalid={error !== null}
                onSelectedChange={(on) => toggle(option.club, on)}
              >
                <Label className="flex-1">{option.label}</Label>
                <ControlField.Indicator>
                  <Checkbox />
                </ControlField.Indicator>
              </ControlField>
            ))}
        </Card>
      ))}

      <FieldError isInvalid={error !== null}>{error}</FieldError>
      <Button size="lg" onPress={save} isDisabled={saving}>
        <Button.Label>Save Bag</Button.Label>
      </Button>
    </ScrollView>
  );
}
