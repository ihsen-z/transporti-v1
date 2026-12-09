import { View } from 'react-native';
import { Controller, type Control, type FieldErrors } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { TextField } from '@/shared/ui/TextField';
import { Button } from '@/shared/ui/Button';
import { Select } from '@/shared/ui/Select';
import { publishStyles as s } from './publishStyles';
import type { FormOption, PublishFormValues } from './publishSchema';
import { Txt } from '@/shared/ui/Txt';

interface Props {
  control: Control<PublishFormValues>;
  errors: FieldErrors<PublishFormValues>;
  dayOptions: FormOption[];
  timeOptions: FormOption[];
  onEstimate: () => void;
  estimatePending: boolean;
  estimateResult: string | null;
  routeHint: string | null;
}

// Date/heure + estimation serveur (guidance) + fourchette de prix.
export function ScheduleSection({
  control,
  errors,
  dayOptions,
  timeOptions,
  onEstimate,
  estimatePending,
  estimateResult,
  routeHint,
}: Props) {
  const { t } = useTranslation();

  return (
    <>
      {/* Date */}
      <Txt style={s.section}>{t('trips.schedule')}</Txt>
      <View style={s.rowGap}>
        <View style={s.flex}>
          <Controller
            control={control}
            name="day"
            render={({ field: { value, onChange } }) => (
              <Select
                testID="publish-day"
                label={t('trips.day')}
                placeholder={t('trips.day_ph')}
                value={value || null}
                options={dayOptions}
                onChange={onChange}
                error={errors.day ? t(errors.day.message ?? '') : undefined}
              />
            )}
          />
        </View>
        <View style={s.flex}>
          <Controller
            control={control}
            name="time"
            render={({ field: { value, onChange } }) => (
              <Select
                testID="publish-time"
                label={t('trips.time')}
                placeholder={t('trips.time_ph')}
                value={value || null}
                options={timeOptions}
                onChange={onChange}
                error={errors.time ? t(errors.time.message ?? '') : undefined}
              />
            )}
          />
        </View>
      </View>

      {/* Estimation serveur (guidance) */}
      <Button
        testID="publish-estimate"
        label={t('trips.estimate.button')}
        onPress={onEstimate}
        variant="primary"
        loading={estimatePending}
      />
      {estimateResult ? (
        <Txt testID="publish-estimate-result" style={s.estimate}>
          {estimateResult}
        </Txt>
      ) : null}
      <Txt style={s.hint}>{routeHint ?? t('trips.estimate.hint')}</Txt>

      {/* Prix */}
      <View style={s.rowGap}>
        <View style={s.flex}>
          <Controller
            control={control}
            name="priceMin"
            render={({ field: { value, onChange, onBlur } }) => (
              <TextField
                testID="publish-priceMin"
                label={t('trips.price_min')}
                placeholder={t('trips.price_ph')}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.priceMin ? t(errors.priceMin.message ?? '') : undefined}
                keyboardType="numeric"
              />
            )}
          />
        </View>
        <View style={s.flex}>
          <Controller
            control={control}
            name="priceMax"
            render={({ field: { value, onChange, onBlur } }) => (
              <TextField
                testID="publish-priceMax"
                label={t('trips.price_max')}
                placeholder={t('trips.price_ph')}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.priceMax ? t(errors.priceMax.message ?? '') : undefined}
                keyboardType="numeric"
              />
            )}
          />
        </View>
      </View>
    </>
  );
}
