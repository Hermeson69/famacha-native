import { ChecklistIcon } from '@solar-icons/react-native/linear/checklist';
import { ClipboardCheckIcon } from '@solar-icons/react-native/linear/clipboard-check';
import { ShieldCheckIcon } from '@solar-icons/react-native/linear/shield-check';
import { ShieldWarningIcon } from '@solar-icons/react-native/linear/shield-warning';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { ThemedText } from 'tempest-react-native-sdk/ui';

import { HISTORY_TEXTS } from '../../data';
import type { HistoryStats } from '../../filters';
import { createStyles } from './styles.module';

type StatTone = 'neutral' | 'vermifugar' | 'naoVermifugar' | 'primary';

type StatCardProps = {
  icon: ReactNode;
  label: string;
  value: number;
  sub?: string;
  tone: StatTone;
};

function StatCard({ icon, label, value, sub, tone }: StatCardProps) {
  const styles = useStyles(createStyles);

  const valueStyle =
    tone === 'vermifugar'
      ? styles.valueVermifugar
      : tone === 'naoVermifugar'
        ? styles.valueNaoVermifugar
        : tone === 'primary'
          ? styles.valuePrimary
          : undefined;

  return (
    <View style={styles.card}>
      <View style={styles.labelWrap}>
        {icon}
        <ThemedText style={styles.labelText}>{label}</ThemedText>
      </View>
      <ThemedText style={[styles.value, valueStyle]}>{value}</ThemedText>
      {sub ? <ThemedText style={styles.sub}>{sub}</ThemedText> : null}
    </View>
  );
}

type StatsGridProps = {
  stats: HistoryStats;
};

/**
 * Four-card summary grid at the top of the history list (2 cards per row).
 */
export function StatsGrid({ stats }: StatsGridProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const validatedPct =
    stats.total > 0 ? `${Math.round((stats.validated / stats.total) * 100)}%` : undefined;

  return (
    <View style={styles.grid} accessibilityLabel="Resumo do histórico">
      <View style={styles.row}>
        <StatCard
          icon={<ChecklistIcon size={16} color={theme.colors.textSecondary} />}
          label={HISTORY_TEXTS.stats.total}
          value={stats.total}
          tone="neutral"
        />
        <StatCard
          icon={<ShieldWarningIcon size={16} color={theme.colors.textSecondary} />}
          label={HISTORY_TEXTS.stats.vermifugar}
          value={stats.vermifugar}
          tone="vermifugar"
        />
      </View>
      <View style={styles.row}>
        <StatCard
          icon={<ShieldCheckIcon size={16} color={theme.colors.textSecondary} />}
          label={HISTORY_TEXTS.stats.naoVermifugar}
          value={stats.naoVermifugar}
          tone="naoVermifugar"
        />
        <StatCard
          icon={<ClipboardCheckIcon size={16} color={theme.colors.textSecondary} />}
          label={HISTORY_TEXTS.stats.validated}
          value={stats.validated}
          tone="primary"
          sub={validatedPct}
        />
      </View>
    </View>
  );
}
