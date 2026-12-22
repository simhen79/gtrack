import { Alert } from 'heroui-native';

/** The small note on a Practice Session built with the rules-based pick because the monthly LLM cap was reached. */
export function AiLimitReached() {
  return (
    <Alert status="default">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>AI limit reached</Alert.Title>
        <Alert.Description>
          This month’s AI picks were used up, so this Practice Session’s Games were chosen from your
          SG Category rankings.
        </Alert.Description>
      </Alert.Content>
    </Alert>
  );
}
