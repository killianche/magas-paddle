import { useState } from 'react';
import { Text, View } from 'react-native';
import { Btn } from '../components/ui';
import { C, DISP_MED, S, sheet } from '../theme';
import { Field, Segmented, TextAction, gameStyles } from './ui';
import { individual, type Format, type GameRules } from './model';

export function RulesEditor({ format, rules, minRounds = 1, maxRounds, onSave, onCancel }: {
  format: Format; rules: GameRules; minRounds?: number; maxRounds: number;
  onSave: (rules: GameRules) => void; onCancel: () => void;
}) {
  const [mode, setMode] = useState(rules.scoring);
  const [winByTwo, setWinByTwo] = useState(rules.winByTwo);
  const [points, setPoints] = useState(String(rules.points));
  const [rounds, setRounds] = useState(String(rules.rounds));
  const [clock, setClock] = useState<'countup' | 'countdown'>(rules.timerMinutes ? 'countdown' : 'countup');
  const [minutes, setMinutes] = useState(String(rules.timerMinutes || 10));
  const americano = individual(format);
  const timed = americano && mode === 'timed';
  const total = americano && mode === 'total';
  const valid = (timed || inRange(points, total ? 2 : 1, 99)) && ((!timed && clock === 'countup') || inRange(minutes, 1, 120)) &&
    (!americano || inRange(rounds, minRounds, maxRounds));

  return <View style={s.form}>
    <Text accessibilityRole="header" style={gameStyles.heading}>Правила игры</Text>
    {americano ? <Segmented value={mode} onChange={next=>{
      if (next === mode) return;
      setMode(next);
      if(next==='timed') setMinutes(String(rules.timerMinutes||12));
      else setPoints(String(next===rules.scoring?rules.points:next==='total'?24:11));
    }} items={[
      { id: 'target', label: 'До победы' }, { id: 'total', label: 'Общая сумма' }, {id:'timed',label:'По времени'},
    ]} /> : null}
    {!timed && <NumberField label={total ? 'Всего очков за матч' : 'Очков для победы'} value={points}
      change={setPoints} min={total ? 2 : 1} max={99} />}
    {total || timed ? null : <Segmented value={winByTwo ? 'two' : 'one'} onChange={value => setWinByTwo(value === 'two')}
      items={[{ id: 'two', label: 'Отрыв в 2 очка' }, { id: 'one', label: 'Отрыв в 1 очко' }]} />}
    {americano ? <NumberField label="Раундов" value={rounds} change={setRounds} min={minRounds} max={maxRounds} /> : null}
    {!timed && <Segmented value={clock} onChange={setClock} items={[
      { id: 'countup', label: 'Секундомер' }, { id: 'countdown', label: 'Таймер' },
    ]} />}
    {timed || clock === 'countdown' ? <NumberField label="Таймер раунда, мин" value={minutes} change={setMinutes} min={1} max={120} /> : null}
    <Btn title="Применить правила" disabled={!valid} onPress={() => onSave({
      scoring: americano ? mode : 'target', winByTwo, points: timed ? 11 : Number(points),
      rounds: americano ? Number(rounds) : rules.rounds, timerMinutes: timed || clock === 'countdown' ? Number(minutes) : 0,
    })} />
    <TextAction title="Отмена" onPress={onCancel} />
  </View>;
}

function inRange(value: string, min: number, max: number) {
  return /^\d+$/.test(value) && Number(value) >= min && Number(value) <= max;
}

function NumberField({ label, value, change, min, max }: {
  label: string; value: string; change: (text: string) => void; min: number; max: number;
}) {
  return <View style={s.row}>
    <View style={s.label}>
      <Text style={s.name}>{label}</Text>
      <Text style={gameStyles.meta}>{min}–{max}</Text>
    </View>
    <Field accessibilityLabel={label} value={value} onChangeText={change} maxLength={3}
      inputMode="numeric" selectTextOnFocus style={s.number} />
  </View>;
}

const s = sheet(() => ({
  form: { ...gameStyles.surface, padding: S.lg, gap: S.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.xs },
  label: { flex: 1, minWidth: 0 },
  name: { color: C.text, fontFamily: DISP_MED, fontSize: 15 },
  number: { width: 80, textAlign: 'center' },
}));
