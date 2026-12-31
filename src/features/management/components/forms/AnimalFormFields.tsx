import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';

import { type AnimalSectionProps, IdentityFields } from './IdentityFields';
import { LifeFields } from './LifeFields';
import { PlacementFields } from './PlacementFields';
import { createStyles } from './styles.module';

/** Complete animal create/edit form grouped into identity, placement, and zootechnical sections. */
export function AnimalFormFields(props: AnimalSectionProps) {
  const styles = useStyles(createStyles);

  return (
    <View style={styles.group}>
      <IdentityFields {...props} />
      <PlacementFields {...props} />
      <LifeFields {...props} />
    </View>
  );
}
