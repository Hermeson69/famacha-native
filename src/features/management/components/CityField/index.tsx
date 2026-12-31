import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { citiesByUf } from 'tempest-react-native-sdk/br';
import { Input, ThemedText } from 'tempest-react-native-sdk/ui';

import { fold } from '../../rules';
import { createStyles } from './styles.module';

const MAX_SUGGESTIONS = 5;

export interface CityFieldProps {
  value: string;
  stateUf: string;
  error?: string;
  disabled?: boolean;
  onChangeText: (next: string) => void;
}

/**
 * Free-text city input offering up to 5 accent-insensitive IBGE suggestions
 * for the selected UF.
 */
export function CityField({
  value,
  stateUf,
  error,
  disabled,
  onChangeText,
}: CityFieldProps) {
  const styles = useStyles(createStyles);
  const [focused, setFocused] = useState(false);

  const cities = useMemo(() => (stateUf ? citiesByUf(stateUf) : []), [stateUf]);

  const suggestions = useMemo(() => {
    if (cities.length === 0) return [];
    const needle = fold(value);
    if (!needle) {
      return focused ? cities.slice(0, MAX_SUGGESTIONS) : [];
    }
    const matches = cities.filter((city) => fold(city).includes(needle));
    if (!focused && matches.some((city) => city === value)) {
      return [];
    }
    return matches.slice(0, MAX_SUGGESTIONS);
  }, [cities, focused, value]);

  return (
    <View style={styles.wrapper}>
      <Input
        label="Cidade"
        placeholder="Ex: Petrolina"
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        error={error}
        disabled={disabled}
      />

      {suggestions.length > 0 ? (
        <View style={styles.suggestions}>
          {suggestions.map((city) => (
            <Pressable
              key={city}
              testID={`city-suggestion:${city}`}
              accessibilityRole="button"
              accessibilityLabel={city}
              onPress={() => {
                onChangeText(city);
                setFocused(false);
              }}
              style={({ pressed }) => [
                styles.suggestionItem,
                pressed && styles.suggestionPressed,
              ]}>
              <ThemedText style={styles.suggestionText}>{city}</ThemedText>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
